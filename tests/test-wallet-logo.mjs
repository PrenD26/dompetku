/* Logo bank/e-wallet dari idn-finlogos (CDN). Jalankan: `node tests/test-wallet-logo.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { walletLogoSlug, walletLogoUrl, walletSuggest, withSvgNamespace, LOGO_VERSION, SLUGS } from '../src/lib/util/walletLogo.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const is = (name, slug) => assert.equal(walletLogoSlug(name), slug, `"${name}"`)

check('alamat CDN dikunci ke versi paket dan memakai slug', () => {
  assert.match(LOGO_VERSION, /^\d+\.\d+\.\d+$/)
  assert.equal(walletLogoUrl('bca'), `https://cdn.jsdelivr.net/npm/idn-finlogos@${LOGO_VERSION}/dist/icons/bca.svg`)
})

check('slug indeks unik, huruf kecil, tanpa varian -alt/-old', () => {
  for (const s of SLUGS) {
    assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/, s)
    assert.ok(!/-(alt|old|vertical)(-\d)?$/.test(s), `varian: ${s}`)
  }
  assert.ok(SLUGS.size > 150)
})

/* Daftar "Populer"/pencarian di AddWallet.jsx, nama persis seperti di sana. */
const QUICK = {
  BCA: 'bca', BRI: 'bri', BNI: 'bni', Mandiri: 'mandiri', BSI: 'bsi', BTN: 'btn',
  'CIMB Niaga': 'cimb-niaga', Permata: 'permata', Danamon: 'danamon', OCBC: 'ocbc-nisp',
  Maybank: 'maybank', Panin: 'paninbank', Mega: 'mega', BTPN: 'btpn', Jenius: 'jenius',
  Jago: 'jago', blu: 'blu-bca', SeaBank: 'seabank', Superbank: 'superbank',
  'Bank Neo': 'bnc', 'Allo Bank': 'allo', GoPay: 'gopay', OVO: 'ovo', DANA: 'dana',
  ShopeePay: 'shopee-pay', LinkAja: 'linkaja', 'i.saku': 'i-saku', DOKU: 'doku',
}
check('semua wallet siap pakai di AddWallet punya logo yang benar', () => {
  for (const [name, slug] of Object.entries(QUICK)) { is(name, slug); assert.ok(SLUGS.has(slug), slug) }
})

check('Sakuku tidak ada di katalog → tanpa logo (monogram)', () => is('Sakuku', null))

check('huruf besar/kecil, spasi, dan tanda baca tidak berpengaruh', () => {
  is('  OVO ', 'ovo'); is('Go-Pay', 'gopay'); is('Shopee Pay', 'shopee-pay')
  is('cimb niaga', 'cimb-niaga'); is('I.Saku', 'i-saku'); is('LinkAja!', 'linkaja')
})

check('bank dan e-wallet di luar daftar siap pakai ikut dikenali', () => {
  is('Muamalat', 'muamalat'); is('Bank Muamalat', 'muamalat'); is('UOB', 'uob'); is('DBS', 'dbs')
  is('Bank Jatim', 'bank-bpd-jatim'); is('BPD Bali', 'bank-bpd-bali'); is('BJB', 'bank-bjb')
  is('Bank DKI', 'bank-jakarta'); is('Sinarmas', 'sinarmas'); is('Bukopin', 'kb-bukopin')
  is('Kaspro', 'kaspro'); is('Netzme', 'netzme'); is('Astra Pay', 'astra-pay'); is('Grab Pay', 'grab-pay')
  is('PayPal', 'paypal'); is('Flazz', 'bca-flazz'); is('BCA Syariah', 'bca-syariah'); is('BCA Digital', 'bca-digital')
})

check('awalan/akhiran umum dan sebutan lain', () => {
  is('Bank BCA', 'bca'); is('Bank Mandiri', 'mandiri'); is('BCA Tabungan', 'bca')
  is('Rekening BRI', 'bri'); is('BCA Mobile', 'bca'); is('Livin', 'mandiri'); is('BRImo', 'bri')
  is('wondr', 'bni'); is('Bank Jago', 'jago'); is('CIMB Niaga Mobile', 'cimb-niaga')
})

check('salah ketik satu huruf pada nama yang cukup panjang', () => {
  is('Mandri', 'mandiri'); is('Shoppepay', 'shopee-pay'); is('Permta', 'permata')
  is('Linkaja', 'linkaja'); is('Superbnk', 'superbank'); is('Jeniuss', 'jenius')
})

check('nama bebas tidak salah mengambil logo', () => {
  for (const x of ['Dana Darurat', 'Dompet Harian', 'Tabungan Liburan', 'Tunai', 'Uang Saku',
    'Belanja Bulanan', 'Jakarta', 'Raya', 'Tabungan Bank', '', '   ', null, undefined, '???']) is(x, null)
})

check('DANA dan Danamon tidak tertukar; nama pendek tidak dikira salah ketik', () => {
  is('DANA', 'dana'); is('Danamon', 'danamon'); is('Dena', null); is('Mgea', null); is('Dan', null)
})

check('aturan cache logo di vite.config.js ada dan mendahului aturan OCR', () => {
  const t = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8')
  const logo = t.indexOf("cacheName: 'wallet-logos-v2'")
  const ocr = t.indexOf("cacheName: 'ocr-assets'")
  assert.ok(logo > 0 && ocr > 0, 'kedua aturan harus ada')
  assert.ok(logo < ocr, 'logo harus di atas OCR (rute pertama yang cocok yang dipakai)')
  assert.ok(t.includes('idn-finlogos@'), 'pola URL logo')
})

check('SVG tanpa xmlns diberi xmlns supaya bisa dirender sebagai gambar', () => {
  const ns = 'xmlns="http://www.w3.org/2000/svg"'
  assert.equal(withSvgNamespace('<svg fill="none" viewBox="0 0 80 26"><g/></svg>'),
    `<svg ${ns} fill="none" viewBox="0 0 80 26"><g/></svg>`)
  const ada = `<svg ${ns} viewBox="0 0 1 1"/>`
  assert.equal(withSvgNamespace(ada), ada)
})

check('saran nama: urutan, batas, dan kata umum', () => {
  const names = (q, n) => walletSuggest(q, n).map((s) => s.name)
  assert.deepEqual(names('sea'), ['SeaBank'])
  assert.deepEqual(walletSuggest('sea')[0], { slug: 'seabank', name: 'SeaBank', kind: 'bank' })
  assert.equal(walletSuggest('gopay')[0].kind, 'ewallet')
  assert.equal(names('bca')[0], 'BCA', 'sama persis di paling atas')
  assert.equal(names('brimo')[0], 'BRI', 'sebutan lain')
  assert.ok(names('jatim').includes('Bank BPD Jatim'), 'awalan salah satu kata')
  assert.equal(names('b').length, 0, 'satu huruf: tanpa saran')
  assert.equal(names('bank').length, 0, 'kata umum: tanpa saran')
  assert.equal(names('zzzz').length, 0)
  assert.ok(names('ba', 3).length <= 3, 'batas jumlah')
})

console.log(`\n${n} pemeriksaan lolos`)
