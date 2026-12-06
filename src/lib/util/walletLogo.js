/* Mencocokkan nama wallet dengan berkas logo di `src/assets/logos/wallet/`.

   Nama wallet bebas diketik pengguna, jadi pencocokan dibuat longgar tapi tetap
   hati-hati agar "Dana Darurat" tidak salah mengambil logo DANA:
   1. nama utuh (huruf kecil tanpa spasi/tanda baca) dicocokkan dengan tabel
      `LOGOS` (nama resmi + sebutan lain, mis. "cimbniaga", "livin");
   2. kalau belum cocok, kata pertama dicocokkan dengan syarat kata sisanya
      hanya kata umum (tabungan, rekening, bank, ...), jadi "BCA Tabungan"
      memakai logo BCA, sedangkan "Dana Darurat" tidak.
   Hasilnya nama berkas tanpa ekstensi (mis. "ovo"), atau null bila tak ada. */

/* kunci pencarian → nama berkas di assets/logos/wallet */
const LOGOS = {
  allo: 'allo', allobank: 'allo',
  bca: 'bca', bcamobile: 'bca', mbca: 'bca',
  blu: 'blu', blubybcadigital: 'blu', bcadigital: 'blu',
  bni: 'bni', wondr: 'bni', wondrbybni: 'bni',
  bri: 'bri', brimo: 'bri',
  bsi: 'bsi', byond: 'bsi', byondbybsi: 'bsi',
  btn: 'btn', bale: 'btn', balebybtn: 'btn',
  btpn: 'btpn', btpnsyariah: 'btpn',
  cimb: 'cimb', cimbniaga: 'cimb', octo: 'cimb',
  dana: 'dana',
  danamon: 'danamon', dbankpro: 'danamon',
  doku: 'doku',
  gopay: 'gopay',
  isaku: 'isaku',
  jago: 'jago',
  jenius: 'jenius',
  linkaja: 'linkaja',
  mandiri: 'mandiri', livin: 'mandiri', livinbymandiri: 'mandiri',
  maybank: 'maybank', maybankid: 'maybank',
  mega: 'mega', megasmile: 'mega', smile: 'mega',
  neo: 'neo', neocommerce: 'neo', bankneo: 'neo',
  ocbc: 'ocbc', ocbcnisp: 'ocbc',
  ovo: 'ovo',
  panin: 'panin', paninbank: 'panin',
  permata: 'permata', permatabank: 'permata', permatame: 'permata',
  sakuku: 'sakuku',
  seabank: 'seabank',
  shopeepay: 'shopeepay', spay: 'shopeepay',
  superbank: 'superbank',
}

/* Kata yang boleh menyertai nama bank/e-wallet tanpa mengubah artinya. */
const GENERIC = new Set([
  'bank', 'tabungan', 'rekening', 'giro', 'utama', 'pribadi', 'gaji', 'payroll',
  'mobile', 'digital', 'app', 'kartu', 'card', 'debit', 'kredit', 'wallet', 'dompet', 'syariah',
])

const squash = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export function walletLogoKey(name) {
  const whole = squash(name)
  if (!whole) return null
  if (LOGOS[whole]) return LOGOS[whole]

  const words = String(name).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const rest = words.filter((w) => !GENERIC.has(w))
  /* Tanpa kata umum ("Bank BCA", "BCA Tabungan") sisanya satu kata kunci. */
  if (rest.length >= 1 && rest.length < words.length) {
    const hit = LOGOS[rest.join('')] ?? (rest.length === 1 ? LOGOS[rest[0]] : undefined)
    if (hit) return hit
  }
  /* "Bank Neo", "CIMB Niaga Mobile": gabungan dua kata pertama. */
  const pair = LOGOS[squash(rest.slice(0, 2).join(''))]
  if (pair && rest.length <= 2) return pair
  return null
}

/* Berkas yang berbentuk lanskap/transparan: ditampilkan utuh dengan ruang
   di sekelilingnya, bukan dipotong memenuhi ubin. */
export const LOGO_CONTAIN = new Set(['btpn'])
