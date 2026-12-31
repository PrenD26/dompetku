/* Kartu wallet fase 1 tanpa browser: `node tests/test-wallet-kartu.mjs` */
import assert from 'node:assert/strict'
import {
  PALET, MERK, KARTU_DESAIN, kartuGaya, kartuDesain, kartuWarna, kartuWarnaKey, kartuTeks, kontras, akhirDariKepala, cleanAkhir, desainKunci, akhirDigits, maskNomor, mergeKartu, putarKe, tampilSemua, SEMUA_MIN,
} from '../src/lib/finance/walletKartu.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const w = (name, kind = 'bank', extra = {}) => ({ id: name, name, kind, ...extra })

check('gaya mengikuti jenis wallet, tak dikenal = bank', () => {
  assert.equal(kartuGaya(w('BCA', 'bank')), 'bank')
  assert.equal(kartuGaya(w('OVO', 'ewallet')), 'ewallet')
  assert.equal(kartuGaya(w('Dompet', 'tunai')), 'tunai')
  assert.equal(kartuGaya({ kind: 'entah' }), 'bank')
  assert.equal(kartuGaya(undefined), 'bank')
})

check('desain: pilihan pengguna menang, kosong/tak dikenal = otomatis menurut jenis', () => {
  assert.deepEqual(KARTU_DESAIN.map((d) => d.key), ['klasik', 'minimalis', 'geometris', 'mewah', 'dompet', 'gelombang', 'pita', 'kaca', 'pesawat', 'timbul', 'platinum', 'obsidian', 'holo', 'aurora', 'guilloche', 'titik', 'blok'])
  assert.equal(kartuDesain(w('BCA', 'bank')), 'klasik')
  assert.equal(kartuDesain(w('OVO', 'ewallet')), 'minimalis')
  assert.equal(kartuDesain(w('Dompet', 'tunai')), 'dompet')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'mewah' })), 'mewah')
  assert.equal(kartuDesain(w('Dompet', 'tunai', { desain: 'geometris' })), 'geometris')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'gelombang' })), 'gelombang')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'pesawat' })), 'pesawat')
  for (const k of ['timbul', 'platinum', 'obsidian', 'holo', 'aurora', 'guilloche', 'titik', 'blok']) {
    assert.equal(kartuDesain(w('BCA', 'bank', { desain: k })), k)
  }
  /* Monogram sudah dihapus: wallet lama yang menyimpannya kembali ke desain otomatis menurut jenis. */
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'monogram' })), 'klasik')
  assert.equal(kartuDesain(w('OVO', 'ewallet', { desain: 'monogram' })), 'minimalis')
  assert.equal(kartuDesain(w('Dompet', 'tunai', { desain: 'monogram' })), 'dompet')
  assert.equal(desainKunci('monogram'), null)
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'pita' })), 'pita')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'kaca' })), 'kaca')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: 'tidak-ada' })), 'klasik')
  assert.equal(kartuDesain(w('BCA', 'bank', { desain: null })), 'klasik')
  assert.equal(kartuDesain(undefined), 'klasik')
})

check('kunci lama blu tetap dikenali sebagai gelombang', () => {
  assert.equal(kartuDesain(w('blu by BCA', 'bank', { desain: 'blu' })), 'gelombang')
  assert.equal(desainKunci('blu'), 'gelombang')
  assert.equal(desainKunci('pesawat'), 'pesawat')
  assert.equal(desainKunci('tidak-ada'), null)
  assert.equal(desainKunci(null), null)
})

check('kunci desain muat kolom `desain` dan tidak kembar', () => {
  const keys = KARTU_DESAIN.map((d) => d.key)
  assert.equal(new Set(keys).size, keys.length)
  for (const k of keys) assert.match(k, /^[a-z]{1,12}$/)
  for (const d of KARTU_DESAIN) assert.ok(d.label && d.desc, d.key)
})

check('4 digit terakhir diambil dari isian apa pun', () => {
  assert.equal(cleanAkhir('1234 5678 9012 3456'), '3456')
  assert.equal(cleanAkhir('rek. 0012-3456'), '3456')
  assert.equal(cleanAkhir('4821'), '4821')
  assert.equal(cleanAkhir('abc'), '')
  assert.equal(cleanAkhir('123'), '')
  assert.equal(cleanAkhir(null), '')
  assert.equal(cleanAkhir(4821), '4821')
})

check('menempel angka panjang diringkas, boleh kurang dari 4 saat mengetik', () => {
  assert.equal(akhirDigits('1234567890123456'), '3456')
  assert.equal(akhirDigits('12'), '12')
  assert.equal(akhirDigits(undefined), '')
})

check('nomor tersamarkan hanya bila ada 4 digit dan bukan tunai', () => {
  assert.equal(maskNomor(w('BCA', 'bank', { kartu_akhir: '4821' })), '\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 4821')
  assert.equal(maskNomor(w('OVO', 'ewallet', { kartu_akhir: '0812' })), '\u2022\u2022\u2022\u2022 0812')
  assert.equal(maskNomor(w('Dompet', 'tunai', { kartu_akhir: '1234' })), '')
  assert.equal(maskNomor(w('BCA', 'bank')), '')
  assert.equal(maskNomor(w('BCA', 'bank', { kartu_akhir: '12' })), '')
})

check('warna merek dikenali, blu menang atas BCA', () => {
  assert.equal(kartuWarnaKey(w('blu by BCA')), 'langit')
  assert.equal(kartuWarnaKey(w('BCA')), 'biru')
  assert.equal(kartuWarnaKey(w('Bank Mandiri')), 'navy')
  assert.equal(kartuWarnaKey(w('OVO', 'ewallet')), 'ungu')
  assert.equal(kartuWarnaKey(w('Jago')), 'oranye')
})

check('kantong memakai warna induknya (bagian sebelum titik tengah)', () => {
  assert.equal(kartuWarnaKey(w('BCA \u00B7 Liburan')), kartuWarnaKey(w('BCA')))
  assert.equal(kartuWarnaKey(w('Jago \u00B7 Pocket')), 'oranye')
})

check('merek di luar tabel: warna dari palet, stabil untuk nama yang sama', () => {
  const a = kartuWarnaKey(w('Bank Entah'))
  assert.ok(PALET.some((p) => p.key === a))
  assert.equal(kartuWarnaKey(w('bank entah')), a)
  assert.equal(kartuWarnaKey(w('Bank-Entah')), a)
})

check('pilihan pengguna mengalahkan merek; kunci tak dikenal diabaikan', () => {
  assert.equal(kartuWarnaKey(w('BCA', 'bank', { warna: 'merah' })), 'merah')
  assert.equal(kartuWarnaKey(w('BCA', 'bank', { warna: 'tidak-ada' })), 'biru')
})

check('tunai hijau kecuali dipilih lain', () => {
  assert.equal(kartuWarnaKey(w('Dompet', 'tunai')), 'hijau')
  assert.equal(kartuWarnaKey(w('Dompet', 'tunai', { warna: 'abu' })), 'abu')
})

check('semua merek di tabel menunjuk warna yang ada di palet', () => {
  const keys = new Set(PALET.map((p) => p.key))
  for (const [brand, color] of MERK) assert.ok(keys.has(color), `${brand} -> ${color}`)
  assert.equal(keys.size, PALET.length)
})

check('semua warna palet terbaca (kontras >= 4,5:1) dengan teks yang dipilih', () => {
  for (const p of PALET) {
    const teks = kartuTeks(p.hex)
    assert.ok(kontras(teks, p.hex) >= 4.5, `${p.key} ${kontras(teks, p.hex).toFixed(2)}`)
    assert.equal(teks, '#FFFFFF', `${p.key} seharusnya cukup gelap untuk teks putih`)
  }
})

check('warna terang otomatis memakai teks gelap', () => {
  assert.equal(kartuTeks('#FACC15'), '#111827')
  assert.equal(kartuTeks('#FFFFFF'), '#111827')
  assert.equal(kartuTeks('#000000'), '#FFFFFF')
  assert.ok(kontras('#000000', '#FFFFFF') > 20.9)
})

check('kartuWarna mengembalikan entri palet lengkap', () => {
  const c = kartuWarna(w('BCA'))
  assert.deepEqual(Object.keys(c).sort(), ['hex', 'key', 'label'])
})

check('kepala statement: 4 digit dari nomor rekening berlabel', () => {
  assert.equal(akhirDariKepala(['PT Bank Central Asia Tbk', 'No. Rekening : 123-456-7890'], 'bank'), '7890')
  assert.equal(akhirDariKepala(['Nomor Rekening 1234 5678 9012'], 'bank'), '9012')
  assert.equal(akhirDariKepala(['Rekening Tabungan 0987654321'], 'bank'), '4321')
  assert.equal(akhirDariKepala(['Account No. 8800112233'], 'bank'), '2233')
})

check('kepala statement: nomor yang sudah disamarkan bank tetap terbaca', () => {
  assert.equal(akhirDariKepala(['Rekening ******4821'], 'bank'), '4821')
  assert.equal(akhirDariKepala(['No. Rekening \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 4821'], 'bank'), '4821')
})

check('kepala statement: nomor HP hanya dipakai untuk e-wallet', () => {
  assert.equal(akhirDariKepala(['No. HP 0812-3456-7890'], 'ewallet'), '7890')
  assert.equal(akhirDariKepala(['No. HP 0812-3456-7890'], 'bank'), '')
  assert.equal(akhirDariKepala(['Phone: +62 812 3456 7890'], 'ewallet'), '7890')
})

check('kepala statement: ragu = kosong (tanpa label, dua angka beda, terlalu pendek, jenis tunai)', () => {
  assert.equal(akhirDariKepala(['Dicetak 081234567890'], 'bank'), '')
  assert.equal(akhirDariKepala(['No. Rekening 1234567890', 'No. Rekening 1234567899'], 'bank'), '')
  assert.equal(akhirDariKepala(['No. Rekening 1234567890', 'Rekening 1234567890'], 'bank'), '7890')
  assert.equal(akhirDariKepala(['Rekening 12345'], 'bank'), '')
  assert.equal(akhirDariKepala(['Periode rekening 01 Des 2026 - 31 Des 2026'], 'bank'), '')
  assert.equal(akhirDariKepala(['Rekening 0000000000'], 'bank'), '')
  assert.equal(akhirDariKepala(['No. Rekening 1234567890'], 'tunai'), '')
  assert.equal(akhirDariKepala(undefined), '')
})

check('mergeKartu menempelkan kolom kartu, aman untuk data kosong', () => {
  const m = mergeKartu([{ id: 'x' }, { id: 'y' }], [{ id: 'x', kartu_akhir: '4821', warna: 'biru', desain: 'mewah' }])
  assert.equal(m[0].kartu_akhir, '4821')
  assert.equal(m[0].warna, 'biru')
  assert.equal(m[0].desain, 'mewah')
  assert.equal(m[1].kartu_akhir, null)
  assert.equal(m[1].warna, null)
  assert.equal(m[1].desain, null)
  assert.deepEqual(mergeKartu(undefined, undefined), [])
  assert.equal(mergeKartu([{ id: 'x', kartu_akhir: '1111' }], [])[0].kartu_akhir, '1111')
})

check('putarKe: kartu terpilih jadi pertama, urutan siklik tetap', () => {
  const o = ['a', 'b', 'c', 'd', 'e']
  assert.deepEqual(putarKe(o, 'a'), ['a', 'b', 'c', 'd', 'e'], 'sudah di depan')
  assert.deepEqual(putarKe(o, 'c'), ['c', 'd', 'e', 'a', 'b'], 'tengah: yang sebelumnya pindah ke belakang')
  assert.deepEqual(putarKe(o, 'e'), ['e', 'a', 'b', 'c', 'd'], 'terakhir')
  assert.deepEqual(putarKe(['a'], 'a'), ['a'])
})

check('putarKe: id tak dikenal atau urutan kosong tidak mengubah apa pun', () => {
  assert.deepEqual(putarKe(['a', 'b'], 'x'), ['a', 'b'])
  assert.deepEqual(putarKe([], 'a'), [])
  assert.deepEqual(putarKe(undefined, 'a'), [])
  assert.deepEqual(putarKe(null, 'a'), [])
})

check('putarKe tidak mengubah array asli dan selalu mengembalikan salinan', () => {
  const o = ['a', 'b', 'c']
  const r = putarKe(o, 'b')
  assert.deepEqual(o, ['a', 'b', 'c'])
  assert.notEqual(putarKe(o, 'a'), o)
  assert.notEqual(putarKe(o, 'x'), o)
  assert.deepEqual(r, ['b', 'c', 'a'])
})

check('putarKe berulang pada urutan hasil tetap konsisten (pilih semua kartu bergantian)', () => {
  let o = ['a', 'b', 'c', 'd']
  for (const id of ['c', 'a', 'd', 'b']) {
    o = putarKe(o, id)
    assert.equal(o[0], id)
    assert.deepEqual([...o].sort(), ['a', 'b', 'c', 'd'])
  }
})

check('tombol "Tampilkan semua" hanya muncul bila kartu lebih dari 3', () => {
  assert.equal(SEMUA_MIN, 3)
  assert.equal(tampilSemua(0), false)
  assert.equal(tampilSemua(3), false)
  assert.equal(tampilSemua(4), true)
  assert.equal(tampilSemua(15), true)
  assert.equal(tampilSemua(undefined), false)
})

console.log(`\nSemua ${n} pemeriksaan kartu wallet lulus`)
