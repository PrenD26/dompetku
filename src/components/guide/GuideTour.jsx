import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import GuideArt from './GuideArt'
import { useEscape } from '../../lib/util/escape'
import { pillBtn } from '../../lib/view/ui'
import { ART_H, placeCard } from '../../lib/view/guide'

/* Tur Guide: layar digelapkan, satu elemen disorot, dan kartu kecil menjelaskannya.
   Langkah dibaca dari lib/view/guide.js. Elemen dicari lewat penyeleksi `target`; menu atau panel
   yang baru dibuka butuh waktu tampil dan masih bergerak, jadi posisinya diikuti tiap frame selama
   langkah itu tampil. Tidak ketemu → kartu di tengah tanpa sorotan, jadi tur tetap bisa dibaca (mis. laptop tanpa Dock).
   Langkah praktik membuka form lewat jalur asli: satu langkah menyorot menu dan tombol Tambah, lalu
   langkah berikutnya mengetuk tombol itu (`via`). Hanya bila tombolnya tidak ada, panel dibuka lewat
   `actions.open(kunci)` sebagai cadangan. `click` mengetuk tombol di dalam panel yang sudah terbuka.
   Tidak ada yang disimpan: tur hanya menyorot dan menjelaskan.
   Lapisan ini menutup seluruh layar: ketukan tidak menembus ke aplikasi di bawahnya, dan fokus
   keyboard tetap di kartu (form yang terbuka di belakang sering meminta fokus sendiri). */
const DIM = 'rgba(8,12,24,.7)'

const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
const findTarget = (sel) => [...document.querySelectorAll(sel)].find(visible) ?? null
/* Tunggu elemen tampil (maks ±1,5 detik), lalu panggil `fn(el)` sekali. Tidak muncul sampai habis
   waktu → `onMiss()`. Mengembalikan pembatal. */
function whenReady(selector, fn, tries = 25, onMiss = null) {
  let stop = false
  let timer = 0
  let n = 0
  const tick = () => {
    if (stop) return
    const el = findTarget(selector)
    if (el) { fn(el); return }
    n += 1
    if (n < tries) timer = window.setTimeout(tick, 60)
    else onMiss?.()
  }
  tick()
  return () => { stop = true; clearTimeout(timer) }
}

/* Kotak sorotan mengikuti bentuk elemennya: tombol bulat disorot bulat, kartu mengikuti sudutnya.
   Menu bilah bawah diukur dari pil ikonnya, bukan seluruh petak. */
const radiusCache = new WeakMap()
function spotOf(target) {
  const el = target.querySelector(':scope > .nav-pill') ?? target
  const r = el.getBoundingClientRect()
  if (!(r.width > 0 && r.height > 0)) return null
  const pad = Math.min(r.width, r.height) < 72 ? 5 : 6
  /* Sudut elemen tidak berubah selama tur: dibaca sekali, bukan tiap frame (getComputedStyle memaksa gaya dihitung ulang). */
  let radius = radiusCache.get(el)
  if (radius === undefined) {
    const radiusOf = (n) => (n ? parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0 : 0)
    radius = radiusOf(el) || radiusOf(el.firstElementChild)
    radiusCache.set(el, radius)
  }
  if (el.matches('.nav-pill, [data-nav-item]')) radius = r.height / 2
  /* Baris yang bisa digeser selebar layar: cincinnya jangan terpotong di tepi. */
  const left = Math.max(4, r.left - pad)
  const width = Math.min(window.innerWidth - 4, r.right + pad) - left
  const height = r.height + pad * 2
  return {
    top: r.top - pad, left, width, height,
    radius: Math.min(radius ? radius + pad : 16, width / 2, height / 2),
  }
}

/* Posisi target dibaca ulang berkala: lembar form masih meluncur, keyboard menutup, halaman bergeser.
   Dibaca tiap ±80 ms (bukan tiap frame): membaca ukuran elemen memaksa tata letak dihitung, dan itu yang
   membuat tur tersendat saat halaman di belakangnya juga sedang bergerak. Gerak di antara dua bacaan
   dikerjakan transisi `transform` di compositor (lihat `.gd-spot` / `.gd-card`), jadi tetap mulus walau
   thread utama sibuk. Sorotan digerakkan langsung lewat DOM (`paintSpot`), tanpa render ulang React; kartu
   dan state `box` baru diperbarui setelah target diam 2 bacaan. */
function paintSpot(node, b) {
  if (!node || !b) return
  node.style.transform = `translate3d(${b.left}px, ${b.top}px, 0)`
  node.style.width = `${b.width}px`
  node.style.height = `${b.height}px`
  node.style.borderRadius = `${b.radius}px`
}

/* APK, selain animasi "penuh": sorotan TIDAK diluncurkan. Lubangnya berupa bayangan seukuran layar; tiap kali ukurannya berubah,
   WebView melukis ulang seluruh layar. Jadi selama target berpindah layar cukup digelapkan rata, dan lubang
   digambar sekali setelah target diam. */
const isLite = () => {
  const el = document.documentElement
  return el.classList.contains('native') && el.dataset.gerak !== 'penuh'
}

function useTarget(selector, stepKey) {
  const [box, setBox] = useState(null)
  const [hidden, setHidden] = useState(false)
  const spotRef = useRef(null)
  const latest = useRef(null)
  const shown = useRef(false)
  /* Elemen sorotan baru terpasang setelah `box` pertama: gambar posisi terakhir sebelum dilukis. */
  useLayoutEffect(() => { if (box && !hidden) paintSpot(spotRef.current, latest.current) }, [box, hidden])
  useEffect(() => {
    if (!selector) { shown.current = false; setBox(null); return undefined }
    window.scrollTo(0, 0)
    let slow = 0
    let last = ''
    let still = 0
    let miss = 0
    let scrolled = false
    let wasMoving = false
    let el = null
    const calm = isLite()
    let waited = 0
    let settled = false
    setHidden(calm)
    const commit = (next) => { shown.current = true; setBox(next) }
    const reveal = (next) => { settled = true; setHidden(false); commit(next) }
    const tick = () => {
      /* Elemen yang sudah ketemu dipakai terus selama masih ada di halaman dan berukuran; dicari ulang hanya bila hilang. */
      let next = el && el.isConnected ? spotOf(el) : null
      if (!next) { el = findTarget(selector); next = el ? spotOf(el) : null }
      if (next) {
        miss = 0
        const sig = [next.top, next.left, next.width, next.height, next.radius].map(Math.round).join()
        /* Target yang tidak pernah diam tetap disorot setelah ±1 detik. */
        if (calm && !settled && (waited += 1) >= 12) { latest.current = next; reveal(next) }
        if (sig !== last) {
          last = sig
          still = 0
          latest.current = next
          if (calm) { settled = false; waited = 0; setHidden(true) }
          const node = calm ? null : spotRef.current
          /* Bergerak beruntun = ikuti langsung tanpa transisi; lompatan pertama (ganti langkah) tetap meluncur. */
          if (node) { node.toggleAttribute('data-follow', wasMoving); paintSpot(node, next) }
          wasMoving = true
          if (!calm && !shown.current) commit(next)
        } else {
          still += 1
          wasMoving = false
          if (still === 1) spotRef.current?.removeAttribute('data-follow')
          /* Diam: kartu baru dipindah sekarang (meluncur sekali), bukan mengikuti tiap frame. */
          if (still === 2) {
            if (calm) reveal(next)
            else commit(next)
          }
        }
        /* Sudah diam tetapi di luar layar (di bagian bawah lembar yang bisa digulir): bawa ke tengah. */
        if (still === 8 && !scrolled && (next.top < 0 || next.top + next.height > window.innerHeight)) {
          scrolled = true
          el.scrollIntoView({ block: 'center' })
        }
      } else {
        /* Beri waktu ±0,5 detik sebelum sorotan lama dilepas, supaya tidak berkedip antar langkah. */
        miss += 1
        if (miss === 30) { last = ''; shown.current = false; setBox(null) }
      }
      /* Bergerak: baca tiap ±80 ms. Sudah diam ≥ 8 bacaan: cukup tiap ±200 ms. */
      slow = window.setTimeout(tick, still >= 8 ? 200 : 80)
    }
    tick()
    return () => { window.clearTimeout(slow) }
  }, [selector, stepKey])
  return { box, hidden, spotRef }
}

/* Jarak aman poni dan bilah gestur, dibaca sekali saat tur dibuka. */
function safeInsets() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)'
  document.body.appendChild(probe)
  const cs = getComputedStyle(probe)
  const out = { safeTop: parseFloat(cs.paddingTop) || 0, safeBottom: parseFloat(cs.paddingBottom) || 0 }
  probe.remove()
  return out
}

export default function GuideTour({ steps, tab, onTab, panelKey, actions, onDone, onExit }) {
  const [i, setI] = useState(0)
  const step = steps[i]
  const last = i === steps.length - 1
  const { box, hidden, spotRef } = useTarget(step.target, i)
  const nextRef = useRef(null)
  const rootRef = useRef(null)
  const panelRef = useRef(panelKey)
  useEffect(() => { panelRef.current = panelKey })
  useEscape(onExit, { active: true, priority: 20 })
  /* Penanda untuk CSS APK: selama tur, animasi hias di halaman belakang dijeda (lihat `guide-on` di index.css). */
  useEffect(() => {
    const el = document.documentElement
    el.classList.add('guide-on')
    return () => el.classList.remove('guide-on')
  }, [])

  /* Kembali hanya bila tidak perlu menutup sesuatu: tidak setelah ada langkah yang mengetuk tombol
     (form atau lembar sudah terbuka). */
  const canBack = i > 0 && !steps.slice(0, i).some((s) => s.via || s.click)

  /* Siapkan layar untuk langkah ini: menu, lalu tombol yang diketuk. `via` mengetuk tombol asli
     (segmen atau Tambah); kalau tidak ada dan langkah punya `open`, formnya dibuka lewat panel. */
  useEffect(() => {
    if (step.tab && step.tab !== tab) onTab(step.tab)
    if (step.via) {
      let retry
      const first = whenReady(step.via, (el) => el.click(), 25, () => {
        if (!step.open) return
        if (panelRef.current !== step.open) actions.open(step.open)
        retry = whenReady(step.via, (el) => el.click())
      })
      return () => { first(); retry?.() }
    }
    return step.click ? whenReady(step.click, (el) => el.click()) : undefined
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Fokus tetap di kartu: form di belakang yang meminta fokus (dan memunculkan keyboard) dikembalikan. */
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true })
    const keep = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) nextRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('focusin', keep)
    return () => document.removeEventListener('focusin', keep)
  }, [i])

  /* Tinggi asli kartu (ilustrasi penuh, teks tidak terpotong) diukur sebelum dilukis, lalu
     `placeCard` memilih letak dan ukuran ilustrasinya. */
  const cardRef = useRef(null)
  const bodyRef = useRef(null)
  const artRef = useRef(null)
  const [height, setHeight] = useState(340)
  const [safe] = useState(safeInsets)
  const [, setResized] = useState(0)
  useEffect(() => {
    const on = () => setResized((n) => n + 1)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  useLayoutEffect(() => {
    const card = cardRef.current
    const body = bodyRef.current
    if (!card || !body) return
    const art = artRef.current?.offsetHeight ?? 0
    const full = card.offsetHeight - body.clientHeight + body.scrollHeight + (ART_H - art) + (art ? 0 : 14)
    if (Math.abs(full - height) > 1) setHeight(full)
  })
  const pos = placeCard({ spot: box, height, vw: window.innerWidth, vh: window.innerHeight, ...safe })

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="Tur panduan Avara" data-no-swipe=""
         className="fixed inset-0 z-[70] touch-none" onClick={(e) => e.stopPropagation()}>
      {box && !hidden ? (
        <div ref={spotRef} aria-hidden="true" className="gd-spot pointer-events-none fixed left-0 top-0"
             style={{ boxShadow: `0 0 0 3px rgba(255,255,255,.55), 0 0 0 100vmax ${DIM}` }} />
      ) : <div aria-hidden="true" className="fixed inset-0" style={{ background: DIM }} />}

      {/* Kartu luar tidak menggulir: wadah bersudut bulat yang bisa digulir meninggalkan lapisan
          kotak di sudutnya pada sebagian HP. Yang digulir hanya isi, bila layarnya sempit. */}
      <div ref={cardRef} className="gd-card fixed left-0 top-0 flex flex-col rounded-[26px] bg-white p-4"
           style={{ transform: `translate3d(${pos.left}px, ${pos.top}px, 0)`, width: pos.width, maxHeight: pos.height, boxShadow: 'var(--shadow-pop)' }}>
        {pos.side && (
          <span aria-hidden="true" className="absolute h-4 w-4 rotate-45 rounded-[3px] bg-white"
                style={{ left: pos.caret - 8, ...(pos.side === 'below' ? { top: -6 } : { bottom: -6 }) }} />
        )}
        <div ref={bodyRef} className="relative min-h-0 overflow-y-auto overscroll-contain">
        {pos.art > 0 && (
          <div ref={artRef} className="relative mb-3.5 overflow-hidden rounded-2xl bg-brand-100" style={{ height: pos.art }}>
            <GuideArt key={step.art} name={step.art} />
          </div>
        )}
        <div aria-live="polite">
          <h2 className="m-0 text-[18px] font-extrabold leading-tight tracking-tight">{step.title}</h2>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-muted">{step.text}</p>
        </div>
        </div>
        <div className="mt-3.5 flex shrink-0 items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((_, n) => <span key={n} className={'h-2 rounded-full transition-all ' + (n === i ? 'w-5 bg-brand-500' : 'w-2 bg-brand-100')} />)}
          </div>
          <span className="text-[12.5px] text-muted tabular-nums">{i + 1} dari {steps.length}</span>
        </div>
        <div className="mt-3 flex shrink-0 items-center gap-2">
          <button type="button" onClick={onExit} className="min-h-11 rounded-full px-3 text-[14px] font-semibold text-muted">Lewati</button>
          <span className="flex-1" />
          {canBack && (
            <button type="button" aria-label="Langkah sebelumnya" onClick={() => setI(i - 1)}
                    className="grid h-11 w-11 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
              <Icon name="chevron-left" size={20} />
            </button>
          )}
          <button type="button" ref={nextRef} onClick={() => (last ? onDone() : setI(i + 1))} className={pillBtn + ' !min-h-11 px-6'}>
            {last ? 'Selesai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  )
}
