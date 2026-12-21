/* Grup kategori (tanpa React, bisa diuji di Node). Lihat migrasi `20261227100000_kategori_grup.sql`.

   Bentuk data: groups = [{ id, kind, name, position }], map = [{ category_id, group_id }].
   Kategori tanpa baris di `map` = "Tanpa grup". Grup hanya pengelompokan tampilan dan rekap: transaksi,
   anggaran, aturan, dan impor tetap menunjuk satu kategori. */

export const NO_GRUP = '__nogrup'
export const GRUP_MAKS = 12
export const NAMA_MAKS = 30

/* Grup awal untuk pengeluaran. Kategori bawaan diisi otomatis sekali (lihat `rencanaBenih`). */
export const GRUP_BAWAAN = ['Kebutuhan', 'Keinginan', 'Tabungan & investasi']

/* Kata kunci nama kategori → grup awal. Urutan penting: tabungan dulu, lalu kebutuhan, lalu keinginan.
   Kata satu kata cocok dengan awalan kata di nama ("makan" cocok dengan "Makanan"); kata di bawah 4 huruf
   harus persis sama. Kategori yang tidak cocok dibiarkan Tanpa grup (bisa dipindah sendiri). */
const ATURAN_AWAL = [
  ['Tabungan & investasi', ['tabung', 'investasi', 'saham', 'emas', 'reksa', 'deposito', 'dana darurat', 'pensiun', 'kripto', 'crypto', 'obligasi', 'sukuk']],
  ['Kebutuhan', ['belanja bulanan', 'makan', 'sembako', 'groceries', 'dapur', 'transport', 'bensin', 'bbm', 'parkir', 'tol', 'ojek', 'angkot', 'kendaraan', 'servis', 'tagihan', 'listrik', 'pdam', 'internet', 'wifi', 'pulsa', 'paket data', 'telepon', 'sewa', 'kontrak', 'kost', 'rumah', 'cicilan', 'kredit', 'pinjaman', 'utang', 'hutang', 'asuransi', 'pajak', 'kesehatan', 'obat', 'dokter', 'pendidikan', 'sekolah', 'kuliah', 'spp', 'anak', 'zakat']],
  ['Keinginan', ['hiburan', 'hobi', 'liburan', 'wisata', 'nongkrong', 'kopi', 'jajan', 'camilan', 'game', 'gim', 'langganan', 'streaming', 'film', 'bioskop', 'musik', 'konser', 'belanja', 'fashion', 'pakaian', 'baju', 'kosmetik', 'skincare', 'salon', 'gadget', 'elektronik', 'olahraga', 'gym', 'pesta', 'kado', 'hadiah']],
]

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
const kena = (n, toks, w) => (w.includes(' ') ? n.includes(w) : toks.some((t) => t === w || (w.length >= 4 && t.startsWith(w))))

/** Nama grup awal untuk sebuah kategori pengeluaran, atau null bila tidak ada yang cocok. */
export function grupBawaanUntuk(name, kind = 'pengeluaran') {
  if (kind !== 'pengeluaran') return null
  const n = norm(name)
  if (!n) return null
  const toks = n.split(' ')
  for (const [grup, words] of ATURAN_AWAL) if (words.some((w) => kena(n, toks, w))) return grup
  return null
}

/** Rencana pengisian pertama: tiga grup awal + penempatan kategori BAWAAN (bukan buatan sendiri, arsip, sistem). */
export function rencanaBenih(categories = []) {
  const assign = []
  for (const c of categories ?? []) {
    if (!c || c.user_id || c.sistem || c.archived_at) continue
    const g = grupBawaanUntuk(c.name, c.kind)
    if (g) assign.push({ categoryId: c.id, groupName: g })
  }
  return { groups: GRUP_BAWAAN.map((name, position) => ({ kind: 'pengeluaran', name, position })), assign }
}

/** map → Map(String(category_id) → String(group_id)). */
export const petaGrup = (map = []) => new Map((map ?? []).map((m) => [String(m.category_id), String(m.group_id)]))

const urut = (a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.name).localeCompare(String(b.name), 'id')

/** Kategori (sudah disaring dan diurutkan pemanggil) → [{ group, items }] per grup sejenis; "Tanpa grup"
 *  (group: null) paling akhir dan hanya bila ada isinya. Grup kosong tetap muncul. */
export function kelompokkan({ categories = [], groups = [], map = [], kind }) {
  const gs = (groups ?? []).filter((g) => g.kind === kind).sort(urut)
  const peta = petaGrup(map)
  const by = new Map(gs.map((g) => [String(g.id), []]))
  const none = []
  for (const c of categories ?? []) (by.get(peta.get(String(c.id))) ?? none).push(c)
  return [...gs.map((g) => ({ group: g, items: by.get(String(g.id)) })), ...(none.length ? [{ group: null, items: none }] : [])]
}

/** Total per kategori untuk satu bulan (YYYY-MM): Map(String(category_id) → jumlah). Transfer tidak dihitung. */
export function totalBulan(txs = [], bulan = '') {
  const m = new Map()
  for (const t of txs ?? []) {
    if (!t || t.kind === 'transfer' || t.category_id == null || !String(t.occurred_on ?? '').startsWith(bulan)) continue
    const k = String(t.category_id)
    m.set(k, (m.get(k) ?? 0) + Number(t.amount || 0))
  }
  return m
}

/** Untuk Statistik > Per grup: ganti kategori transaksi dengan kunci grupnya ("g:<id>" atau NO_GRUP).
 *  Transfer dan baris non-transaksi tidak diubah. */
export function petakanKeGrup(txs = [], map = []) {
  const peta = petaGrup(map)
  return (txs ?? []).map((t) => {
    if (!t || t.kind === 'transfer') return t
    const g = t.category_id == null ? null : peta.get(String(t.category_id))
    return { ...t, category_id: g ? `g:${g}` : NO_GRUP }
  })
}

/** Nama untuk kunci hasil `petakanKeGrup`. */
export const namaGrup = (groups = []) => ({ ...Object.fromEntries((groups ?? []).map((g) => [`g:${g.id}`, g.name])), [NO_GRUP]: 'Tanpa grup' })

/** Pesan galat atau null. `ignoreId` = grup yang sedang diubah namanya. */
export function validasiGrup(name, kind, groups = [], { ignoreId = null } = {}) {
  const n = String(name ?? '').replace(/\s+/g, ' ').trim()
  if (!n) return 'Isi nama grup'
  if (n.length > NAMA_MAKS) return `Maksimal ${NAMA_MAKS} huruf`
  const sejenis = (groups ?? []).filter((g) => g.kind === kind)
  if (sejenis.some((g) => g.id !== ignoreId && g.name.trim().toLowerCase() === n.toLowerCase())) return 'Sudah ada grup dengan nama ini'
  if (ignoreId == null && sejenis.length >= GRUP_MAKS) return `Maksimal ${GRUP_MAKS} grup`
  return null
}
