import assert from 'node:assert/strict'
import { parseAuthError } from '../src/lib/auth/guestUrl.js'

assert.equal(parseAuthError('', ''), null)
assert.equal(parseAuthError('?code=abc', ''), null)

const q = parseAuthError('?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user', '')
assert.equal(q.conflict, true)
assert.equal(q.description, 'Identity is already linked to another user')

const h = parseAuthError('', '#error=server_error&error_description=Identity%20is%20already%20linked%20to%20another%20user')
assert.equal(h.conflict, true)

const other = parseAuthError('?error=access_denied&error_description=User+cancelled', '')
assert.equal(other.conflict, false)
assert.equal(other.error, 'access_denied')

console.log('test-guest: OK')
