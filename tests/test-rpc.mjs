import assert from 'node:assert/strict'
import { rpcHilang } from '../src/lib/data/rpc.js'

let n = 0
const check = (name, fn) => { fn(); n++; console.log('ok', name) }

check('fungsi tidak ada di server dikenali', () => {
  assert.equal(rpcHilang({ code: 'PGRST202', message: 'x' }), true)
  assert.equal(rpcHilang({ code: '42883', message: 'function public.buat_kantong() does not exist' }), true)
  assert.equal(rpcHilang({ message: 'Could not find the function public.buat_kantong(p_induk) in the schema cache' }), true)
})

check('galat lain tidak dianggap fungsi hilang', () => {
  assert.equal(rpcHilang(null), false)
  assert.equal(rpcHilang(undefined), false)
  assert.equal(rpcHilang({ code: 'P0001', message: 'Saldo tidak mencukupi' }), false)
  assert.equal(rpcHilang({ message: 'Wallet induk tidak ditemukan' }), false)
  assert.equal(rpcHilang({ code: '23505', message: 'duplicate key' }), false)
})

console.log(`\n${n} uji lulus`)
