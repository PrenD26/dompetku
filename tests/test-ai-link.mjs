import assert from 'node:assert/strict'
import { parseAiLink, handleAiLink, takeAi } from '../src/lib/view/aiLink.js'

assert.deepEqual(parseAiLink('id.avara.app://ai'), { mic: false })
assert.deepEqual(parseAiLink('id.avara.app://ai?mic=1'), { mic: true })
assert.deepEqual(parseAiLink('id.avara.app://ai?mic=1&t=1766100000000'), { mic: true })
assert.deepEqual(parseAiLink('id.avara.app://ai/?mic=1'), { mic: true })
assert.deepEqual(parseAiLink('id.avara.app://ai?mic=0'), { mic: false })

assert.equal(parseAiLink('id.avara.app://catat?jenis=masuk'), null)
assert.equal(parseAiLink('id.avara.app://login?code=1'), null)
assert.equal(parseAiLink('id.avara.app://aku'), null)
assert.equal(parseAiLink(''), null)
assert.equal(parseAiLink(undefined), null)

assert.equal(handleAiLink('id.avara.app://login'), false)
assert.equal(takeAi(), null)
assert.equal(handleAiLink('id.avara.app://ai?mic=1'), true)
const req = takeAi()
assert.equal(req.mic, true)
assert.equal(takeAi(), null)

console.log('test-ai-link: OK')
