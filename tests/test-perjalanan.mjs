import assert from 'node:assert/strict'
import { totalTrip, bacaPerjalanan, simpanPerjalanan } from '../src/lib/finance/perjalanan.js'
const store = new Map(); globalThis.localStorage = { getItem:k=>store.get(k)??null, setItem:(k,v)=>store.set(k,v) }
const trip={links:{a:{category:'Makanan',share:50},b:{category:'Tiket',share:100},missing:{category:'Lainnya',share:20}}}
const txs=[{id:'a',kind:'pengeluaran',amount:100},{id:'b',kind:'pengeluaran',amount:100},{id:'c',kind:'pemasukan',amount:300}]
const result=totalTrip(trip,txs)
assert.equal(result.total,200); assert.equal(result.personal,150); assert.deepEqual(result.categories,{Makanan:100,Tiket:100})
simpanPerjalanan('a',[trip]); assert.equal(bacaPerjalanan('a').length,1); assert.deepEqual(bacaPerjalanan('b'),[])
console.log('Perjalanan OK')
