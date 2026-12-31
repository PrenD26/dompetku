/* Kartu wallet bergaya kartu debit: logika murni (docs/kartu-wallet.md, fase 1).

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-wallet-kartu.mjs`.

   - `kartuGaya`  : bank | ewallet | tunai, dari `kind` wallet (paylater berkartu seperti e-wallet).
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
  if (kind === 'paylater') return 'ewallet'
  return kind === 'tunai' || kind === 'ewallet' ? kind : 'bank'
}

/* Desain visual kartu (bentuk dan tata letak), terpisah dari warna. Dipilih per wallet lewat
   opsi "Desain kartu"; kosong = otomatis menurut jenis (bank klasik, e-wallet minimalis,
   tunai dompet). Kunci disimpan di kolom `desain` (lihat migrasi desain_kartu). */
export const KARTU_DESAIN = [
  { key: 'klasik', label: 'Klasik', desc: 'Kartu debit: chip, nomor, saldo di bawah' },
  { key: 'minimalis', label: 'Minimalis', desc: 'Bersih tanpa chip, saldo besar' },
  { key: 'geometris', label: 'Geometris', desc: 'Bentuk tebal, saldo di kanan' },
  { key: 'mewah', label: 'Mewah', desc: 'Garis tepi tipis, isi di tengah' },
  { key: 'dompet', label: 'Dompet', desc: 'Anyaman garis seperti dompet' },
  { key: 'gelombang', label: 'Gelombang', desc: 'Gelombang dua nada di atas, chip di pita gelap' },
  { key: 'pita', label: 'Pita', desc: 'Pita diagonal, saldo di bawah' },
  { key: 'kaca', label: 'Kaca', desc: 'Panel kaca, saldo di dalam panel' },
  { key: 'pesawat', label: 'Pesawat', desc: 'Latar gelap, garis terbang dan pesawat kecil' },
  { key: 'timbul', label: 'Timbul', desc: 'Nomor menonjol seperti kartu kredit cetak' },
  { key: 'platinum', label: 'Platinum', desc: 'Logam bergores halus dengan kilap diagonal' },
  { key: 'obsidian', label: 'Obsidian', desc: 'Gelap pekat, garis emas tipis, nama emas' },
  { key: 'holo', label: 'Holografik', desc: 'Stiker hologram pelangi di pojok kartu' },
  { key: 'aurora', label: 'Aurora', desc: 'Warna lembut berbaur di atas latar gelap' },
  { key: 'guilloche', label: 'Guilloche', desc: 'Lingkaran halus seperti pengaman uang kertas' },
  { key: 'titik', label: 'Titik', desc: 'Pola titik yang memudar ke sudut' },
  { key: 'blok', label: 'Blok warna', desc: 'Lingkaran dan kotak miring yang tegas' },
]

const DESAIN = new Map(KARTU_DESAIN.map((d) => [d.key, d]))

/* Kunci lama yang sudah tersimpan di kolom `desain` dan kini bernama lain (wallet lama tetap tampil).
   Desain `monogram` dihapus tanpa pengganti: kunci itu tak dikenal lagi, jadi wallet yang memakainya
   kembali ke desain otomatis menurut jenisnya (tidak perlu migrasi). */
const ALIAS_DESAIN = { blu: 'gelombang' }

/** Kunci desain yang sah dari isian kolom `desain` (kunci lama diganti kunci barunya), atau null bila tak dikenal. */
export function desainKunci(key) {
  const k = ALIAS_DESAIN[key] ?? key
  return DESAIN.has(k) ? k : null
}

/** Desain yang dipakai kartu: pilihan pengguna bila dikenal, atau otomatis menurut jenis. */
export function kartuDesain(account) {
  const pilihan = desainKunci(account?.desain)
  if (pilihan) return pilihan
  const gaya = kartuGaya(account)
  return gaya === 'tunai' ? 'dompet' : gaya === 'ewallet' ? 'minimalis' : 'klasik'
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

/* ---- Fase 5: 4 digit terakhir dari kepala dokumen e-statement ----
   Dijalankan di perangkat pada baris kepala MENTAH, sebelum `maskDigits` menyamarkannya untuk AI. Hanya 4 digit
   yang keluar dari fungsi ini; nomor penuh tidak pernah disimpan atau dikirim. Konservatif: angka harus
   mengikuti label (no. rekening, no. kartu, atau no. HP untuk e-wallet) di baris yang sama, dan bila kepala
   memuat dua angka berbeda hasilnya kosong (lebih baik tidak mengisi daripada salah). */
const LABEL_BANK = /(no\.?\s*rek(?:ening)?|no\.?\s*kartu|no\.?\s*akun|nomor\s+(?:rekening|kartu|akun)|rekening|account\s*(?:no\.?|number)|card\s*(?:no\.?|number))/i
const LABEL_HP = /(no\.?\s*(?:hp|handphone|ponsel|telepon|telp)|nomor\s+(?:hp|handphone|ponsel|telepon)|phone|mobile)/i
const RUN = /^[^\d\u2022*]{0,24}(\d[\d .-]{6,}\d)/
const MASKED = /^[^\d\u2022*]{0,24}[\u2022*xX\s-]{3,}(\d{4})(?!\d)/

/** 4 digit terakhir dari baris kepala dokumen mentah, atau ''. `kind` = jenis wallet yang dikenali (bank/ewallet). */
export function akhirDariKepala(lines = [], kind = 'bank') {
  const labels = kind === 'ewallet' ? [LABEL_BANK, LABEL_HP] : kind === 'bank' ? [LABEL_BANK] : []
  const found = new Set()
  for (const raw of lines || []) {
    const line = String(raw ?? '')
    for (const re of labels) {
      const m = re.exec(line)
      if (!m) continue
      const rest = line.slice(m.index + m[0].length)
      const run = RUN.exec(rest)
      const digits = run ? run[1].replace(/\D/g, '') : ''
      if (digits.length >= 8 && digits.length <= 19 && !/^(\d)\1+$/.test(digits)) { found.add(digits.slice(-4)); continue }
      const mask = MASKED.exec(rest)
      if (mask) found.add(mask[1])
    }
  }
  return found.size === 1 ? [...found][0] : ''
}

/** Menempelkan `kartu_akhir`, `warna`, `desain`, serta tagihan/limit paylater dari baris `accounts` ke daftar wallet. */
export function mergeKartu(accounts = [], rows = []) {
  const byId = new Map((rows || []).map((r) => [r.id, r]))
  return (accounts || []).map((a) => {
    const r = byId.get(a.id)
    return {
      ...a,
      kartu_akhir: r?.kartu_akhir ?? a.kartu_akhir ?? null,
      warna: r?.warna ?? a.warna ?? null,
      desain: r?.desain ?? a.desain ?? null,
      tagihan_cetak: r?.tagihan_cetak ?? a.tagihan_cetak ?? null,
      tagihan_tempo: r?.tagihan_tempo ?? a.tagihan_tempo ?? null,
      limit_kredit: r?.limit_kredit ?? a.limit_kredit ?? null,
    }
  })
}

/* ---- Fase 4: tombol "Tampilkan semua" dan pemilihan kartu dari grid ---- */

/** Tumpukan menampilkan 3 kartu; tombol "Tampilkan semua" baru muncul bila kartunya lebih dari ini. */
export const SEMUA_MIN = 3

/** Tombol "Tampilkan semua" hanya muncul bila jumlah kartu (entri, bukan kantong) lebih dari `SEMUA_MIN`. */
export const tampilSemua = (jumlah) => Number(jumlah) > SEMUA_MIN

/** Urutan yang diputar sehingga `id` jadi pertama dan urutan siklik tetap (sama dengan menggeser berkali-kali).
    `id` tak dikenal = salinan urutan tanpa perubahan. Array asli tidak diubah. */
export function putarKe(order = [], id) {
  const list = Array.isArray(order) ? order : []
  const i = list.indexOf(id)
  return i <= 0 ? [...list] : [...list.slice(i), ...list.slice(0, i)]
}

