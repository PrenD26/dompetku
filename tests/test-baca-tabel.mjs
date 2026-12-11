/* Uji impor susunan bebas: Avara AI menunjuk sel, kode lokal membaca & memeriksa, susunan dipelajari.
   Jalankan: node tests/test-baca-tabel.mjs */
import {
  docLines, rowsFromRefs, verifyRows, deriveLayout, cleanLayout, candidatePrints, smartParse, readWithAi, chunks,
} from '../src/lib/impor/bacaTabel.js'
import { parseDoc, findSummary, linesFromItems } from '../src/lib/impor/impor.js'

let fails = 0
const eq = (got, want, msg) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}${ok ? '' : `: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`)
}

/* Statement rekaan dengan judul kolom yang tidak dikenal pembaca lokal (bahasa Inggris tak lazim),
   tanggal & nominal satu baris, pemasukan tanpa tanda, ringkasan di bawah. */
function weirdPdf({ rows, closing }) {
  const items = []
  const put = (str, x, y, w = str.length * 4.5) => items.push({ str, x, y, w, h: 9 })
  put('Bank Rekaan Digital', 30, 800)
  put('Account holder: Nama Contoh', 30, 785)
  put('Posted', 30, 700); put('Narrative', 120, 700); put('Value', 380, 700); put('Running', 470, 700)
  let y = 680
  for (const [date, note, value, run] of rows) {
    put(date, 30, y); put(note, 120, y); put(value, 400 - value.length * 4.5, y); put(run, 520 - run.length * 4.5, y)
    y -= 22
  }
  put('Opening balance', 30, y - 20); put('1.000.000,00', 470, y - 20)
  put('Closing balance', 30, y - 40); put(closing, 470, y - 40)
  return { src: 'pdf', pages: [items] }
}
const ROWS = [
  ['03/12/2026', 'Kopi Kenangan Senopati', '-35.000,00', '965.000,00'],
  ['04/12/2026', 'Gaji Desember', '2.000.000,00', '2.965.000,00'],
  ['05/12/2026', 'Tokopedia', '-150.000,00', '2.815.000,00'],
  ['06/12/2026', 'Biaya admin', '-5.000,00', '2.810.000,00'],
]

/* AI tiruan yang benar: tanggal sel 0, keterangan sel 1, nominal sel 2, saldo sel 3. */
const goodAi = (log = []) => async (body) => {
  log.push(body.mode)
  const rows = []
  let header = null
  for (const [id, cells] of body.lines) {
    if (cells[0] === 'Posted') header = id
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(cells[0])) rows.push({ date: `${id}.0`, amount: `${id}.2`, balance: `${id}.3`, note: [`${id}.1`], dir: null })
  }
  return { header, rows }
}

console.log('--- pembaca lokal memang gagal pada susunan ini ---')
{
  let err = ''
  try { parseDoc(weirdPdf({ rows: ROWS, closing: '2.810.000,00' })) } catch (e) { err = e.message }
  eq(/tidak ditemukan/i.test(err), true, 'lokal: tabel tidak dikenali')
}

console.log('--- Avara AI menunjuk sel, hasil lolos pemeriksaan, susunan disimpan ---')
const saved = []
{
  const doc = weirdPdf({ rows: ROWS, closing: '2.810.000,00' })
  const log = []
  const res = await smartParse(doc, {
    ai: { enabled: true, invoke: goodAi(log) },
    profiles: { find: async () => [], save: async (p) => { saved.push(p) } },
  })
  await new Promise((r) => setTimeout(r, 0))
  eq(res.via, 'ai', 'ai: jalur')
  eq(res.rows.length, 4, 'ai: jumlah baris')
  eq(res.rows.map((r) => r.kind), ['pengeluaran', 'pemasukan', 'pengeluaran', 'pengeluaran'], 'ai: arah (gaji tanpa tanda = masuk lewat saldo)')
  eq(res.rows.map((r) => r.amount), [35000, 2000000, 150000, 5000], 'ai: nominal dibaca lokal dari sel')
  eq(res.rows[0].date, '2026-12-03', 'ai: tanggal dd/mm')
  eq(res.rows[0].note, 'Kopi Kenangan Senopati', 'ai: keterangan')
  eq(res.meta.valid, true, 'ai: rantai saldo cocok')
  eq(res.warnings.length, 0, 'ai: tanpa peringatan')
  eq(saved.length, 1, 'ai: susunan disimpan')
  eq(saved[0].fp, 'postednarrativevaluerunning', 'ai: sidik judul tabel')
  eq(saved[0].bounds.map((b) => b.role), ['date', 'note', 'amount', 'balance'], 'ai: peran kolom')
}

console.log('--- berkas berikutnya dari bank yang sama: susunan tersimpan, tanpa AI ---')
{
  const doc = weirdPdf({
    rows: [['10/12/2026', 'Indomaret', '-20.000,00', '980.000,00'], ['11/12/2026', 'Transfer masuk Budi', '500.000,00', '1.480.000,00']],
    closing: '1.480.000,00',
  })
  const log = []
  const res = await smartParse(doc, {
    ai: { enabled: true, invoke: goodAi(log) },
    profiles: { find: async (prints) => (prints.includes(saved[0].fp) ? saved : []) },
  })
  eq(res.via, 'profil', 'profil: jalur')
  eq(log.length, 0, 'profil: AI tidak dipanggil')
  eq(res.rows.map((r) => [r.amount, r.kind]), [[20000, 'pengeluaran'], [500000, 'pemasukan']], 'profil: baris & arah')
}

console.log('--- AI salah tunjuk (saldo dianggap nominal): ditolak pemeriksaan ---')
{
  const doc = weirdPdf({ rows: ROWS, closing: '2.810.000,00' })
  const badAi = async (body) => {
    const out = await goodAi()(body)
    out.rows = out.rows.map((r) => ({ ...r, amount: r.balance, balance: null }))
    return out
  }
  const saves = []
  const res = await smartParse(doc, { ai: { enabled: true, invoke: badAi }, profiles: { save: async (p) => saves.push(p) } })
  eq(saves.length, 0, 'salah: susunan tidak disimpan')
  eq(res.warnings.some((w) => /belum bisa dipastikan/.test(w)), true, 'salah: diberi peringatan periksa')
}

console.log('--- AI melewatkan satu transaksi: terdeteksi ---')
{
  const doc = weirdPdf({ rows: ROWS, closing: '2.810.000,00' })
  const lazyAi = async (body) => {
    const out = await goodAi()(body)
    out.rows = out.rows.filter((_, i) => i !== 2)
    return out
  }
  const read = await readWithAi(doc, { invoke: lazyAi })
  eq(read.check.ok, false, 'terlewat: tidak lolos')
  eq(read.check.problems.some((p) => /belum terbaca/.test(p)), true, 'terlewat: alasannya disebut')
}

console.log('--- AI mengarang rujukan: dibuang ---')
{
  const doc = weirdPdf({ rows: ROWS, closing: '2.810.000,00' })
  const lines = docLines(doc)
  const res = rowsFromRefs(lines, { rows: [
    { date: '999.0', amount: '3.2' },            // baris tidak ada
    { date: '3.1', amount: '3.2' },              // sel keterangan sebagai tanggal
    { date: '3.0', amount: '3.1' },              // keterangan sebagai nominal
    { date: '3.0', amount: '7.2' },              // tanggal & nominal berjauhan
  ] })
  eq(res.rows.length, 0, 'karang: semua ditolak')
  eq(res.rejected, 4, 'karang: dihitung')
}

console.log('--- CSV dengan judul kolom tak dikenal + kolom debit/kredit ---')
{
  const matrix = [
    ['Laporan mutasi'],
    ['Posted', 'Narrative', 'Out', 'In', 'Running'],
    ['2026-12-01', 'Pulsa', '50000', '', '950000'],
    ['2026-12-02', 'Gaji', '', '3000000', '3950000'],
    ['2026-12-03', 'Listrik', '200000', '', '3750000'],
  ]
  matrix[1] = ['Posted', 'Narrative', 'Outgoing amt', 'Incoming amt', 'Running']
  const doc = { src: 'tabel', matrix }
  let err = ''
  try { parseDoc(doc) } catch (e) { err = e.message }
  eq(/judul kolom/i.test(err), true, 'csv: lokal gagal')
  const ai = async (body) => {
    const rows = []
    let header = null
    for (const [id, cells] of body.lines) {
      if (cells[0] === 'Posted') header = id
      if (/^2026-/.test(cells[0])) {
        const out = !!cells[2]
        rows.push({ date: `${id}.0`, amount: `${id}.${out ? 2 : 3}`, balance: `${id}.4`, note: [`${id}.1`], dir: out ? 'out' : 'in' })
      }
    }
    return { header, rows }
  }
  const saves = []
  const res = await smartParse(doc, { ai: { enabled: true, invoke: ai }, profiles: { save: async (p) => saves.push(p) } })
  await new Promise((r) => setTimeout(r, 0))
  eq(res.rows.map((r) => [r.amount, r.kind]), [[50000, 'pengeluaran'], [3000000, 'pemasukan'], [200000, 'pengeluaran']], 'csv: baris')
  eq(saves[0]?.bounds.map((b) => b.role), ['date', 'note', 'debit', 'credit', 'balance'], 'csv: debit & kredit dipelajari')
  const again = await smartParse(doc, { profiles: { find: async () => saves } })
  eq(again.via, 'profil', 'csv: dibaca ulang dengan susunan tersimpan')
  eq(again.rows.map((r) => r.kind), ['pengeluaran', 'pemasukan', 'pengeluaran'], 'csv: arah dari kolom')
}

console.log('--- susunan dari server diperiksa ketat ---')
{
  eq(cleanLayout(null), null, 'layout: null')
  eq(cleanLayout({ v: 1, src: 'pdf', fp: 'abc', bounds: [] }), null, 'layout: sidik pendek')
  eq(cleanLayout({ v: 1, src: 'pdf', fp: 'tanggalnominal', bounds: [{ role: 'date', lo: 0, hi: 10 }, { role: 'evil', lo: 20, hi: 30 }] }), null, 'layout: peran asing')
  eq(cleanLayout({ v: 1, src: 'pdf', fp: 'tanggalnominal', bounds: [{ role: 'date', lo: 0, hi: 10 }, { role: 'amount', lo: 20, hi: 30 }] })?.fp, 'tanggalnominal', 'layout: sah')
}

console.log('--- AI mati: lokal gagal → pesan menyarankan Avara AI ---')
{
  let err = ''
  try { await smartParse(weirdPdf({ rows: ROWS, closing: '2.810.000,00' }), { ai: { enabled: false } }) } catch (e) { err = e.message }
  eq(/Nyalakan Avara AI/.test(err), true, 'mati: saran')
}

console.log('--- potongan dokumen panjang saling tumpang supaya transaksi di perbatasan tidak hilang ---')
{
  const parts = chunks(Array.from({ length: 200 }, (_, i) => i), 90, 8)
  eq(parts.map((p) => [p[0], p[p.length - 1]]), [[0, 89], [82, 171], [164, 199]], 'chunk: tumpang 8')
}

console.log(fails ? `\n${fails} GAGAL` : '\nSEMUA LULUS')
if (fails) process.exit(1)
