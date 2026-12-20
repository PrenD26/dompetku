/* Aturan kategori buatan pengguna (tanpa React, bisa diuji di Node).

   Bentuk baris di database (`category_rules`): { id, kind, keyword, category_id, created_at }.
   Aturan itu diubah menjadi bentuk yang sama dengan aturan yang dipelajari mesin (`rules.js`):
     { kind, key, categoryId, count, custom: true }
   lalu digabung di depan aturan pelajaran. Dengan begitu SEMUA pemakai mesin (form Catat, impor, catat suara,
   balasan notifikasi) ikut memakainya tanpa kode tambahan. `count` dibuat sangat besar supaya aturan buatan
   sendiri selalu menang atas aturan yang dipelajari, sekalipun kunci yang dipelajari lebih panjang.

   Pencocokan memakai token yang sama dengan mesin (`noteTokens`): huruf kecil, angka dan kata umum
   ("transfer", "pembayaran", dst.) dibuang, dan SEMUA kata dari aturan harus ada di catatan, urutan bebas. */
import { merchantKey, noteTokens } from './rules.js'

export const ATURAN_MAKS = 200
export const KATA_MAKS = 40
export const BOBOT_ATURAN = 1000000

/* Huruf kecil, spasi ganda dirapikan. Bentuk inilah yang disimpan. */
export const rapikanKata = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim()

/* Kata yang benar-benar dicocokkan, untuk ditampilkan di form: "go-jek 12" → ["jek"]. */
export const kataCocok = (keyword) => [...new Set(noteTokens(keyword))]

/** Pesan galat (teks) atau null bila aturan boleh disimpan. `ignoreId` = aturan yang sedang diubah. */
export function validasiAturan({ kind, keyword, categoryId } = {}, rules = [], categories = [], { ignoreId = null } = {}) {
  const kata = rapikanKata(keyword)
  if (!kata) return 'Isi kata yang dicari di catatan'
  if (kata.length > KATA_MAKS) return `Maksimal ${KATA_MAKS} huruf`
  const key = merchantKey(kata)
  if (!key) return 'Kata terlalu pendek atau terlalu umum. Pakai nama toko atau kata khas, minimal 3 huruf.'
  const cat = (categories ?? []).find((c) => c.id === categoryId)
  if (!cat || cat.archived_at || cat.sistem || cat.kind !== kind) return 'Pilih kategori tujuan'
  const kembar = (rules ?? []).find((r) => r.id !== ignoreId && r.kind === kind && merchantKey(r.keyword) === key)
  if (kembar) return 'Sudah ada aturan untuk kata ini'
  if (ignoreId == null && (rules ?? []).length >= ATURAN_MAKS) return `Maksimal ${ATURAN_MAKS} aturan`
  return null
}

/** Baris database → aturan mesin. Baris yang kategorinya hilang, diarsipkan, sistem, atau beda jenis dilewati. */
export function aturanKeRules(rows = [], categories = []) {
  const byId = new Map((categories ?? []).map((c) => [c.id, c]))
  const out = []
  for (const r of rows ?? []) {
    const cat = byId.get(r?.category_id)
    if (!cat || cat.archived_at || cat.sistem || cat.kind !== r.kind) continue
    const key = merchantKey(r.keyword)
    if (!key) continue
    out.push({ kind: r.kind, key, categoryId: r.category_id, count: BOBOT_ATURAN, custom: true })
  }
  return out
}

/** Aturan buatan sendiri di depan, aturan yang dipelajari di belakang. */
export const gabungAturan = (learned = [], rows = [], categories = []) => [...aturanKeRules(rows, categories), ...(learned ?? [])]

/** Hanya bagian buatan sendiri dari daftar aturan campuran. */
export const aturanSendiri = (rules = []) => (rules ?? []).filter((r) => r?.custom)
