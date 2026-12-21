/* Pengaman cadangan, penanda duplikat, pencocokan nama, dan password PDF: `node tests/test-cadangan-aman.mjs`.
   Logika cadangan ada di `src/lib/data/cadanganAman.js` (murni, tanpa Supabase). Bagian PDF memastikan perilaku
   pdf.js yang dipakai `extractPdfPages`: galat `PasswordException` dengan kode NEED_PASSWORD / INCORRECT_PASSWORD. */
import { jsPDF } from 'jspdf'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import {
  tandaiCadangan, periksaCadangan, peringatanCadangan, turunDrastis, cadanganJauhLebihSedikit, pilihSimpan, hitungBaris,
} from '../src/lib/data/cadanganAman.js'
import { markDuplicates, matchName } from '../src/lib/impor/impor.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}
const galat = async (fn) => { try { await fn(); return '' } catch (e) { return e.message } }
const dasar = () => ({
  app: 'avara', version: 1,
  data: {
    accounts: [{ id: 'a1', name: 'BCA' }, { id: 'a2', name: 'Tunai' }],
    transactions: [
      { id: 't1', account_id: 'a1', occurred_on: '2026-12-01', amount: 25000, kind: 'pengeluaran' },
      { id: 't2', account_id: 'a2', occurred_on: '2026-12-02', amount: 1500000, kind: 'pemasukan' },
    ],
    category_rules: [],
  },
})
const lewatBerkas = (p) => JSON.parse(JSON.stringify(p))

console.log('--- tanda isi cadangan ---')
const ber = await tandaiCadangan(dasar())
eq(ber.version, 1, 'versi tetap 1 (aplikasi lama tetap bisa membaca)')
eq(/^[0-9a-f]{64}$/.test(ber.checksum), true, 'checksum SHA-256')
eq(ber.counts, { accounts: 2, transactions: 2, category_rules: 0 }, 'jumlah baris per tabel')
eq(hitungBaris({ accounts: [1], x: [1, 2] }), { accounts: 1 }, 'hanya tabel yang dikenal')
eq(await galat(() => periksaCadangan(lewatBerkas(ber))), '', 'cadangan utuh lolos setelah lewat berkas')

const ubah = lewatBerkas(ber)
ubah.data.transactions[0].amount = 99
eq(/checksum/.test(await galat(() => periksaCadangan(ubah))), true, 'nominal diubah: ditolak')
const kurang = lewatBerkas(ber)
kurang.data.transactions.pop()
eq(/tidak lengkap/.test(await galat(() => periksaCadangan(kurang))), true, 'baris hilang: ditolak')
const rusak = lewatBerkas(ber)
rusak.data.accounts = { a: 1 }
eq(/rusak/.test(await galat(() => periksaCadangan(rusak))), true, 'tabel bukan array: ditolak')
eq(/bukan cadangan/.test(await galat(() => periksaCadangan({ app: 'avara', version: 1 }))), true, 'tanpa data: ditolak')
const lama = dasar()
eq(await galat(() => periksaCadangan(lama)), '', 'cadangan lama tanpa tanda tetap diterima')

console.log('--- peringatan ---')
eq(peringatanCadangan(dasar().data), [], 'cadangan sehat: tanpa peringatan')
const yatim = dasar().data
yatim.transactions.push({ id: 't3', account_id: 'hilang', occurred_on: '2026-12-03', amount: 1 })
eq(peringatanCadangan(yatim).length, 1, 'transaksi yatim terdeteksi')
const aneh = dasar().data
aneh.transactions.push({ id: 't4', account_id: 'a1', amount: 'abc' })
eq(peringatanCadangan(aneh).length, 1, 'tanggal/nominal tidak valid terdeteksi')
eq(peringatanCadangan(yatim, yatim.transactions.slice(0, 2)), [], 'transaksi yang dikeluarkan tidak dihitung')

console.log('--- penurunan drastis ---')
eq(turunDrastis(0, 0), false, 'belum ada cadangan sebelumnya')
eq(turunDrastis(500, 400), false, 'turun wajar')
eq(turunDrastis(500, 100), true, 'turun drastis')
eq(turunDrastis(10, 0), false, 'data kecil tidak dipersoalkan')
eq(cadanganJauhLebihSedikit(1000, 300), true, 'pulihkan: cadangan jauh lebih sedikit')
eq(cadanganJauhLebihSedikit(1000, 900), false, 'pulihkan: selisih wajar')

console.log('--- retensi Drive bertingkat ---')
const now = Date.parse('2026-12-21T12:00:00Z')
const hari = (i) => ({ id: `f${i}`, createdTime: new Date(now - i * 86400000).toISOString() })
const empatPuluh = Array.from({ length: 40 }, (_, i) => hari(i))
const simpan = pilihSimpan(empatPuluh, now)
eq([0, 1, 2, 3, 4, 5, 6].every((i) => simpan.has(`f${i}`)), true, '7 terbaru selalu disimpan')
eq(simpan.size < 20 && simpan.size > 7, true, `hemat tapi punya riwayat lebih lama (${simpan.size} berkas)`)
eq([...simpan].some((id) => Number(id.slice(1)) >= 14), true, 'ada cadangan mingguan yang lebih tua dari dua minggu')
eq(simpan.has('f20') && simpan.has('f21') && simpan.has('f22') && simpan.has('f23') && simpan.has('f24'), false, 'satu minggu tidak menyimpan semua harinya')
const lama2 = pilihSimpan([0, 1, 2, 3, 4, 5, 6, 100, 200].map(hari), now)
eq([lama2.has('f0'), lama2.has('f100'), lama2.has('f200')], [true, true, false], 'satu per bulan 6 bulan; lebih tua dibuang')
eq(pilihSimpan([], now).size, 0, 'kosong')
eq(pilihSimpan([hari(0), hari(1)], now).size, 2, 'sedikit berkas: semuanya disimpan')

console.log('--- penanda duplikat ---')
const lamaTx = [{ account_id: 'a', occurred_on: '2026-12-01', amount: 2000, note: 'parkir' }]
const baris = () => ({ account_id: 'a', date: '2026-12-01', amount: 2000, note: 'parkir', include: true })
eq(markDuplicates([baris(), baris(), baris()], lamaTx).map((r) => !!r.duplicate), [true, false, false], 'satu catatan lama = satu duplikat')
eq(markDuplicates([baris(), baris()], []).map((r) => !!r.duplicate), [false, false], 'baris kembar dalam berkas tetap sah')
eq(markDuplicates([baris(), baris()], [...lamaTx, ...lamaTx]).map((r) => !!r.duplicate), [true, true], 'dua catatan lama = dua duplikat')
eq(markDuplicates([{ ...baris(), include: true }], lamaTx)[0].include, false, 'duplikat tidak dicentang')
eq(markDuplicates([{ ...baris(), pairedInto: 0 }], lamaTx)[0].duplicate, undefined, 'baris pasangan transfer dilewati')

console.log('--- pencocokan nama ---')
const kat = [{ name: 'Kas' }, { name: 'Makanan' }, { name: 'Makan Siang' }]
eq(matchName(kat, 'beli kas kecil', 4), null, 'nama pendek tidak ikut tertebak dari keterangan')
eq(matchName(kat, 'beli kas kecil')?.name, 'Kas', 'tanpa batas: perilaku lama untuk nama kolom')
eq(matchName(kat, 'makan siang kantor', 4)?.name, 'Makan Siang', 'yang terpanjang (paling spesifik) menang')
eq(matchName(kat, 'Makanan')?.name, 'Makanan', 'persis diutamakan')
eq(matchName([{ name: 'BCA' }, { name: 'BCA Syariah' }], 'BCA Syariah Mobile')?.name, 'BCA Syariah', 'wallet: nama lebih spesifik menang')
eq(matchName([{ name: '' }], 'abc'), null, 'nama kosong tidak cocok ke apa pun')

console.log('--- PDF berpassword (perilaku pdf.js) ---')
const pdf = new jsPDF({ encryption: { userPassword: 'rahasia', ownerPassword: 'pemilik', userPermissions: ['print'] } })
pdf.text('Statement', 10, 10)
const bytes = new Uint8Array(pdf.output('arraybuffer'))
const buka = (password) => pdfjs.getDocument({ data: bytes.slice(), password, isEvalSupported: false, useSystemFonts: true }).promise
const tangkap = async (password) => { try { const d = await buka(password); const n = d.numPages; await d.destroy(); return { n } } catch (e) { return { name: e.name, code: e.code } } }
eq(await tangkap(undefined), { name: 'PasswordException', code: pdfjs.PasswordResponses.NEED_PASSWORD }, 'tanpa password: butuh password')
eq(await tangkap('salah'), { name: 'PasswordException', code: pdfjs.PasswordResponses.INCORRECT_PASSWORD }, 'password salah')
eq(await tangkap('rahasia'), { n: 1 }, 'password benar membuka berkas')
eq([pdfjs.PasswordResponses.NEED_PASSWORD, pdfjs.PasswordResponses.INCORRECT_PASSWORD], [1, 2], 'kode 1 dan 2 (dipakai sebagai cadangan di pdf.js impor)')

console.log(fails ? `\n${fails} GAGAL` : '\nSEMUA LULUS')
process.exit(fails ? 1 : 0)
