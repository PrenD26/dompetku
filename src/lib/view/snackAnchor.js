/* Posisi snackbar: selalu 12 px di atas apa pun yang ada di dasar layar, supaya
   tidak menutupi tombol yang sedang dipakai.

   Bagian layar yang perlu dihindari menandai dirinya dengan atribut
   `data-snack-anchor`:
   - "panel": baris tombol simpan di panel penuh (Catat, form hutang). Menang atas
     dock, karena panel penuh menutupi dock.
   - "dock":  pembungkus dock HP (termasuk tombol Catat yang melayang di atasnya).
              Diabaikan bila ada panel penuh terbuka tanpa penanda "panel", sebab
              dock itu tersembunyi di belakang panel, dan diabaikan di layar lebar
              (dock `display: none`, ukurannya 0).
   Tanpa penanda sama sekali, `snackLift` mengembalikan null dan Toaster memakai
   jarak bawaan dari CSS (`.snack-host`).

   `snackLift` murni (tanpa DOM) supaya bisa diuji di Node; `readSnackBottom` yang
   membaca DOM. */

export const SNACK_GAP = 12

/** anchors: [{ kind, top, width, height }] dalam piksel layar. Mengembalikan jarak
 *  dari tepi bawah layout viewport (px, bulat) atau null bila tak ada yang dihindari. */
export function snackLift(anchors, viewH, { gap = SNACK_GAP, fullPanel = false } = {}) {
  const seen = (anchors ?? []).filter((a) => a.width > 0 && a.height > 0 && a.top < viewH)
  const panel = seen.filter((a) => a.kind === 'panel')
  const pool = panel.length ? panel : fullPanel ? [] : seen.filter((a) => a.kind === 'dock')
  if (!pool.length) return null
  const top = Math.min(...pool.map((a) => a.top))
  return Math.max(0, Math.round(viewH - top + gap))
}

export function readSnackBottom(doc = document) {
  const viewH = doc.documentElement.clientHeight
  const anchors = Array.from(doc.querySelectorAll('[data-snack-anchor]'), (el) => {
    const r = el.getBoundingClientRect()
    return { kind: el.getAttribute('data-snack-anchor'), top: r.top, width: r.width, height: r.height }
  })
  return snackLift(anchors, viewH, { fullPanel: Boolean(doc.querySelector('[data-panel-full]')) })
}
