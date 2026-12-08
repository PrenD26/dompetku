import assert from 'node:assert/strict'
import { askRapi, checkRapi, needsRapi, recallRapi, saveRapi } from '../src/lib/chat/voiceRapi.js'
import { askVoice } from '../src/lib/chat/voiceAsk.js'

const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }

const prevQ = 'transaksi terbesar bulan ini'
assert.equal(needsRapi('saldo bca'), false)
assert.equal(needsRapi('kalau kopi?', prevQ), true)
assert.equal(needsRapi('transaksi terbesar bulan ini'), false)
assert.equal(needsRapi('beli kopi 20rb'), false)
assert.equal(needsRapi('saldo bank jago sekarang dong', '', { accounts: [{ name: 'Bank Jago' }] }), true)
assert.equal(needsRapi('kalau transaksi kopi?', prevQ), true)
assert.equal(needsRapi('eh anu tadi jajan apa ya'), true)

saveRapi('u', 'Kalau transaksi kopi?', 'transaksi kopi terbesar bulan ini', { prevQ })
assert.equal(recallRapi('u', 'kalau transaksi kopi', prevQ), 'transaksi kopi terbesar bulan ini')
assert.equal(recallRapi('u', 'kalau transaksi kopi', 'saldo bca'), null)
assert.equal(recallRapi('u', 'kalau transaksi kopi'), null)
saveRapi('u', 'kalau teh', 'transaksi teh')
assert.equal(recallRapi('u', 'kalau teh'), null)
saveRapi('u', 'eh coba cek saldo bca dong', 'saldo bca')
assert.equal(recallRapi('u', 'eh coba cek saldo bca dong', prevQ), 'saldo bca')

assert.equal(checkRapi({ text: 'beli kopi 25000' }, 'beli kopi'), null)
assert.equal(checkRapi({ text: 'beli kopi' }, 'beli kopi 20rb'), null)
assert.equal(checkRapi({ text: 'beli kopi 20rb' }, 'eh beli kopi 20rb').text, 'beli kopi 20rb')
assert.equal(checkRapi({ intent: 'unsupported' }, 'halo apa kabar'), null)
assert.equal(await askRapi('a b c', {}, async () => { throw new Error('offline') }), null)

const empty = askVoice('kalau transaksi kopi terbesar', { accounts: [], categories: [], txs: [] })
assert.doesNotMatch(empty.detail, /kalau/)
console.log('voice-rapi: lulus')
