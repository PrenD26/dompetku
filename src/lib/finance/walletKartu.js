/* Kartu wallet bergaya kartu debit: logika murni (docs/kartu-wallet.md, fase 1).

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-wallet-kartu.mjs`.

   - `kartuGaya`  : bank | ewallet | tunai, dari `kind` wallet.
   - `kartuWarna` : pilihan pengguna (`warna`) > tabel merek > palet dari nama (stabil). Tunai selalu hijau
                    kecuali dipilih lain. Wallet kantong memakai nama induknya (bagian sebelum " · ").
   - `kartuTeks`  : warna teks di atas warna kartu (putih, atau gelap bila kartunya terang).
   - `cleanAkhir` : 4 digit terakhir dari isian apa pun; kurang dari 4 digit = '' (ditolak). Hanya 4 digit yang
                    pernah disimpan, jangan menyimpan nomor penuh. */

/* Semua warna sudah cukup gelap untuk teks putih (kontras >= 4,5:1; dijaga tes). */
export const PALET = [
  { key: 'biru', label: 'Biru', hex: '#1D4ED8' },
  { key: 'langit', label: 'Langit', hex: '#0B66C3' },
  { key: 'navy', label: 'Biru tua', hex: '#1E3A8A' },
  { key: 'tosca', label: 'Tosca', hex: '#0F766E' },
  { key: 'hijau', label: 'Hijau', hex: '#167A4F' },
  { key: 'ungu', label: 'Ungu', hex: '#6B4BC8' },
  { key: 'magenta', label: 'Magenta', hex: '#B0287A' },
  { key: 'merah', label: 'Merah', hex: '#C0392B' },
  { key: 'oranye', label: 'Oranye', hex: '#B45309' },
  { key: 'abu', label: 'Abu', hex: '#475569' },
]

/* Merek populer: kata pertama yang cocok di nama wallet menang, jadi urutan penting ("blu by BCA" harus
   kena blu, bukan BCA). Merek di luar tabel memakai palet dari nama. */
export const MERK = [
  ['blu', 'langit'], ['bca', 'biru'], ['mandiri', 'navy'], ['bri', 'biru'], ['bni', 'oranye'],
  ['bsi', 'tosca'], ['cimb', 'merah'], ['permata', 'hijau'], ['jago', 'oranye'], ['seabank', 'oranye'],
  ['jenius', 'langit'], ['gopay', 'langit'], ['ovo', 'ungu'], ['dana', 'biru'], ['shopeepay', 'oranye'],
  ['linkaja', 'merah'],
]

const SEP = ' \u00B7 '
const key = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const words = (s) => String(s ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const byKey = new Map(PALET.map((p) => [p.key, p]))

/** Gaya kartu menurut jenis wallet. Jenis tak dikenal dianggap bank. */
export function kartuGaya(account) {
  const kind = account?.kind
  return kind === 'tunai' || kind === 'ewallet' ? kind : 'bank'
}

/** Hash string yang stabil (djb2): nama yang sama selalu dapat warna yang sama di semua perangkat. */
function hash(s) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h
}

/** Kunci palet untuk satu wallet. */
export function kartuWarnaKey(account) {
  if (byKey.has(account?.warna)) return account.warna
  if (kartuGaya(account) === 'tunai') return 'hijau'
  const bank = String(account?.name ?? '').split(SEP)[0]
  const w = words(bank)
  for (const [brand, color] of MERK) if (w.includes(brand)) return color
  const k = key(bank)
  return PALET[hash(k) % PALET.length].key
}

/** Warna kartu ({ key, label, hex }). */
export const kartuWarna = (account) => byKey.get(kartuWarnaKey(account))

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Rasio kontras WCAG antara dua warna #RRGGBB. */
export function kontras(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Warna teks di atas `hex`: putih, atau gelap bila itu yang lebih terbaca. */
export function kartuTeks(hex) {
  return kontras('#FFFFFF', hex) >= kontras('#111827', hex) ? '#FFFFFF' : '#111827'
}

/** Digit dari isian, paling banyak 4 digit TERAKHIR (boleh kurang dari 4: dipakai saat menempel/mengetik). */
export const akhirDigits = (text) => String(text ?? '').replace(/\D/g, '').slice(-4)

/** 4 digit terakhir dari isian apa pun ("1234 5678 9012 3456" menjadi "3456"). Kurang dari 4 digit = ''. */
export function cleanAkhir(text) {
  const d = String(text ?? '').replace(/\D/g, '')
  return d.length >= 4 ? d.slice(-4) : ''
}

/** Nomor tersamarkan untuk kartu bank ("•••• •••• •••• 4821") atau e-wallet ("•••• 4821"). '' bila tak ada. */
export function maskNomor(account) {
  const akhir = cleanAkhir(account?.kartu_akhir)
  const gaya = kartuGaya(account)
  if (!akhir || gaya === 'tunai') return ''
  return gaya === 'bank' ? `\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 ${akhir}` : `\u2022\u2022\u2022\u2022 ${akhir}`
}

/** Menempelkan `kartu_akhir` dan `warna` dari baris `accounts` ke daftar wallet (dari `account_balances`). */
export function mergeKartu(accounts = [], rows = []) {
  const byId = new Map((rows || []).map((r) => [r.id, r]))
  return (accounts || []).map((a) => {
    const r = byId.get(a.id)
    return { ...a, kartu_akhir: r?.kartu_akhir ?? a.kartu_akhir ?? null, warna: r?.warna ?? a.warna ?? null }
  })
}
