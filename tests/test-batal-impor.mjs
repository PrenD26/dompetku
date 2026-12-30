import assert from 'node:assert/strict'
import { saldoAwalLama, pesanBatal, ringkasBatal, batalkanImpor } from '../src/lib/impor/batal.js'

assert.deepEqual(saldoAwalLama([
  { id: 'a', lama: 100, baru: 500 }, { id: 'b', lama: 7, baru: 7 }, { id: 'a', lama: 1, baru: 2 }, { id: 'c', lama: null, baru: 1 }, { lama: 1, baru: 2 },
]), [{ id: 'a', nilai: 100 }])
assert.match(pesanBatal({ file: 'mutasi.csv', imported: 12 }), /12 transaksi.*mutasi\.csv/)
assert.equal(ringkasBatal({ dihapus: 3, transfer_lama: 0 }), '3 transaksi impor dihapus')
assert.match(ringkasBatal({ dihapus: 3, transfer_lama: 2 }), /2 transfer lama/)
assert.equal(ringkasBatal({ dihapus: 0 }), 'Impor dibatalkan')

const rpc = (r) => ({ rpc: async () => r })
assert.deepEqual(await batalkanImpor(rpc({ data: { dihapus: 2 }, error: null }), 'x'), { ok: true, res: { dihapus: 2 } })
assert.match((await batalkanImpor(rpc({ data: null, error: { code: 'PGRST202', message: 'x' } }), 'x')).pesan, /migrasi/)
assert.match((await batalkanImpor(rpc({ data: null, error: { message: 'Impor tidak ditemukan' } }), 'x')).pesan, /tidak ditemukan/)
console.log('test-batal-impor: lulus')
