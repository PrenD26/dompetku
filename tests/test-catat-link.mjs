import assert from 'node:assert/strict'
import { parseCatatLink, handleCatatLink, takeCatat } from '../src/lib/view/catatLink.js'

assert.deepEqual(parseCatatLink('id.avara.app://catat?jenis=keluar'), { kind: 'pengeluaran' })
assert.deepEqual(parseCatatLink('id.avara.app://catat?jenis=masuk'), { kind: 'pemasukan' })
assert.deepEqual(parseCatatLink('id.avara.app://catat?jenis=masuk&t=1766100000000'), { kind: 'pemasukan' })
assert.deepEqual(parseCatatLink('id.avara.app://catat'), { kind: 'pengeluaran' })
assert.deepEqual(parseCatatLink('id.avara.app://catat/?jenis=masuk'), { kind: 'pemasukan' })
assert.deepEqual(parseCatatLink('id.avara.app://catat?jenis=aneh'), { kind: 'pengeluaran' })

assert.equal(parseCatatLink('id.avara.app://login?code=1'), null)
assert.equal(parseCatatLink('id.avara.app://drive#access_token=x'), null)
assert.equal(parseCatatLink('id.avara.app://catatan'), null)
assert.equal(parseCatatLink(''), null)
assert.equal(parseCatatLink(undefined), null)

assert.equal(handleCatatLink('id.avara.app://login'), false)
assert.equal(takeCatat(), null)
assert.equal(handleCatatLink('id.avara.app://catat?jenis=masuk'), true)
const req = takeCatat()
assert.equal(req.kind, 'pemasukan')
assert.equal(takeCatat(), null)

console.log('test-catat-link: OK')
