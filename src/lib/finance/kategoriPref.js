/* Preferensi kategori BAWAAN per pengguna (tanpa React, bisa diuji di Node).

   Kategori bawaan dipakai bersama semua pengguna dan barisnya tidak boleh diubah, jadi dua hal disimpan di
   tabel `category_prefs`:
   - `hidden`: disembunyikan. Di memori ia dijadikan SAMA dengan kategori buatan yang diarsipkan (`archived_at`
     terisi), sehingga semua pemilih, jalur suara, dan anggaran yang sudah menyaring arsip ikut bekerja tanpa
     diubah. Penanda tambahan `arsip_bawaan` memberi tahu layar Kelola bahwa pulihkannya lewat tabel ini.
   - `icon`: ikon pengganti. Bawaan yang ikonnya diganti diberi `icon_kustom` dan `icon_bawaan` (aslinya).
   Kategori buatan sendiri tidak disentuh: arsip dan ikonnya langsung di tabel `categories`. */

export function applyPrefs(categories, prefs) {
  const by = new Map((prefs ?? []).map((p) => [String(p.category_id), p]))
  return (categories ?? []).map((c) => {
    /* Kategori sistem (mis. Penyesuaian saldo) bukan bawaan yang boleh disembunyikan pengguna. */
    if (c.user_id || c.sistem) return c
    const p = by.get(String(c.id))
    if (!p || (!p.hidden && !p.icon)) return c
    const out = { ...c }
    if (p.hidden) {
      out.archived_at = p.updated_at || new Date(0).toISOString()
      out.arsip_bawaan = true
    }
    if (p.icon) {
      out.icon_bawaan = c.icon ?? null
      out.icon = p.icon
      out.icon_kustom = true
    }
    return out
  })
}
