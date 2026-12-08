/* Uji tampilan Kebiasaan suara: `node tests/test-voice-memory.mjs`. Tanpa jaringan dan localStorage. */
import { dropLesson } from '../src/lib/chat/voiceLearn.js'
import { dropWord } from '../src/lib/chat/voiceWords.js'
import { dropAlias } from '../src/lib/chat/voiceAlias.js'
import { aliasRows, lessonRows, wordRows } from '../src/lib/chat/voiceMemory.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)

const ctx = {
  accounts: [{ id: 'a-bca', name: 'BCA' }, { id: 'a-tunai', name: 'Tunai' }, { id: 'a-lama', name: 'Lama', archived_at: '2026-01-01' }],
  categories: [{ id: 'c-makan', name: 'Makan & Minum', kind: 'pengeluaran' }, { id: 'c-trans', name: 'Transportasi', kind: 'pengeluaran' }],
}

// ---- kalimat
const lessons = {
  hits: 4,
  items: {
    'bca beli di ferosa kopi pakai': { kind: 'pengeluaran', accountId: 'a-bca', toId: '', categoryId: 'c-makan', note: 'Kopi Ferosa', n: 3, at: 200 },
    'pindah ke tunai bca': { kind: 'transfer', accountId: 'a-bca', toId: 'a-tunai', categoryId: '', note: '', n: 1, at: 300 },
    'bensin isi motor pakai tunai': { kind: 'pengeluaran', accountId: 'a-lama', toId: '', categoryId: 'c-hilang', note: 'Bensin', n: 2, at: 100 },
  },
}
const rows = lessonRows(lessons, ctx)
eq(rows.map((r) => r.key), ['pindah ke tunai bca', 'bca beli di ferosa kopi pakai', 'bensin isi motor pakai tunai'], 'terbaru di atas')
eq(rows[0].meta, 'Transfer · BCA → Tunai', 'transfer menampilkan kedua wallet')
eq(rows[0].title, 'pindah ke tunai bca', 'tanpa catatan: judul = kata kunci')
eq(rows[1].meta, 'Pengeluaran · BCA · Makan & Minum', 'jenis, wallet, kategori')
eq(rows[1].title, 'Kopi Ferosa', 'judul = catatan')
check(rows[2].stale && rows[2].meta === 'Pengeluaran · wallet dihapus', 'wallet diarsipkan = tidak berlaku', rows[2])
check(!rows[0].stale && !rows[1].stale, 'yang masih berlaku tidak ditandai', rows)
eq(lessonRows(null, ctx), [], 'kosong aman')
eq(Object.keys(dropLesson(lessons, 'pindah ke tunai bca').items).length, 2, 'lupakan satu kalimat')
eq(dropLesson(lessons, 'x').hits, 4, 'hits tetap')

// ---- kata
const words = {
  kind: { kopi: { pengeluaran: 5, pemasukan: 0 }, gaji: { pengeluaran: 0, pemasukan: 2 }, baru: { pengeluaran: 1, pemasukan: 0 }, polos: { pengeluaran: 1, pemasukan: 0 }, seri: { pengeluaran: 1, pemasukan: 1 } },
  cat: { kopi: { 'c-makan': 5 }, baru: { 'c-makan': 1 }, seri: { 'c-makan': 1, 'c-trans': 1 } },
}
const w = wordRows(words, ctx)
eq(w.map((r) => r.word), ['kopi', 'gaji', 'seri', 'baru', 'polos'], 'urut: terbanyak dulu, seri menurut abjad')
eq(w[0].meta, 'Pengeluaran · Makan & Minum', 'kata → jenis dan kategori')
eq(w.find((r) => r.word === 'gaji').meta, 'Pemasukan', 'jenis tanpa kategori')
eq(w.find((r) => r.word === 'baru').meta, 'Makan & Minum', 'baru sekali dilihat: kategori sudah dipakai, jenis belum')
eq(w.find((r) => r.word === 'polos').meta, 'Belum cukup untuk dipakai', 'sekali dilihat tanpa kategori')
eq(w.find((r) => r.word === 'seri').meta, 'Belum cukup untuk dipakai', 'kategori seri tidak ditampilkan')
eq(Object.keys(dropWord(words, 'kopi').kind).includes('kopi'), false, 'lupakan satu kata (jenis)')
eq(dropWord(words, 'kopi').cat.kopi, undefined, 'lupakan satu kata (kategori)')

// ---- koreksi nama
const al = aliasRows({ bece: { kind: 'account', id: 'a-bca' }, makan: { kind: 'category', id: 'c-makan' }, hilang: { kind: 'category', id: 'c-x' } }, ctx)
eq(al.map((a) => `${a.heard}>${a.type}:${a.name}`), ['bece>Wallet:BCA', 'makan>Kategori:Makan & Minum', 'hilang>Kategori:'], 'koreksi nama')
eq(al[2].stale, true, 'target dihapus = tidak berlaku')
eq(Object.keys(dropAlias({ 'bece': 1, 'x y': 2 }, 'X  Y')), ['bece'], 'dropAlias menormalkan kunci')

if (fails) { console.log(`\n${fails} GAGAL`); process.exit(1) }
console.log('\nOK')
