import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../data/supabase'
import { watchAdd, watchFetch, watchRemove } from '../data/pantauanDb'
import { WATCH_RE, applyOps, cleanCodes, cleanOps, pushOp, seedOps } from './pantauanLogika.js'

/* Pantauan (bintang di tab Pasar) yang ikut akun.

   Daftar disimpan di Supabase (`watchlist_items`) supaya muncul juga di HP atau browser lain. Salinan di
   perangkat tetap ada: dipakai untuk tampil seketika, dan untuk menampung bintang yang diketuk saat offline
   atau sebelum akun terbaca (antrean `ops`, dikirim begitu bisa). Bila tabel belum ada (migrasi belum
   dijalankan), semuanya tetap jalan di perangkat seperti sebelumnya.

   Daftar lama di `avara:pantau:v1` dipindahkan sekali ke akun yang pertama masuk, lalu dihapus supaya
   akun lain di perangkat yang sama tidak ikut mewarisinya. */
const KEY = 'avara:pantau:v2'
const LEGACY = 'avara:pantau:v1'

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY))
    if (v && typeof v === 'object') return { uid: v.uid ?? null, list: cleanCodes(v.list), ops: cleanOps(v.ops) }
  } catch { /* belum ada atau rusak */ }
  try {
    return { uid: null, list: cleanCodes(JSON.parse(localStorage.getItem(LEGACY))), ops: [] }
  } catch {
    return { uid: null, list: [], ops: [] }
  }
}
const write = (s) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* penyimpanan penuh */ }
}

export function useWatchlist() {
  const [first] = useState(read)
  const ref = useRef(first)
  const [list, setList] = useState(first.list)
  const busy = useRef(false)

  const commit = useCallback((next) => {
    ref.current = next
    write(next)
    setList(next.list)
  }, [])

  /* Kirim antrean satu per satu; berhenti di kegagalan pertama dan coba lagi di kesempatan berikutnya. */
  const flush = useCallback(async () => {
    if (busy.current || !navigator.onLine || ref.current.uid == null) return
    busy.current = true
    try {
      for (const op of [...ref.current.ops]) {
        const { error } = op.on ? await watchAdd(op.code) : await watchRemove(op.code)
        if (error) break
        commit({ ...ref.current, ops: ref.current.ops.filter((o) => !(o.code === op.code && o.on === op.on)) })
      }
    } catch { /* offline di tengah jalan */ } finally {
      busy.current = false
    }
  }, [commit])

  const sync = useCallback(async () => {
    if (!navigator.onLine) return
    const { data: auth } = await supabase.auth.getSession()
    const uid = auth?.session?.user?.id
    if (!uid) return
    if (ref.current.uid !== uid) {
      /* Salinan tanpa pemilik = daftar lama perangkat ini; salinan milik akun lain dibuang. */
      const mine = ref.current.uid == null
      commit({ uid, list: mine ? ref.current.list : [], ops: mine ? seedOps(ref.current.list, ref.current.ops) : [] })
      try { localStorage.removeItem(LEGACY) } catch { /* abaikan */ }
    }
    const { data, error } = await watchFetch()
    if (error || !Array.isArray(data)) return
    commit({ ...ref.current, list: applyOps(cleanCodes(data.map((r) => r.code)), ref.current.ops) })
    await flush()
  }, [commit, flush])

  useEffect(() => {
    const run = () => { sync().catch(() => {}) }
    run()
    window.addEventListener('online', run)
    return () => window.removeEventListener('online', run)
  }, [sync])

  const toggle = useCallback((code) => {
    if (!WATCH_RE.test(code)) return
    const cur = ref.current
    const on = !cur.list.includes(code)
    commit({ ...cur, list: on ? [code, ...cur.list] : cur.list.filter((c) => c !== code), ops: pushOp(cur.ops, code, on) })
    flush()
  }, [commit, flush])

  return [list, toggle]
}
