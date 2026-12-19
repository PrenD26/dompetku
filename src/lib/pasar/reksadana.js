/* NAV reksa dana dari reksadana.risanb.com.

   Sumbernya berkas statis publik tanpa kunci dan dengan CORS terbuka: satu daftar
   (`/api/funds.json`) berisi SEMUA reksa dana rupiah beserta NAV terakhir dan tanggalnya,
   digabung dari Bibit, Bareksa, Kontan, dan Makmur. Cukup satu permintaan untuk
   seluruh portofolio, jadi tidak perlu satu permintaan per produk. Reksa dana dolar
   dilewati karena aplikasi belum menyimpan mata uang aset.

   Berkasnya besar (sekitar 2 MB mentah, ±600 kB setelah dipadatkan), karena itu
   hasil bersihnya disimpan di localStorage dan dipakai ulang selama 6 jam. NAV
   memang hanya berubah sekali sehari setelah sore, jadi tidak ada gunanya
   meminta lebih sering. Kalau jaringan gagal, salinan lama tetap dipakai.

   Nama reksa dana diketik pengguna, jadi pencocokan dilakukan pada nama resmi dan
   `other_names` (nama lama/alias) tanpa membedakan huruf besar-kecil, spasi, dan
   tanda baca. Hanya nama yang SAMA PERSIS yang dianggap cocok: salah pilih produk
   berarti salah harga, dan menebak "kelas A" atau "kelas B" tidak aman karena
   NAV-nya berbeda. Nama yang tidak ada di daftar tetap boleh disimpan dan diisi
   harganya sendiri. */
import { pasarFetch } from './http.js'

const SOURCE = '/api/reksadana/funds'
const CACHE_KEY = 'avara:reksadana:v1'
const TTL = 6 * 60 * 60 * 1000

/* Kunci pencocokan: huruf kecil, tanpa aksen, sisanya satu spasi. */
const memo = new Map()
export const fundKey = (name) => {
  const raw = String(name ?? '')
  const hit = memo.get(raw)
  if (hit !== undefined) return hit
  const key = raw.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()
  if (memo.size < 20000) memo.set(raw, key)
  return key
}

/* Ambil yang perlu saja dari daftar besar: nama, NAV, tanggal, dan alias.
   Hanya reksa dana rupiah yang dipakai: aplikasi belum menyimpan mata uang aset,
   jadi NAV dolar (mis. "STAR Fixed Income Dollar") tidak boleh ditulis sebagai
   rupiah. Entri tanpa NAV atau tanpa nama juga dilewati. Reksa dana yang sudah
   tidak aktif tetap disimpan supaya aset lama masih bisa diperbarui ke NAV
   terakhirnya selama NAV itu masih baru. */
export function parseFunds(json) {
  if (!Array.isArray(json)) return []
  const rows = []
  for (const f of json) {
    if (String(f?.currency ?? '').toUpperCase() !== 'IDR') continue
    const name = String(f?.name ?? '').trim()
    const nav = typeof f?.nav === 'string' ? Number(f.nav.replace(',', '.')) : Number(f?.nav)
    if (!name || !(nav > 0)) continue
    rows.push({
      id: String(f.id ?? ''),
      name,
      nav,
      day: String(f.nav_date ?? ''),
      active: !!f.active,
      other: Array.isArray(f.other_names)
        ? f.other_names.map((n) => String(n ?? '').trim()).filter(Boolean)
        : [],
    })
  }
  return rows
}

let cached = null

/* Salinan di perangkat. Dibaca sekali ke memori supaya berkas 600 kB tidak
   diurai ulang di setiap render. */
export function cachedFunds() {
  if (cached) return cached
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY))
    if (!saved || typeof saved.at !== 'number' || !Array.isArray(saved.rows) || !saved.rows.length) return null
    cached = saved
    return saved
  } catch {
    return null
  }
}

let pending = null

export function fetchFunds() {
  if (pending) return pending
  pending = (async () => {
    const res = await pasarFetch(SOURCE)
    if (!res.ok) throw new Error(`reksadana ${res.status}`)
    const rows = parseFunds(await res.json())
    if (!rows.length) throw new Error('reksadana kosong')
    const saved = { at: Date.now(), rows }
    cached = saved
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(saved)) } catch { /* penyimpanan penuh */ }
    return rows
  })().finally(() => { pending = null })
  return pending
}

/* Daftar terbaru: salinan yang masih segar, atau unduhan baru. Saat jaringan
   gagal, salinan lama (walau basi) tetap dipakai; tanpa salinan, hasilnya kosong
   dan harga reksa dana dibiarkan seperti sebelumnya. */
export async function loadFunds() {
  const saved = cachedFunds()
  if (saved && Date.now() - saved.at < TTL) return saved.rows
  const fresh = await fetchFunds().catch(() => null)
  return fresh ?? saved?.rows ?? []
}

/* Nama yang dipakai sebuah reksa dana, termasuk alias. */
const namesOf = (f) => [f.name, ...(f.other ?? [])]

/* Pilih satu di antara nama yang sama. Duplikat hampir selalu pasangan
   aktif/tidak aktif dari produk yang sama; kalau dua-duanya aktif dan tanggal
   NAV-nya sama, produknya benar-benar berbeda dan tidak ada dasar untuk memilih
   — kembalikan null supaya harganya tidak ditebak. */
function pickOne(hits) {
  const uniq = [...new Map(hits.map((f) => [f.id, f])).values()]
  if (uniq.length === 1) return uniq[0]
  const active = uniq.filter((f) => f.active)
  const pool = [...(active.length ? active : uniq)].sort((a, b) => b.day.localeCompare(a.day))
  if (pool.length > 1 && pool[0].day === pool[1].day) return null
  return pool[0]
}

/* Reksa dana yang namanya sama persis dengan `name`, atau null. */
export function matchFund(rows, name) {
  const key = fundKey(name)
  if (!key) return null
  const hits = []
  for (const f of rows ?? []) {
    if (namesOf(f).some((n) => fundKey(n) === key)) hits.push(f)
  }
  return hits.length ? pickOne(hits) : null
}

/* Pencarian untuk pemilih nama. Yang cocok persis di atas, lalu yang diawali
   ketikan, lalu yang memuat seluruh kata. Produk aktif didahulukan, tetapi nama
   yang persis sama tetap menang atas tebakan yang lebih longgar. */
export function searchFunds(rows, query, limit = 12) {
  const q = fundKey(query)
  if (q.length < 2) return []
  const words = q.split(' ')
  const out = []
  for (const f of rows ?? []) {
    let best = Infinity
    for (const raw of namesOf(f)) {
      const key = fundKey(raw)
      if (!key) continue
      let score
      if (key === q) score = 0
      else if (key.startsWith(q + ' ')) score = 1
      else if (key.startsWith(q)) score = 1.5
      else if (key.includes(' ' + q + ' ') || key.endsWith(' ' + q)) score = 2
      else if (words.every((w) => key.includes(w))) score = 3
      else continue
      /* Panjang nama jadi pemecah seri: "Mandiri Investa" sebelum
         "Mandiri Investa Dana Utama Kelas A". */
      score = score * 1000 + Math.min(key.length, 999) + (f.active ? 0 : 4000)
      if (score < best) best = score
    }
    if (best < Infinity) out.push({ score: best, fund: f })
  }
  out.sort((a, b) => a.score - b.score)
  return out.slice(0, limit).map((x) => x.fund)
}

export const fundDayLabel = (day) => {
  if (!day) return ''
  try {
    return new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return day
  }
}

/* NAV yang lebih tua dari ini dianggap tidak diterbitkan lagi (produk tutup atau
   sumber berhenti memperbarui). Harga delapan tahun lalu bisa membuat portofolio
   tampak rugi besar, jadi NAV seperti itu tidak dipakai untuk menimpa harga. */
export const MAX_NAV_AGE_DAYS = 45
const DAY = /^\d{4}-\d{2}-\d{2}$/
export const freshNav = (day, today = new Date().toLocaleDateString('en-CA')) => {
  if (!DAY.test(String(day ?? ''))) return false
  const age = Math.floor((new Date(today + 'T00:00:00') - new Date(day + 'T00:00:00')) / 86400000)
  return age <= MAX_NAV_AGE_DAYS
}
