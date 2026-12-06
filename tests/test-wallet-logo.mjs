import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { walletLogoKey } from '../src/lib/util/walletLogo.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const dir = new URL('../src/assets/logos/wallet/', import.meta.url)
const FILES = new Map(readdirSync(dir).map((f) => [f.replace(/\.[^.]+$/, ''), f]))

/* Daftar "Populer"/pencarian di AddWallet.jsx (nama persis seperti di sana). */
const QUICK = [
  'BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'BTN', 'CIMB Niaga', 'Permata', 'Danamon',
  'OCBC', 'Maybank', 'Panin', 'Mega', 'BTPN', 'Jenius', 'Jago', 'blu', 'SeaBank',
  'Superbank', 'Bank Neo', 'Allo Bank', 'GoPay', 'OVO', 'DANA', 'ShopeePay',
  'LinkAja', 'Sakuku', 'i.saku', 'DOKU',
]

check('semua wallet siap pakai punya logo dan berkasnya ada', () => {
  for (const name of QUICK) {
    const key = walletLogoKey(name)
    assert.ok(key, `tidak ada logo untuk ${name}`)
    assert.ok(FILES.has(key), `berkas ${key} untuk ${name} tidak ada`)
  }
})

check('tiap berkas logo dipakai minimal satu nama wallet siap pakai', () => {
  const used = new Set(QUICK.map(walletLogoKey))
  for (const k of FILES.keys()) assert.ok(used.has(k), `berkas ${k} tidak terjangkau`)
})

check('huruf besar/kecil, spasi, dan tanda baca tidak berpengaruh', () => {
  assert.equal(walletLogoKey('ovo'), 'ovo')
  assert.equal(walletLogoKey('  OVO '), 'ovo')
  assert.equal(walletLogoKey('Go-Pay'), 'gopay')
  assert.equal(walletLogoKey('Shopee Pay'), 'shopeepay')
  assert.equal(walletLogoKey('cimb niaga'), 'cimb')
  assert.equal(walletLogoKey('I.Saku'), 'isaku')
})

check('sebutan lain dan awalan "Bank" ikut dikenali', () => {
  assert.equal(walletLogoKey('Bank BCA'), 'bca')
  assert.equal(walletLogoKey('Bank Mandiri'), 'mandiri')
  assert.equal(walletLogoKey('Livin'), 'mandiri')
  assert.equal(walletLogoKey('Bank Jago'), 'jago')
  assert.equal(walletLogoKey('BCA Tabungan'), 'bca')
  assert.equal(walletLogoKey('BRImo'), 'bri')
  assert.equal(walletLogoKey('wondr'), 'bni')
})

check('nama bebas tidak salah mengambil logo', () => {
  assert.equal(walletLogoKey('Dana Darurat'), null)
  assert.equal(walletLogoKey('Dompet Harian'), null)
  assert.equal(walletLogoKey('Tabungan Liburan'), null)
  assert.equal(walletLogoKey('Tunai'), null)
  assert.equal(walletLogoKey(''), null)
  assert.equal(walletLogoKey(null), null)
  assert.equal(walletLogoKey('Mega Hemat'), null)
})

check('DANA dan Danamon tidak tertukar', () => {
  assert.equal(walletLogoKey('DANA'), 'dana')
  assert.equal(walletLogoKey('Danamon'), 'danamon')
})

check('logo SVG berisi gambar yang valid (xmlns + viewBox)', () => {
  for (const [k, f] of FILES) {
    if (!f.endsWith('.svg')) continue
    const t = readFileSync(new URL(f, dir), 'utf8')
    assert.ok(t.includes('xmlns="http://www.w3.org/2000/svg"'), `${k}: tanpa xmlns`)
    assert.ok(/viewBox="[\d.\s-]+"/.test(t), `${k}: tanpa viewBox`)
  }
})

console.log(`\n${n} pemeriksaan lolos`)
