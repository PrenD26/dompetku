/* Penyimpan antrean offline: tidak boleh bilang "tersimpan" bila tidak tersimpan, dan harus pulih dari cadangan.
   Jalankan: `node tests/test-antrean-simpan.mjs` */
import assert from 'node:assert/strict'
import { buatPenyimpan } from '../src/lib/data/antreanSimpan.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

const dunia = ({ batas = Infinity, cadanganMati = false } = {}) => {
  const ls = new Map()
  const cad = new Map()
  const log = { change: 0, penuh: 0 }
  const api = {
    getItem: (k) => (ls.has(k) ? ls.get(k) : null),
    setItem: (k, v) => { if (String(v).length > batas) throw new Error('QuotaExceededError'); ls.set(k, String(v)) },
    removeItem: (k) => { ls.delete(k) },
  }
  const p = buatPenyimpan({
    ls: api,
    kunci: (u) => `q:${u}`,
    cadangan: {
      simpan: async (u, l) => { if (cadanganMati) throw new Error('idb mati'); cad.set(u, JSON.parse(JSON.stringify(l))); return true },
      baca: async (u) => cad.get(u),
    },
    onChange: () => { log.change += 1 },
    onPenuh: () => { log.penuh += 1 },
  })
  return { p, ls, cad, log, api }
}
const item = (id) => ({ id, type: 'tx', payload: { amount: 1 }, status: 'pending' })

/* normal: tersimpan di localStorage dan cadangan, tanpa peringatan */
{
  const w = dunia()
  eq(await w.p.tulis('u', [item('a')]), true, 'tulis normal berhasil')
  eq(w.p.baca('u'), [item('a')], 'dibaca kembali')
  eq(w.cad.get('u'), [item('a')], 'cadangan ikut terisi')
  eq(w.log.penuh, 0, 'tanpa peringatan')
}

/* localStorage penuh, cadangan hidup: berhasil, antrean tetap terbaca, pengguna diberi tahu SEKALI */
{
  const w = dunia({ batas: 10 })
  eq(await w.p.tulis('u', [item('a')]), true, 'cadangan menyelamatkan')
  eq(w.p.baca('u'), [item('a')], 'antrean tetap terbaca dari memori')
  eq(w.cad.get('u'), [item('a')], 'cadangan memegang catatan')
  eq(await w.p.tulis('u', [item('a'), item('b')]), true, 'tulis kedua')
  eq(w.log.penuh, 1, 'peringatan hanya sekali')
}

/* keduanya gagal: false, supaya pemanggil menampilkan galat */
{
  const w = dunia({ batas: 10, cadanganMati: true })
  eq(await w.p.tulis('u', [item('a')]), false, 'tidak tersimpan = false')
  eq(w.log.penuh, 0, 'tidak ada peringatan palsu')
}

/* pemanggil membatalkan tulis yang gagal: antrean kembali ke isi semula */
{
  const w = dunia({ batas: 40, cadanganMati: true })
  eq(await w.p.tulis('u', [item('a')]), false, 'terlalu besar')
  await w.p.tulis('u', [])
  eq(w.p.baca('u'), [], 'dibatalkan = kosong lagi')
}

/* pulih dari cadangan bila localStorage kehilangan antrean */
{
  const w = dunia()
  await w.p.tulis('u', [item('a'), item('b')])
  w.ls.clear()
  eq(await w.p.pulihkan('u'), 2, 'dua catatan dipulihkan')
  eq(w.p.baca('u').map((x) => x.id), ['a', 'b'], 'isi pulih')
}

/* pulih dari isi localStorage yang rusak */
{
  const w = dunia()
  await w.p.tulis('u', [item('a')])
  w.ls.set('q:u', '{rusak')
  eq(await w.p.pulihkan('u'), 1, 'isi rusak dipulihkan')
}

/* tidak menimpa antrean yang sehat */
{
  const w = dunia()
  await w.p.tulis('u', [item('a')])
  w.cad.set('u', [item('lama')])
  eq(await w.p.pulihkan('u'), 0, 'localStorage sehat tidak disentuh')
  eq(w.p.baca('u').map((x) => x.id), ['a'], 'isi tetap')
}

/* antrean yang sengaja dikosongkan tidak dihidupkan lagi */
{
  const w = dunia()
  await w.p.tulis('u', [item('a')])
  await w.p.hapus('u')
  eq(await w.p.pulihkan('u'), 0, 'hapus lalu pulih = tetap kosong')
  eq(w.p.baca('u'), [], 'kosong')
}

/* pengguna mencatat selagi cadangan dibaca: catatan baru tidak tertimpa */
{
  const w = dunia()
  await w.p.tulis('u', [item('a')])
  w.ls.clear()
  const asli = w.cad.get('u')
  const p2 = buatPenyimpan({
    ls: w.api,
    kunci: (u) => `q:${u}`,
    cadangan: {
      simpan: async (u, l) => { w.cad.set(u, l); return true },
      baca: async () => { w.ls.set('q:u', JSON.stringify([item('baru')])); return asli },
    },
  })
  eq(await p2.pulihkan('u'), 0, 'dibatalkan karena ada catatan baru')
  eq(p2.baca('u').map((x) => x.id), ['baru'], 'catatan baru selamat')
}

/* pengguna lain tidak ikut */
{
  const w = dunia()
  await w.p.tulis('u1', [item('a')])
  eq(w.p.baca('u2'), [], 'antrean per pengguna')
}

console.log(`OK: ${n} pemeriksaan`)
