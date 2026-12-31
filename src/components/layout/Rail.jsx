import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import Logo from '../ui/Logo'
import { RAIL_GROUPS } from './items'

const URUT_RAIL = RAIL_GROUPS.flatMap((g) => g.items.map((it) => it.key))
import { jelly, diTepi } from '../../lib/view/jelly'

/* Sidebar desktop (lg ke atas): kartu putih membulat yang melayang, logo di atas, menu berkelompok
   (`RAIL_GROUPS`: Ringkasan, Riwayat, lalu Rencana, Kekayaan, Kelola), profil di dasar.
   Permukaan dan pil aktifnya memakai kelas `.rail` (index.css). Lebarnya 216 px di lg dan 240 px
   di xl; margin kiri konten di Dashboard mengikuti (`lg:ml-[248px] xl:ml-[272px]`). Tanpa blur.
   Kontrak prop sengaja sama dengan Sidebar lama: { active, onGo(item), name, avatar, onSettings }. */
export default function Rail({ active: current, onGo, name, avatar, onSettings, enter = false }) {
  const listRef = useRef(null)
  const pillRef = useRef(null)
  const prevKey = useRef(current)
  const [pill, setPill] = useState(null)
  const [siap, setSiap] = useState(false)
  /* Pindah menu: pil penanda meluncur tegak sambil memantul kenyal (sumbu Y karena
     daftar menu rail tegak). Pilihan pertama tidak dianimasikan. */
  useLayoutEffect(() => {
    if (prevKey.current === current) return
    const dari = URUT_RAIL.indexOf(prevKey.current)
    const ke = URUT_RAIL.indexOf(current)
    prevKey.current = current
    jelly(pillRef.current, 'y', {
      dir: dari < 0 || ke >= dari ? 1 : -1,
      tepi: diTepi(ke, URUT_RAIL.length),
    })
  }, [current])

  /* Sama seperti di Dock: pil diukur dari baris aktif, hanya transform yang
     dianimasikan. */
  const measure = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const active = list.querySelector('[data-rail-item][aria-current="page"]')
    if (!active) { setPill(null); return }
    const lb = list.getBoundingClientRect()
    const ab = active.getBoundingClientRect()
    setPill({ y: ab.top - lb.top + list.scrollTop, h: ab.height, w: ab.width })
  }, [])

  useLayoutEffect(() => { measure() }, [measure, current])

  /* Transisi pil baru dinyalakan setelah frame pertama: pil yang baru terukur
     langsung tampil di baris aktif, tidak meluncur dari pojok kiri atas daftar. */
  useEffect(() => {
    if (!pill || siap) return undefined
    const id = requestAnimationFrame(() => setSiap(true))
    return () => cancelAnimationFrame(id)
  }, [pill, siap])

  useEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    /* Menyeberangi breakpoint lg bisa tidak memicu ResizeObserver tepat waktu. */
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure])

  return (
    <aside aria-label="Menu utama"
           className={'rail fixed bottom-4 left-4 top-4 z-30 hidden w-[216px] flex-col p-3.5 lg:flex xl:w-[240px]' + (enter ? ' app-rise app-rise-late' : '')}>
      <div className="flex items-center gap-2.5 px-2 pb-5 pt-2">
        <Logo size={40} />
        <span className="text-[22px] font-extrabold tracking-tight">Avara</span>
      </div>

      <div ref={listRef} className="relative flex min-h-0 flex-col gap-1 overflow-y-auto">
        {pill && (
          <span ref={pillRef} aria-hidden="true" className="dock-indicator dock-indicator-rail left-0 top-0"
                style={{
                  width: pill.w, height: pill.h,
                  transform: `translate3d(0, ${pill.y}px, 0)`,
                  opacity: 1,
                  ...(siap ? null : { transition: 'none' }),
                }} />
        )}
        {RAIL_GROUPS.map((g) => (
          <div key={g.title ?? 'utama'} role="group" aria-label={g.title ? 'Bagian ' + g.title : undefined}
               className="flex shrink-0 flex-col gap-0.5">
            {g.title && (
              <div data-nav-item={g.tab} className="px-3.5 pb-1 pt-3 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                {g.title}
              </div>
            )}
            {g.items.map(({ icon, ...it }) => (
              <button key={it.key} type="button" data-rail-item data-seg={it.sub}
                      data-nav-item={g.tab ? undefined : it.tab} onClick={() => onGo(it)}
                      aria-current={current === it.key ? 'page' : undefined}
                      className={'dock-row relative z-10 flex h-[40px] shrink-0 cursor-pointer items-center gap-3 rounded-[16px] px-3.5 text-left text-[14px] font-bold '
                        + (current === it.key ? 'text-brand-600' : 'text-muted hover:text-ink')}>
                <Icon name={icon} size={19} outline={current !== it.key} nav />
                {it.label}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Baris profil. Dulu ini kartu `bg-white` di atas rail yang juga hampir putih,
          jadi kotaknya tak terlihat (rasio 1,01). Sekarang dipisah garis + hover
          netral — aksen tetap eksklusif milik tab aktif.
          onSettings menerima ELEMEN lingkaran avatar: Dashboard mengukur elemen itu
          sebagai asal animasi panel Pengaturan (profil + Kelola). Jangan diganti jadi tombolnya. */}
      <div className="mt-auto shrink-0 pt-3">
        <div aria-hidden="true" className="mb-2 border-t border-line" />
        <button type="button"
                onClick={(e) => onSettings(e.currentTarget.querySelector('.rounded-full') || e.currentTarget)}
                className="dock-row flex w-full cursor-pointer items-center gap-2.5 rounded-[16px] px-2 py-2.5 text-left">
          {avatar ? (
            <img src={avatar} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 font-bold text-brand-600">
              {name?.[0]?.toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{name}</span>
            <span className="block text-xs text-muted">Pengaturan</span>
          </span>
        </button>
      </div>
    </aside>
  )
}
