import assert from 'node:assert/strict'
import { terimaBagikan, takeBagikan } from '../src/lib/view/bagikanMasuk.js'

const baca = async (path) => { if (path === 'rusak') throw new Error('x'); return new Blob(['isi']) }
const berkas = (path) => ({ path, name: `${path}.png`, type: 'image/png' })
let gagal = 0
const onGagal = (n) => { gagal += n }

assert.equal(await terimaBagikan({ ambil: async () => ({ berkas: [], gagal: 0 }), baca, onGagal }), false)
assert.equal(takeBagikan(), null)
assert.equal(await terimaBagikan({ ambil: async () => ({ berkas: [berkas('a'), berkas('rusak'), berkas('b')], gagal: 1 }), baca, onGagal }), true)
assert.equal(gagal, 2)
const p = takeBagikan()
assert.deepEqual(p.files.map((f) => [f.name, f.type, f.lastModified]), [['a.png', 'image/png', 0], ['b.png', 'image/png', 0]])
assert.equal(takeBagikan(), null, 'hanya sekali')
console.log('OK')
