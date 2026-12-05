/* Pesan galat inline ikut bergetar.

   Hampir semua formulir menampilkan galatnya di elemen `role="alert"` (atau lewat toast, yang sudah
   bergetar sendiri). Daripada memanggil getar di puluhan tempat `setError`, satu pengamat DOM
   di sini membunyikan getaran `error` setiap kali pesan galat BARU muncul atau teksnya berganti.
   Pesan yang dikosongkan (mis. papan PIN yang mereset galat) tidak bergetar.

   `alertAppeared` murni (hanya membaca catatan mutasi), supaya bisa diuji di Node tanpa DOM. */
import { haptic } from './haptic.js'

const SEL = '[role="alert"]'
const filled = (el) => Boolean(el?.textContent?.trim())

function nodeHasAlert(n) {
  if (!n || n.nodeType !== 1) return false
  if (n.matches?.(SEL) && filled(n)) return true
  const inner = n.querySelectorAll?.(SEL)
  return inner ? Array.from(inner).some(filled) : false
}

/** True bila salah satu catatan mutasi memunculkan atau mengubah isi pesan galat. */
export function alertAppeared(records) {
  for (const r of records) {
    if (r.type === 'childList') {
      if (Array.from(r.addedNodes).some(nodeHasAlert)) return true
      /* Teks diganti di dalam alert yang sudah ada. */
      if (r.addedNodes.length && filled(r.target?.closest?.(SEL))) return true
    } else if (r.type === 'characterData') {
      if (filled(r.target?.parentElement?.closest?.(SEL))) return true
    }
  }
  return false
}

/** Mulai mengamati; mengembalikan fungsi penghenti (cocok langsung dipakai sebagai cleanup efek). */
export function watchAlerts(root) {
  const target = root ?? (typeof document !== 'undefined' ? document.body : null)
  if (!target || typeof MutationObserver === 'undefined') return () => {}
  const mo = new MutationObserver((records) => { if (alertAppeared(records)) haptic('error') })
  mo.observe(target, { childList: true, subtree: true, characterData: true })
  return () => mo.disconnect()
}
