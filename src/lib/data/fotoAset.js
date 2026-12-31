import { supabase } from './supabase'

/* Foto aset fisik disimpan di bucket Storage `aset-fisik` (folder per pengguna).
   Kolom `investments.asset_photo` menyimpan PATH, bukan URL penuh. Mengganti foto
   membuat nama berkas baru supaya URL publik di cache langsung ikut berganti. */
export const BUCKET_FOTO = 'aset-fisik'

export const fotoAsetUrl = (path) =>
  (path ? supabase.storage.from(BUCKET_FOTO).getPublicUrl(path).data.publicUrl : '')

/* Perkecil ke JPEG (sisi terpanjang maks 1280 px) sebelum diunggah. Browser saja. */
export async function kompresFoto(file, maxSide = 1280) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bmp.width * k))
  c.height = Math.max(1, Math.round(bmp.height * k))
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return new Promise((res, rej) => {
    c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal memproses gambar'))), 'image/jpeg', 0.82)
  })
}

export async function unggahFotoAset(userId, blob) {
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(BUCKET_FOTO)
    .upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
  if (error) throw error
  return path
}

export async function hapusFotoAset(path) {
  if (!path) return
  try { await supabase.storage.from(BUCKET_FOTO).remove([path]) } catch { /* berkas yatim tidak menghalangi */ }
}
