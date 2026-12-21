/* Daftar pantauan: antrean perubahan dipasang di atas daftar server.
   Jalankan: `node tests/test-pantauan.mjs` */
import assert from 'node:assert/strict'
import { applyOps, cleanCodes, cleanOps, pushOp, seedOps } from '../src/lib/pasar/pantauanLogika.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(cleanCodes(['BBCA', 'bbca', 'BBCA', 'TOOLONG', 5, 'GOTO']), ['BBCA', 'GOTO'], 'kode dibersihkan dan tanpa duplikat')
eq(cleanCodes(null), [], 'bukan larik')
eq(cleanOps([{ code: 'BBCA', on: true }, { code: 'x', on: true }, { code: 'GOTO' }, null]), [{ code: 'BBCA', on: true }], 'antrean rusak dibuang')

eq(pushOp([{ code: 'BBCA', on: true }], 'BBCA', false), [{ code: 'BBCA', on: false }], 'langkah terbaru menggantikan')
eq(pushOp([{ code: 'BBCA', on: true }], 'GOTO', true), [{ code: 'BBCA', on: true }, { code: 'GOTO', on: true }], 'kode lain ditambah')

eq(applyOps(['BBRI', 'BBCA'], [{ code: 'GOTO', on: true }]), ['GOTO', 'BBRI', 'BBCA'], 'tambah naik ke depan')
eq(applyOps(['BBRI', 'BBCA'], [{ code: 'BBRI', on: false }]), ['BBCA'], 'lepas bintang')
eq(applyOps(['BBRI', 'BBCA'], [{ code: 'BBCA', on: true }]), ['BBCA', 'BBRI'], 'tidak ganda')
eq(applyOps(['BBRI'], [{ code: 'GOTO', on: true }, { code: 'GOTO', on: false }]), ['BBRI'], 'tambah lalu lepas')

/* Daftar lama perangkat dipindah ke akun: urutan akhir sama dengan di perangkat. */
const local = ['TLKM', 'BBCA', 'GOTO']
eq(applyOps([], seedOps(local)), local, 'urutan terjaga saat dipindah')
eq(applyOps(['ANTM'], seedOps(local)), ['TLKM', 'BBCA', 'GOTO', 'ANTM'], 'digabung dengan daftar akun')
eq(applyOps(['BBCA'], seedOps(['TLKM'], [{ code: 'BBCA', on: false }])), ['TLKM'], 'lepas yang tertunda ikut berlaku')

console.log(`OK: ${n} pemeriksaan`)
