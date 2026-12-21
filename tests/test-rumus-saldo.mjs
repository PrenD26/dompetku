/* Rumus saldo wallet ditulis dua kali: di view `account_balances` (SQL) dan di klien (`txEffect`, walletFlow.js).
   Tes ini mengunci keduanya supaya tidak melenceng lagi (dulu `dividen` hanya dikenal klien).
   Dijalankan: `node tests/test-rumus-saldo.mjs`. Murni, tanpa database. */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { txEffect } from '../src/lib/finance/walletFlow.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

/* Definisi view TERBARU: migrasi terakhir (urut nama) yang membuatnya. */
const dir = new URL('../supabase/migrations/', import.meta.url)
const defs = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => ({ f, sql: readFileSync(new URL(f, dir), 'utf8').replace(/\s+/g, ' ') }))
  .filter(({ sql }) => /create or replace view public\.account_balances/i.test(sql))
assert.ok(defs.length > 0, 'tidak ada migrasi yang mendefinisikan account_balances')
const view = defs[defs.length - 1].sql

const A = new Set(['a'])
const x = (o) => txEffect({ account_id: 'a', amount: 1000, fee: 0, ...o }, A)

check('trade: jenis yang menambah saldo di SQL = jenis yang menambah saldo di klien', () => {
  const inn = [...(view.match(/it\.kind IN \(([^)]*)\)/i)?.[1] ?? '').matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort()
  const out = [...view.matchAll(/it\.kind = '([a-z]+)'/gi)].map((m) => m[1]).filter((k) => !inn.includes(k)).sort()
  assert.deepEqual(inn, ['dividen', 'jual'], 'SQL: trade uang masuk')
  assert.deepEqual(out, ['beli'], 'SQL: trade uang keluar')
  for (const k of inn) assert.ok(x({ type: 'investasi', kind: k }).inn > 0 && x({ type: 'investasi', kind: k }).out === 0, `klien: ${k} masuk`)
  for (const k of out) assert.ok(x({ type: 'investasi', kind: k }).out > 0 && x({ type: 'investasi', kind: k }).inn === 0, `klien: ${k} keluar`)
})

check('trade: biaya dikurangkan dari yang masuk dan ditambahkan ke yang keluar, di kedua sisi', () => {
  assert.match(view, /sum\(it\.amount \+ it\.fee\)[^)]*\)? ?FROM investment_trades it WHERE it\.account_id = a\.id AND it\.kind = 'beli'/i)
  assert.match(view, /sum\(it\.amount - it\.fee\)[^)]*\)? ?FROM investment_trades it WHERE it\.account_id = a\.id AND it\.kind IN/i)
  assert.deepEqual(x({ type: 'investasi', kind: 'beli', fee: 10 }), { inn: 0, out: 1010 })
  assert.deepEqual(x({ type: 'investasi', kind: 'jual', fee: 10 }), { inn: 990, out: 0 })
  assert.deepEqual(x({ type: 'investasi', kind: 'dividen', fee: 5 }), { inn: 995, out: 0 })
})

check('transaksi: pemasukan, pengeluaran, dan transfer (biasa dan setoran grup) sama di kedua sisi', () => {
  assert.match(view, /t\.account_id = a\.id AND t\.kind = 'pemasukan'/i)
  assert.match(view, /t\.kind = 'pengeluaran'/i)
  assert.match(view, /COALESCE\(t\.group_dir, 'out'(::text)?\) = 'out'/i)
  assert.match(view, /t\.group_dir = 'in'/i)
  assert.match(view, /t\.to_account_id = a\.id AND t\.kind = 'transfer'/i)
  assert.deepEqual(x({ kind: 'pemasukan' }), { inn: 1000, out: 0 })
  assert.deepEqual(x({ kind: 'pengeluaran' }), { inn: 0, out: 1000 })
  assert.deepEqual(x({ kind: 'transfer', to_account_id: 'b' }), { inn: 0, out: 1000 })
  assert.deepEqual(x({ kind: 'transfer', account_id: 'b', to_account_id: 'a' }), { inn: 1000, out: 0 })
  assert.deepEqual(x({ kind: 'transfer', group_id: 'g', group_dir: 'in' }), { inn: 1000, out: 0 })
  assert.deepEqual(x({ kind: 'transfer', group_id: 'g', group_dir: 'out' }), { inn: 0, out: 1000 })
  assert.deepEqual(x({ kind: 'transfer', group_id: 'g', group_dir: null }), { inn: 0, out: 1000 })
})

check('view mengikuti RLS pemanggil (security_invoker)', () => {
  assert.match(view, /with \(security_invoker = true\)/i)
})

console.log(`\n${n} uji lulus`)
