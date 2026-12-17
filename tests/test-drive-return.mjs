/* Izin Google Drive di APK: alamat izin dan pembacaan tautan kembali.
   Jalankan: `node tests/test-drive-return.mjs` */
import assert from 'node:assert/strict'
import { driveAuthUrl, parseDriveReturn, NATIVE_RETURN } from '../src/lib/data/driveReturn.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

const u = new URL(driveAuthUrl({ clientId: 'cid.apps', appUrl: 'https://avara.example/', scope: 'https://www.googleapis.com/auth/drive.file', state: 'abc', hint: 'a@b.id' }))
eq(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
eq(u.searchParams.get('redirect_uri'), 'https://avara.example/drive-callback.html', 'garis miring akhir dibuang')
eq(u.searchParams.get('response_type'), 'token')
eq(u.searchParams.get('login_hint'), 'a@b.id')
eq(u.searchParams.get('state'), 'abc')
assert.ok(!new URL(driveAuthUrl({ clientId: 'c', appUrl: 'https://x.id', scope: 's', state: 't' })).searchParams.has('login_hint'), 'tanpa petunjuk akun'); n += 1

const ok = `${NATIVE_RETURN}#access_token=ya29.xyz&token_type=Bearer&expires_in=3599&scope=drive.file&state=abc`
eq(parseDriveReturn(ok, 'abc', 1000), { token: { value: 'ya29.xyz', exp: 1000 + 3599000 } }, 'token dan masa berlaku')
eq(parseDriveReturn(ok, 'lain', 0), { error: 'state' }, 'state beda ditolak')
eq(parseDriveReturn(ok, undefined, 0), { error: 'state' }, 'tanpa permintaan yang menunggu ditolak')
eq(parseDriveReturn(`${NATIVE_RETURN}#error=access_denied&state=abc`, 'abc'), { error: 'access_denied' }, 'izin ditolak')
eq(parseDriveReturn(`${NATIVE_RETURN}#state=abc`, 'abc'), { error: 'kosong' }, 'tanpa token')
eq(parseDriveReturn('id.avara.app://login?code=1', 'abc'), null, 'tautan login bukan urusan Drive')
eq(parseDriveReturn(undefined, 'abc'), null)

console.log(`OK — ${n} pemeriksaan`)
