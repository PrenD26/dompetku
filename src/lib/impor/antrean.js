/* Antrean impor: beberapa berkas e-statement dipilih sekaligus, lalu diproses SATU PER SATU lewat layar
   periksa dan simpan yang sama. Tiap berkas punya saldo, wallet, dan duplikatnya sendiri, jadi tidak
   digabung menjadi satu daftar. Berkas berikutnya baru dibaca setelah berkas sebelumnya tersimpan dan
   data aplikasi dimuat ulang, supaya duplikat dan wallet baru dari berkas sebelumnya ikut dikenali.

   Berkas berisi fungsi murni (tanpa React) supaya mudah diuji. `log` mencatat hasil tiap berkas:
   { name, status: 'ok' | 'lewati' | 'gagal', count?, wallet?, result?, reason? }. */

export const emptyBatch = () => ({ files: [], i: 0, log: [] })

/** Antrean baru dari daftar berkas (berkas kosong/null dibuang). */
export const startBatch = (files) => ({ files: (files || []).filter(Boolean), i: 0, log: [] })

const kelompokGambar = (shots) => ({
  name: `${shots.length} screenshot`, size: shots.reduce((n, f) => n + (f.size || 0), 0), gambar: shots,
})

/** Berkas pilihan → isi antrean: semua screenshot jadi SATU berkas, dokumen masing-masing satu. */
export const susunBerkas = (files, isGambar) => {
  const list = (files || []).filter(Boolean)
  const shots = list.filter(isGambar)
  const docs = list.filter((f) => !isGambar(f))
  return shots.length ? [kelompokGambar(shots), ...docs] : docs
}

/** Tambah berkas saat layar periksa terbuka. Screenshot digabung ke daftar screenshot yang sedang diperiksa
    (`ulang` = berkas itu harus dibaca lagi); selain itu masuk antrean di belakang. */
export const tambahBerkas = (b, files, isGambar) => {
  const cur = current(b)
  let masuk = susunBerkas(files, isGambar)
  if (!cur || !masuk.length) return { batch: b, ulang: false }
  const list = [...b.files]
  const ulang = !!(cur.gambar && masuk[0].gambar)
  if (ulang) {
    list[b.i] = kelompokGambar([...cur.gambar, ...masuk[0].gambar])
    masuk = masuk.slice(1)
  }
  return { batch: { ...b, files: [...list, ...masuk] }, ulang }
}

/** Lebih dari satu berkas: tampilan antrean (penomoran, Lewati, ringkasan) baru muncul. */
export const isMulti = (b) => (b?.files?.length || 0) > 1

/** Berkas yang masih menunggu setelah yang sedang jalan. */
export const remaining = (b) => Math.max(0, (b?.files?.length || 0) - 1 - (b?.i || 0))

export const current = (b) => b?.files?.[b.i] ?? null
export const upcoming = (b) => b?.files?.[b.i + 1] ?? null

/** Catat hasil berkas yang sedang jalan. Satu berkas hanya tercatat sekali (mis. Lewati lalu simpan). */
export const record = (b, entry) => {
  const at = b.log.findIndex((l) => l.index === b.i)
  const e = { ...entry, index: b.i }
  const log = at < 0 ? [...b.log, e] : b.log.map((l, j) => (j === at ? e : l))
  return { ...b, log }
}

/** Pindah ke berkas berikutnya; tidak melewati ujung antrean. */
export const advance = (b) => (remaining(b) > 0 ? { ...b, i: b.i + 1 } : b)

export const lastOk = (log) => [...(log || [])].reverse().find((l) => l.status === 'ok') ?? null

/** Ringkasan seluruh antrean untuk layar selesai. */
export function summary(log) {
  const s = { berkas: 0, transaksi: 0, lewati: 0, gagal: 0 }
  for (const l of log || []) {
    if (l.status === 'ok') { s.berkas += 1; s.transaksi += Number(l.count) || 0 }
    else if (l.status === 'lewati') s.lewati += 1
    else if (l.status === 'gagal') s.gagal += 1
  }
  return s
}
