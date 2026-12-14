/* Logo bank dan e-wallet dari katalog `idn-finlogos`, dimuat lewat CDN.

   Dua bagian:
   1. `walletLogoSlug(nama)` mencocokkan nama wallet yang diketik pengguna
      dengan slug di katalog (indeks `CATALOG` di bawah: bank + e-wallet saja,
      bukan seluruh 572 logo). Pencocokan dibuat longgar tapi hati-hati supaya
      "Dana Darurat" tidak memakai logo DANA:
        a. nama utuh (huruf kecil tanpa spasi/tanda baca) = nama/slug/sebutan lain;
        b. tanpa kata umum (bank, tabungan, rekening, ...): "Bank BCA", "BCA Tabungan";
           sisanya hanya boleh satu merek (dua kata untuk "CIMB Niaga");
        c. salah ketik satu huruf pada nama yang cukup panjang ("Mandri"),
           hanya bila cocok ke tepat satu logo.
   2. `walletLogoUrl(slug)` = alamat SVG di jsDelivr, dikunci ke versi paket
      supaya slug di indeks ini dan gambarnya selalu sepaham.

   Menambah sebutan lain: tambahkan ke `ALIASES`. Menaikkan versi paket:
   perbarui `LOGO_VERSION` dan cek slug baru di README idn-finlogos. */

import { isPaylaterName } from '../finance/paylater.js'

export const LOGO_VERSION = '2.5.0'
export const walletLogoUrl = (slug) =>
  `https://cdn.jsdelivr.net/npm/idn-finlogos@${LOGO_VERSION}/dist/icons/${slug}.svg`

/* slug|Nama tampil. Hanya versi terbaru tiap merek (tanpa -alt/-old). Baris `--ewallet--` memisahkan
   bank (di atasnya) dari e-wallet (di bawahnya): dari situ `walletKind` tahu jenis wallet. */
const CATALOG = `
allo|Allo
aladin|Aladin
amar-bank|Amar Bank
anz|ANZ
bangkok-bank|Bangkok Bank
bank-artha-graha-internasional|Bank Artha Graha Internasional
bank-bengkulu|Bank Bengkulu
bank-bjb|Bank BJB
bank-bjb-syariah|Bank BJB Syariah
bank-bpd-aceh|Bank BPD Aceh
bank-bpd-bali|Bank BPD Bali
bank-bpd-banten|Bank BPD Banten
bank-bpd-diy|Bank BPD DIY
bank-bpd-jambi|Bank BPD Jambi
bank-bpd-jateng|Bank BPD Jateng
bank-bpd-jatim|Bank BPD Jatim
bank-bpd-kalbar|Bank BPD Kalbar
bank-bpd-kalimantan-timur|Bank BPD Kalimantan Timur
bank-bpd-kalsel|Bank BPD Kalsel
bank-bpd-kalteng|Bank BPD Kalteng
bank-bpd-lampung|Bank BPD Lampung
bank-bpd-maluku-malut|Bank BPD Maluku Malut
bank-bpd-ntb-syariah|Bank BPD NTB Syariah
bank-bpd-ntt|Bank BPD NTT
bank-bpd-papua|Bank BPD Papua
bank-bpd-riau-kepri|Bank BPD Riau Kepri
bank-bpd-riau-kepri-syariah|Bank BPD Riau Kepri Syariah
bank-bpd-sulselbar|Bank BPD Sulselbar
bank-bpd-sulteng|Bank BPD Sulteng
bank-bpd-sultra|Bank BPD Sultra
bank-bpd-sulutgo|Bank BPD Sulutgo
bank-bpd-sumsel-babel|Bank BPD Sumsel Babel
bank-bpd-sumut|Bank BPD Sumut
bank-bumi-artha|Bank Bumi Artha
bank-capital|Bank Capital
bank-ganesha|Bank Ganesha
bank-ina|Bank INA
bank-index-selindo|Bank Index Selindo
bank-jakarta|Bank Jakarta
bank-jasa-jakarta|Bank Jasa Jakarta
bank-lampung|Bank Lampung
bank-mas|Bank MAS
bank-maspion|Bank Maspion
bank-mayapada|Bank Mayapada
bank-mayora|Bank Mayora
bank-mestika-dharma|Bank Mestika Dharma
bank-nagari|Bank Nagari
bank-of-america|Bank of America
bank-of-china|Bank of China
bank-of-india|Bank of India
bank-of-india-indonesia|Bank of India Indonesia
bank-raya|Bank Raya
bank-resona-perdania|Bank Resona Perdania
bank-sahabat-sampoerna|Bank Sahabat Sampoerna
bank-saqu|Bank Saqu
bank-smbc-indonesia|Bank SMBC Indonesia
bank-victoria|Bank Victoria
bank-victoria-syariah|Bank Victoria Syariah
bank-woori-saudara|Bank Woori Saudara
bca|BCA
bca-digital|BCA Digital
bca-syariah|BCA Syariah
blu-bca|blu by BCA Digital
bnc|BNC
bni|BNI
bnp-paribas|BNP Paribas
bri|BRI
bsi|BSI
bsn|BSN
btn|BTN
btn-syariah|BTN Syariah
btpn|BTPN
btpn-syariah|BTPN Syariah
ccb-indonesia|CCB Indonesia
cimb-niaga|CIMB Niaga
cimb-niaga-syariah|CIMB Niaga Syariah
citibank|Citibank
commonwealth|Commonwealth
credit-suisse|Credit Suisse
ctbc-bank|CTBC Bank
danamon|Danamon
danamon-syariah|Danamon Syariah
dbs|DBS
deutsche-bank|Deutsche Bank
hibank|hibank
hsbc|HSBC
ibk-bank|IBK Bank
icbc|ICBC
ing-bank|ING Bank
j-trust-bank|J Trust Bank
jago|Jago
jenius|Jenius
jp-morgan-chase|JP Morgan Chase
kb-bukopin|KB Bukopin
kb-bukopin-syariah|KB Bukopin Syariah
keb-hana-bank|KEB Hana Bank
krom|Krom
line-bank|LINE Bank
mandiri|Mandiri
mandiri-taspen|Mandiri Taspen
maybank|Maybank
mega|Mega
mega-syariah|Mega Syariah
mizuho-bank|Mizuho Bank
mnc-bank|MNC Bank
muamalat|Bank Muamalat
mufg|MUFG
nanobank-syariah|Nanobank Syariah
nobu|NOBU
ocbc-nisp|OCBC NISP
ok-bank|OK Bank
panin-dubai-syariah|Panin Dubai Syariah
paninbank|PaninBank
permata|Permata Bank
prima-bank|PRIMA Bank
qnb|QNB
sbi-indonesia|SBI Indonesia
seabank|SeaBank
shinhan-bank|Shinhan Bank
sinarmas|Sinarmas
sinarmas-syariah|Sinarmas Syariah
standard-chartered|Standard Chartered
superbank|Superbank
uob|UOB
welab-bank|Welab Bank
--ewallet--
astra-pay|Astra Pay
bluepay|Bluepay
dana|DANA
dipay|Dipay
doku|DOKU
dutamoney|Dutamoney
gopay|GoPay
i-saku|i.saku
jakone-pay|JakOne Pay
kaspro|Kaspro
linkaja|LinkAja
motion-pay|Motion Pay
netzme|Netzme
otto-pay|OTTO Pay
ovo|OVO
paydia|Paydia
paytren|Paytren
pospay|Pospay
shopee-pay|Shopee Pay
speedcash|SpeedCash
truemoney|TrueMoney
uangku|Uangku
yukk|Yukk
grab-pay|Grab Pay
alipay|Alipay
apple-pay|Apple Pay
google-pay|Google Pay
samsung-pay|Samsung Pay
line-pay|LINE Pay
wechat-pay|WeChat Pay
paypal|PayPal
wise|Wise
flip|Flip
bca-flazz|BCA Flazz
mandiri-e-money|Mandiri e-money
bri-brizzi|BRI BRIZZI
bni-tapcash|BNI TapCash
`

/* Sebutan lain → slug: singkatan, nama aplikasi (BRImo → logo BRI, bukan ikon
   aplikasinya), dan nama lama. Kunci ditulis tanpa spasi/tanda baca. */
const ALIASES = {
  mbca: 'bca', bcamobile: 'bca', klikbca: 'bca',
  brimo: 'bri', bnimobile: 'bni', wondr: 'bni', wondrbybni: 'bni',
  livin: 'mandiri', livinbymandiri: 'mandiri', mandirilivin: 'mandiri',
  byond: 'bsi', byondbybsi: 'bsi', bsimobile: 'bsi',
  bale: 'btn', balebybtn: 'btn',
  cimb: 'cimb-niaga', octo: 'cimb-niaga', octomobile: 'cimb-niaga',
  neo: 'bnc', neocommerce: 'bnc', bankneo: 'bnc', bankneocommerce: 'bnc',
  blu: 'blu-bca', blubybca: 'blu-bca', bluaccount: 'blu-bca', blubybcadigital: 'blu-bca', bcadigital: 'blu-bca',
  ocbc: 'ocbc-nisp', nisp: 'ocbc-nisp',
  panin: 'paninbank',
  permatabank: 'permata', permatame: 'permata', permatamobilex: 'permata',
  dbankpro: 'danamon', bankdanamon: 'danamon',
  bankmega: 'mega', megasmile: 'mega',
  bankjago: 'jago', banksea: 'seabank',
  bjb: 'bank-bjb', bjbsyariah: 'bank-bjb-syariah',
  dki: 'bank-jakarta', bankdki: 'bank-jakarta',
  bukopin: 'kb-bukopin', kbbank: 'kb-bukopin',
  amar: 'amar-bank', saqu: 'bank-saqu',
  maspion: 'bank-maspion', mayapada: 'bank-mayapada', nagari: 'bank-nagari',
  ganesha: 'bank-ganesha', mestika: 'bank-mestika-dharma',
  sampoerna: 'bank-sahabat-sampoerna', bumiartha: 'bank-bumi-artha',
  arthagraha: 'bank-artha-graha-internasional', woori: 'bank-woori-saudara',
  citi: 'citibank', stanchart: 'standard-chartered', scb: 'standard-chartered',
  jpmorgan: 'jp-morgan-chase', hana: 'keb-hana-bank', kebhana: 'keb-hana-bank',
  spay: 'shopee-pay', ottopay: 'otto-pay', otto: 'otto-pay', ottocash: 'otto-pay',
  grabpay: 'grab-pay', flazz: 'bca-flazz', emoney: 'mandiri-e-money', brizzi: 'bri-brizzi', tapcash: 'bni-tapcash',
}

/* Kata yang boleh menyertai nama tanpa mengubah artinya. */
const GENERIC = new Set([
  'bank', 'tabungan', 'rekening', 'giro', 'utama', 'pribadi', 'gaji', 'payroll',
  'mobile', 'digital', 'app', 'kartu', 'card', 'debit', 'kredit', 'wallet', 'dompet',
])

const squash = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const wordsOf = (s) => String(s ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/* kunci (tanpa spasi/tanda baca) → slug. Nama utuh dan slug mendapat kunci;
   sebutan lain dari ALIASES menyusul. Yang lebih dulu menang. */
const KEYS = new Map()
export const SLUGS = new Set()
const KIND_OF = new Map()
const NAME_OF = new Map()
const CANON = new Map()
const put = (key, slug) => { if (key && !KEYS.has(key)) KEYS.set(key, slug) }
let section = 'bank'
for (const line of CATALOG.split('\n')) {
  if (line.trim() === '--ewallet--') { section = 'ewallet'; continue }
  const [slug, name] = line.trim().split('|')
  if (!slug || !name) continue
  SLUGS.add(slug)
  KIND_OF.set(slug, section)
  NAME_OF.set(slug, name)
  put(squash(slug), slug)
  put(squash(name), slug)
  /* Hanya nama dan slug (bukan sebutan lain) yang boleh merapikan huruf: "bca" → "BCA". */
  if (!CANON.has(squash(name))) CANON.set(squash(name), name)
  if (!CANON.has(squash(slug))) CANON.set(squash(slug), name)
  /* "Bank BPD Jatim" juga dikenal sebagai "Bank Jatim" dan "BPD Jatim". */
  const bpd = /^bank-bpd-(.+)$/.exec(slug)
  if (bpd) { put(squash(`bank ${bpd[1]}`), slug); put(squash(`bpd ${bpd[1]}`), slug) }
}
for (const [key, slug] of Object.entries(ALIASES)) {
  if (SLUGS.has(slug)) put(key, slug)
}

/* Jarak sunting ≤ 1 (satu huruf berbeda, tambah, atau hilang). */
function oneEdit(a, b) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1)
  const [s, l] = a.length < b.length ? [a, b] : [b, a]
  return s.slice(i) === l.slice(i + 1)
}

const MIN_FUZZY = 6
const cache = new Map()

function resolve(name) {
  const whole = squash(name)
  if (!whole) return null
  if (KEYS.has(whole)) return KEYS.get(whole)

  const words = wordsOf(name)
  const rest = words.filter((w) => !GENERIC.has(w))
  if (rest.length === 0) return null
  const joined = rest.join('')
  if (rest.length <= 2) {
    if (KEYS.has(joined)) return KEYS.get(joined)
    if (rest.length === 2 && KEYS.has(rest[0] + rest[1])) return KEYS.get(rest[0] + rest[1])
  }

  /* Salah ketik satu huruf: harus cukup panjang dan tepat satu logo yang cocok. */
  if (rest.length <= 2 && joined.length >= MIN_FUZZY) {
    const hits = new Set()
    for (const [key, slug] of KEYS) {
      if (key.length >= MIN_FUZZY && oneEdit(joined, key)) hits.add(slug)
    }
    if (hits.size === 1) return [...hits][0]
  }
  return null
}

/* E-wallet yang belum punya logo di katalog tetap dikenali jenisnya. */
const EXTRA_EWALLET = new Set(['sakuku', 'bcasakuku', 'isaku', 'dompetdigital', 'ewallet'])

/** Jenis wallet dari namanya: 'paylater', 'bank' atau 'ewallet'. Paylater/kartu kredit lebih dulu ("GoPay Later"
 *  punya logo GoPay tapi bukan e-wallet); lalu katalog; lalu kata kunci (…pay, wallet, saku); nama yang
 *  tak dikenal dianggap bank (jenis paling umum). Pengguna tetap bisa mengubahnya. */
export function walletKind(name) {
  if (isPaylaterName(name)) return 'paylater'
  const slug = walletLogoSlug(name)
  if (slug) return KIND_OF.get(slug) ?? 'bank'
  if (EXTRA_EWALLET.has(squash(name))) return 'ewallet'
  const words = wordsOf(name)
  if (words.some((w) => (w.length > 3 && w.endsWith('pay')) || w === 'wallet' || w === 'ewallet' || w === 'emoney')) return 'ewallet'
  return 'bank'
}

/** Nama tampil resmi dari katalog bila `name` persis nama/slug-nya (mis. "bca" → "BCA", "gopay" → "GoPay"), selain itu null. */
export const walletLabel = (name) => CANON.get(squash(name)) ?? null

/** Nama tampil resmi dari sebutan lain yang persis ("bluAccount" → "blu by BCA Digital"). Hanya sebutan
 *  minimal 6 huruf, supaya singkatan pendek ("neo", "dki") di kepala dokumen tidak salah terbaca. */
export function walletAliasLabel(name) {
  const key = squash(name)
  if (key.length < 6) return null
  const slug = ALIASES[key]
  return slug && SLUGS.has(slug) ? NAME_OF.get(slug) ?? null : null
}

/* Sebutan lain per slug, dibalik dari ALIASES, dipakai pencarian saran. */
const ALIAS_KEYS = new Map()
for (const [key, slug] of Object.entries(ALIASES)) {
  if (!SLUGS.has(slug)) continue
  if (!ALIAS_KEYS.has(slug)) ALIAS_KEYS.set(slug, [])
  ALIAS_KEYS.get(slug).push(key)
}

/** Saran nama saat pengguna mengetik: "sea" → [{ slug, name: 'SeaBank', kind: 'bank' }].
 *  Urutan: sama persis, awalan nama, awalan sebutan lain (\"brimo\"), awalan salah satu kata
 *  (\"jatim\" → Bank BPD Jatim), lalu mengandung (mulai 3 huruf). Seri: nama lebih pendek dulu,
 *  lalu urutan katalog. Kurang dari 2 huruf atau kata umum (\"bank\") tidak diberi saran. */
export function walletSuggest(query, limit = 5) {
  const q = squash(query)
  if (q.length < 2 || GENERIC.has(q)) return []
  const hits = []
  let order = 0
  for (const slug of SLUGS) {
    const name = NAME_OF.get(slug)
    const key = squash(name)
    let rank = null
    if (key === q) rank = 0
    else if (key.startsWith(q)) rank = 1
    else if ((ALIAS_KEYS.get(slug) ?? []).some((a) => a.startsWith(q))) rank = 2
    else if (wordsOf(name).some((w) => w.startsWith(q))) rank = 3
    else if (q.length >= 3 && key.includes(q)) rank = 4
    if (rank !== null) hits.push({ slug, name, kind: KIND_OF.get(slug) ?? 'bank', rank, order })
    order += 1
  }
  hits.sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.order - b.order)
  return hits.slice(0, limit).map(({ slug, name, kind }) => ({ slug, name, kind }))
}

/** Slug logo di idn-finlogos untuk nama wallet, atau null bila tak ada yang cocok. */
export function walletLogoSlug(name) {
  const k = String(name ?? '')
  if (!cache.has(k)) cache.set(k, resolve(k))
  return cache.get(k)
}

/* SVG idn-finlogos 2.5.0 tidak memuat `xmlns`. Tanpa itu browser menganggapnya XML biasa:
   dibuka langsung muncul "This XML file does not appear to have any style information",
   dan sebagai <img src> gagal dirender (onerror). Jadi teks SVG diunduh, `xmlns`
   ditambahkan bila belum ada, lalu ditampilkan lewat blob URL (lihat WalletMark). */
export function withSvgNamespace(svg) {
  const text = String(svg ?? '')
  return /<svg\b[^>]*\sxmlns\s*=/.test(text)
    ? text
    : text.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"')
}
