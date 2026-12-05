/* Uji jawaban suara untuk pencarian, tanpa browser dan tanpa Supabase:
   `node tests/test-voice-cari.mjs`.

   Yang dijaga:
   - ada hasil → kartu `cari` berisi jumlah, total, tiga baris teratas, dan dua tombol aksi;
   - tanpa kata kunci atau tanpa hasil → null (panel Cari yang menanganinya);
   - frasa tanggal dan batas nominal terbaca sebagai chip, bukan kata kunci;
   - jumlah di kartu sama dengan yang dihitung `searchTxs` (sumber panel Cari);
   - judul memakai penulisan "Avara AI". */

import { cariAnswer } from '../src/lib/chat/voiceCari.js'
import { searchTxs } from '../src/lib/finance/cariHasil.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

const TODAY = '2026-12-15'
const tx = (id, kind, amount, day, note, cat = 'c-mm', acc = 'a-bca') => ({
  id, kind, amount, occurred_on: `2026-${day}`, created_at: `2026-${day}T08:00:00Z`, note, category_id: cat, account_id: acc,
})
const CTX = {
  today: TODAY,
  txs: [
    tx('1', 'pengeluaran', 38000, '12-12', 'Kopi Kenangan'),
    tx('2', 'pengeluaran', 22000, '12-10', 'Kopi susu kantor'),
    tx('3', 'pengeluaran', 35000, '12-07', 'Beli biji kopi'),
    tx('4', 'pengeluaran', 28000, '12-03', 'Kopi pagi'),
    tx('5', 'pengeluaran', 45000, '11-20', 'Kopi bulan lalu'),
    tx('6', 'pemasukan', 5000000, '12-01', 'Gaji', 'c-gaji'),
  ],
  trades: [],
  investments: [],
  accName: { 'a-bca': 'BCA' },
  catName: { 'c-mm': 'Makan & Minum', 'c-gaji': 'Gaji' },
  heard: 'carikan transaksi kopi',
}

const a = cariAnswer('kopi', CTX)
check(a?.kind === 'cari', 'kata kunci → kartu cari', a?.kind)
check(a.title.includes('Avara AI') && !a.title.includes('AvaraAI'), 'judul "Avara AI"', a.title)
check(a.rows.length === 3 && a.more === 2, 'tiga baris, sisanya dihitung', [a.rows.length, a.more])
check(a.value === 'Rp\u00A0168.000' || a.value.endsWith('168.000'), 'total keluar dijumlah semua yang cocok', a.value)
check(a.actions.map((x) => x.id).join() === 'open,again' && a.actions[0].label === 'Lihat semua 5 di Cari', 'aksi', a.actions)
check(a.heard === 'carikan transaksi kopi', 'ucapan ikut terbawa', a.heard)
check(a.speak.includes('5 transaksi') && a.speak.includes('168.000 rupiah'), 'kalimat TTS', a.speak)
check(a.detail.includes('Terbesar') && a.detail.includes('45.000'), 'terbesar', a.detail)

const direct = searchTxs('kopi', { txs: CTX.txs, trades: [], inv: {}, accName: CTX.accName, catName: CTX.catName, today: TODAY })
check(direct.count === 5 && direct.count === a.rows.length + a.more, 'jumlah sama dengan panel Cari', direct.count)

const b = cariAnswer('kopi bulan ini', CTX)
check(b?.chips.includes('bulan ini') && b.chips.includes('kopi'), 'frasa tanggal jadi chip', b?.chips)
check(b.rows.length === 3 && b.more === 1, 'bulan ini: 4 transaksi', [b.rows.length, b.more])

const c = cariAnswer('kopi di atas 30000', CTX)
check(c?.chips.some((x) => x.includes('di atas')) && c.chips.includes('kopi'), 'batas nominal jadi chip', c?.chips)
check(c.rows.length === 3 && c.more === 0, 'hanya yang di atas 30 ribu (38, 35, 45 ribu)', [c.rows.length, c.more])

const d = cariAnswer('gaji', CTX)
check(d.caption.includes('total masuk') && d.value.endsWith('5.000.000'), 'hanya pemasukan → total masuk', [d.caption, d.value])

check(cariAnswer('', CTX) === null, 'kosong → null')
check(cariAnswer('zzzxqv', CTX) === null, 'tidak ada hasil → null')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
