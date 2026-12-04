/* Uji fase 2: chip klarifikasi + alias koreksi, tanpa browser dan tanpa Supabase.
   `node tests/test-voice-clarify.mjs`.

   Yang dijaga:
   - nama wallet/kategori yang ambigu atau salah didengar menghasilkan chip pilihan;
   - tiap chip membawa jawaban/prefill sendiri (tidak menebak ulang);
   - koreksi yang diketuk diingat sebagai alias dan dipakai ucapan berikutnya;
   - "buat kategori X" dikenali sebagai niat, bukan perintah catat;
   - ucapan yang sudah jelas TIDAK berubah jadi chip. */

import { askVoice } from '../src/lib/chat/voiceAsk.js'
import { parseVoice } from '../src/lib/chat/voiceCapture.js'
import { applyAliases, rememberAlias } from '../src/lib/chat/voiceAlias.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const has = (s, part, label) => check(String(s ?? '').includes(part), label, s)

const NOW = new Date(2026, 11, 15, 10, 0, 0)
const ACCOUNTS = [
  { id: 'a-bca', name: 'BCA', kind: 'bank', balance: 1000000 },
  { id: 'a-bcad', name: 'BCA Digital', kind: 'bank', balance: 500000 },
  { id: 'a-bri', name: 'BRI', kind: 'bank', balance: 2000000 },
  { id: 'a-tunai', name: 'Tunai', kind: 'tunai', balance: 100000 },
]
const CATEGORIES = [
  { id: 'c-makan', name: 'Makanan', kind: 'pengeluaran' },
  { id: 'c-mm', name: 'Makan & Minum', kind: 'pengeluaran' },
  { id: 'c-tagihan', name: 'Tagihan & Utilitas', kind: 'pengeluaran' },
  { id: 'c-internet', name: 'Tagihan Internet', kind: 'pengeluaran' },
]
const TXS = [
  { kind: 'pengeluaran', amount: 500000, category_id: 'c-makan', occurred_on: '2026-12-03' },
]
const CTX = { payday: 1, accounts: ACCOUNTS, categories: CATEGORIES, budgets: [{ category_id: 'c-makan', amount: 600000 }], txs: TXS }
const ask = (text) => askVoice(text, CTX, NOW)

// ---- pertanyaan: wallet ambigu ----
{
  const r = ask('berapa saldo bca')
  check(r?.kind === 'clarify', 'BCA vs BCA Digital: kartu klarifikasi', r)
  check(r?.options?.length === 2, 'dua chip wallet', r?.options)
  check(r.options.some((o) => o.label === 'BCA') && r.options.some((o) => o.label === 'BCA Digital'), 'chip menyebut kedua nama', r?.options)
  const picked = r.options.find((o) => o.label === 'BCA').answer
  has(picked?.value, '1.000.000', 'chip membawa jawaban siap pakai')
}
{
  const r = ask('berapa saldo biri')
  check(r?.kind === 'clarify', 'salah dengar "biri": klarifikasi', r)
  check(r?.options?.length === 1 && r.options[0].label === 'BRI', 'chip menebak BRI', r?.options)
}

// ---- pertanyaan: kategori ambigu ----
{
  const r = ask('sisa anggaran makan berapa')
  check(r?.kind === 'clarify', '"makan": dua kategori mirip → klarifikasi', r)
  check(r?.options?.length === 2, 'dua chip kategori', r?.options)
  const picked = r.options.find((o) => o.label === 'Makanan').answer
  has(picked?.value, '100.000', 'chip kategori membawa sisa anggaran')
}

// ---- buat kategori ----
{
  const r = ask('buat kategori kopi susu')
  check(r?.kind === 'newCategory' && r.name === 'kopi susu', '"buat kategori X" jadi niat kategori', r)
}

// ---- catat: wallet salah dengar ----
const pctx = { accounts: ACCOUNTS, categories: CATEGORIES, rules: [] }
{
  const r = parseVoice('catat pengeluaran 25 ribu biri', pctx, '2026-12-15')
  check(r.kind === 'clarify', 'catat "biri": klarifikasi, bukan langsung simpan', r)
  check(r.heard === 'biri', 'kata yang salah didengar disimpan untuk alias', r.heard)
  const opt = r.options.find((o) => o.label === 'BRI')
  check(opt?.prefill?.accountId === 'a-bri', 'chip wallet mengisi BRI', opt)
  check(opt?.prefill?.note === '', 'kata salah dengar dibuang dari catatan', opt?.prefill?.note)
  check(r.prefill?.accountId === 'a-tunai', '"Tetap catat" memakai wallet jatuhan', r.prefill)
}

// ---- catat: kategori ambigu ----
{
  const r = parseVoice('catat pengeluaran 50 ribu tagihan', pctx, '2026-12-15')
  check(r.kind === 'clarify', 'catat "tagihan": dua kategori → klarifikasi', r)
  check(r.options?.length === 2, 'dua chip kategori catat', r?.options)
}

// ---- catat yang sudah jelas tidak berubah ----
{
  const r = parseVoice('catat pengeluaran 25 ribu tunai makan', pctx, '2026-12-15')
  check(r.kind === 'catat', 'wallet dan kategori jelas: langsung catat', r)
  check(r.prefill?.accountId === 'a-tunai', 'wallet Tunai terisi', r?.prefill)
  check(r.prefill?.categoryId === 'c-makan', 'kategori Makanan terisi', r?.prefill)
}

// ---- alias: hanya dari ketukan, berlaku untuk wallet + kategori ----
{
  let map = rememberAlias({}, 'biri', 'account', 'a-bri')
  map = rememberAlias(map, 'makan minum', 'category', 'c-mm')
  const a = applyAliases('catat pengeluaran 25 ribu biri makan minum', map, { accounts: ACCOUNTS, categories: CATEGORIES })
  has(a.text, 'BRI', 'alias wallet mengganti kata yang salah')
  has(a.text, 'Makan & Minum', 'alias kategori multi-kata ikut terganti')
  check(a.used.length === 2, 'dua alias dilaporkan terpakai', a.used)
}
{
  const map = rememberAlias({}, 'biri', 'account', 'sudah-dihapus')
  const a = applyAliases('biri', map, { accounts: ACCOUNTS })
  check(a.text === 'biri', 'wallet yang sudah dihapus: alias dilewati', a)
}

if (fails) {
  console.log(`\n${fails} gagal`)
  process.exit(1)
}
console.log('\nsemua lulus')
