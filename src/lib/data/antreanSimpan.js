/* Penyimpan antrean offline yang tidak gagal diam-diam.

   Dulu antrean hanya ditulis ke localStorage dan galat "penyimpanan penuh" ditelan, sehingga aplikasi tetap
   bilang "tersimpan, akan dikirim" padahal catatannya tidak pernah tersimpan. Sekarang:
   - Setiap tulis juga disalin ke cadangan (IndexedDB, ruangnya jauh lebih besar).
   - Bila localStorage menolak, antrean dipegang di memori dan cadangan menjadi penyimpan utama; pengguna diberi tahu.
   - Bila cadangan juga gagal, `tulis` mengembalikan false supaya pemanggil menampilkan galat, bukan "tersimpan".
   - Bila isi localStorage hilang atau rusak, antrean dipulihkan dari cadangan (sekali per pengguna per sesi).
   Murni (penyimpanan disuntikkan) supaya bisa diuji di Node: `npm run test:simpan`. */

export function buatPenyimpan({ ls, cadangan, kunci, onChange = () => {}, onPenuh = () => {} }) {
  const mem = new Map()
  let diberitahu = false

  /* { list, hilang, rusak }: `hilang` = kunci tidak ada, `rusak` = ada tetapi tidak terbaca. */
  const bacaLs = (uid) => {
    let raw
    try { raw = ls.getItem(kunci(uid)) } catch { return { list: [], rusak: true } }
    if (raw == null) return { list: [], hilang: true }
    try {
      const v = JSON.parse(raw)
      return Array.isArray(v) ? { list: v } : { list: [], rusak: true }
    } catch { return { list: [], rusak: true } }
  }

  const baca = (uid) => (mem.has(uid) ? mem.get(uid) : bacaLs(uid).list)

  /* Efek ke localStorage dan memori terjadi sinkron; hanya penantian cadangan yang async.
     Hasil true = tersimpan di salah satu tempat yang bertahan setelah aplikasi ditutup. */
  const tulis = async (uid, list) => {
    let ok = true
    try { ls.setItem(kunci(uid), JSON.stringify(list)) } catch { ok = false }
    if (ok) mem.delete(uid)
    else mem.set(uid, list)
    onChange()
    let salinan = false
    try { salinan = (await cadangan.simpan(uid, list)) !== false } catch { salinan = false }
    if (!ok && salinan && !diberitahu) { diberitahu = true; onPenuh() }
    return ok || salinan
  }

  const hapus = (uid) => {
    try { ls.removeItem(kunci(uid)) } catch { /* abaikan */ }
    mem.delete(uid)
    onChange()
    /* Cadangan dikosongkan (bukan dihapus) supaya pemulihan tidak menghidupkan antrean yang sengaja dibuang. */
    return Promise.resolve(cadangan.simpan(uid, [])).catch(() => false)
  }

  /* Pulihkan dari cadangan HANYA bila localStorage kehilangan atau merusak antrean. Dicek ulang setelah menunggu,
     karena pengguna bisa saja sudah mencatat sesuatu selagi cadangan dibaca. */
  const pulihkan = async (uid) => {
    if (mem.has(uid)) return 0
    const awal = bacaLs(uid)
    if (!awal.hilang && !awal.rusak) return 0
    let salinan
    try { salinan = await cadangan.baca(uid) } catch { return 0 }
    if (!Array.isArray(salinan) || !salinan.length) return 0
    const kini = bacaLs(uid)
    if (!kini.hilang && !kini.rusak) return 0
    await tulis(uid, salinan)
    return salinan.length
  }

  return { baca, tulis, hapus, pulihkan }
}
