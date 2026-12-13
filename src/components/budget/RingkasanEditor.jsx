import { useEffect, useRef, useState } from 'react'
import { Reorder, preloadFeatures, useDragControls } from 'motion/react'
import { btn, btn2 } from '../../lib/view/ui'
import { WIDGETS, toRows } from '../../lib/finance/ringkasan'
import { SPRING_LIST } from '../../lib/view/motion'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Mode "Atur tampilan" Ringkasan (gaya widget HP, tetap grid Avara).

   Masuk mode: tombol "Atur tampilan" atau tahan lama (long-press) pada kartu
   di Ringkasan. Di mode atur:
   - Seret seluruh kartu (bukan hanya pegangan) untuk mengubah urutan.
   - Tombol × menghapus (sembunyikan) kartu; bisa dikembalikan dari baki.
   - Ukuran Kecil/Lebar diubah lewat handle sudut kanan bawah (geser mendatar
     atau ketuk); nilai tetap diskrit (snap), bukan pixel bebas.
   - Pegangan + panah keyboard tetap ada untuk aksesibilitas.

   Keputusan urutan/ukuran/tumpukan tetap di lib/ringkasan.js; state di Dashboard. */

preloadFeatures().catch(() => {})

const HOLD_MS = 480
const HOLD_MOVE = 12

/* Tahan lama tanpa digeser jauh → `onLong`. Digunakan di kartu Ringkasan supaya
   pengguna masuk mode atur tanpa harus cari tombol "Atur tampilan". Gulir
   halaman membatalkan; ketukan biasa tidak memicu. */
export function useLongPress(onLong, { ms = HOLD_MS, move = HOLD_MOVE, enabled = true } = {}) {
  const timer = useRef(0)
  const start = useRef(null)
  const fired = useRef(false)

  useEffect(() => () => clearTimeout(timer.current), [])

  if (!enabled || !onLong) return {}

  const clear = () => {
    clearTimeout(timer.current)
    timer.current = 0
    start.current = null
  }

  return {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      /* Jangan tangkap dari kontrol di dalam kartu (tombol aksi, tautan). */
      if (e.target.closest('button, a, input, select, textarea, [data-no-hold]')) return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        fired.current = true
        timer.current = 0
        try { e.target.setPointerCapture?.(e.pointerId) } catch { /* biarkan */ }
        onLong()
      }, ms)
    },
    onPointerMove: (e) => {
      if (!start.current || !timer.current) return
      const dx = e.clientX - start.current.x
      const dy = e.clientY - start.current.y
      if (dx * dx + dy * dy > move * move) clear()
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: (e) => {
      /* mouse leave membatalkan; touch biasanya tidak leave sebelum up */
      if (e.pointerType === 'mouse') clear()
    },
    /* Blok ketukan yang langsung mengikuti long-press agar tidak membuka panel. */
    onClickCapture: (e) => {
      if (fired.current) {
        e.preventDefault()
        e.stopPropagation()
        fired.current = false
      }
    },
  }
}

/* Membungkus kartu Ringkasan: tahan lama membuka mode atur. */
export function HoldToEdit({ onEdit, children, className = '' }) {
  const hold = useLongPress(onEdit)
  return (
    <div className={className} {...hold}>
      {children}
    </div>
  )
}

export function EditEntry({ onClick }) {
  return (
    <div className="mt-2 flex justify-end">
      <button type="button" onClick={onClick}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-[12.5px] font-bold text-brand-600">
        <Icon name="sliders" size={14} />Atur tampilan
      </button>
    </div>
  )
}

export function EditBar({ onDone }) {
  return (
    <section aria-label="Atur tampilan" className="wgt mt-5 !p-4">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[17px] font-extrabold">Atur tampilan</h2>
          <p className="m-0 mt-0.5 text-[12px] leading-snug text-muted">
            Seret kartu untuk mengurutkan. Geser sudut untuk ukuran. Ketuk × untuk menghapus.
          </p>
        </div>
        <button type="button" className={btn + ' shrink-0 !px-4'} onClick={onDone}>
          <Icon name="check" size={16} />Selesai
        </button>
      </div>
    </section>
  )
}

/* Handle sudut: geser mendatar untuk ganti Kecil ↔ Lebar (snap), atau ketuk untuk
   siklus opsi. Bukan resize pixel — nilai tetap dari meta.sizes. */
function SizeCorner({ id, size, sizes, def, onSize, label }) {
  const startX = useRef(null)
  const base = useRef(null)
  const opts = sizes.map(([v]) => v)
  const cur = size ?? def
  const idx = Math.max(0, opts.indexOf(cur))

  const applyFromDx = (dx) => {
    if (opts.length < 2) return
    /* Ambang ~40 px: satu langkah ukuran. */
    const step = dx > 40 ? 1 : dx < -40 ? -1 : 0
    if (!step) return
    const next = opts[Math.min(opts.length - 1, Math.max(0, (base.current ?? idx) + step))]
    if (next && next !== cur) onSize(id, next)
  }

  return (
    <button type="button" data-no-drag=""
            aria-label={`Ukuran ${label}: ${sizes.find(([v]) => v === cur)?.[1] ?? cur}. Geser atau ketuk untuk mengubah`}
            onPointerDown={(e) => {
              e.stopPropagation()
              if (e.pointerType === 'mouse' && e.button !== 0) return
              startX.current = e.clientX
              base.current = idx
              e.currentTarget.setPointerCapture?.(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (startX.current == null) return
              applyFromDx(e.clientX - startX.current)
            }}
            onPointerUp={(e) => {
              if (startX.current == null) return
              const dx = e.clientX - startX.current
              startX.current = null
              /* Ketuk tanpa geser: siklus ke opsi berikutnya. */
              if (Math.abs(dx) < 12 && opts.length) {
                const next = opts[(idx + 1) % opts.length]
                onSize(id, next)
              }
            }}
            onPointerCancel={() => { startX.current = null }}
            className="absolute bottom-1.5 right-1.5 z-10 grid h-11 w-11 touch-none place-items-center rounded-xl
                       bg-[var(--surface)] text-muted shadow-sm ring-1 ring-line active:bg-brand-100 active:text-brand-600">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="opacity-80">
        <path d="M7 15h8V7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 15l4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  )
}

function EditRow({ it, pair, onMove, onSize, onHide, goals, tujuanId, onTujuan }) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  const meta = WIDGETS[it.id]
  const sizes = meta.sizes
  const halfFull = sizes?.some(([v]) => v === 'half') && sizes?.some(([v]) => v === 'full')

  const onKey = (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onMove(it.id, e.key === 'ArrowUp' ? -1 : 1)
    }
  }

  const startDrag = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.target.closest('[data-no-drag], button, a, input, select, textarea, label')) return
    controls.start(e)
  }

  return (
    <Reorder.Item as="li" value={it.id} dragListener={false} dragControls={controls}
                  tabIndex={-1} transition={SPRING_LIST}
                  onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
                  whileDrag={{ scale: 1.03, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}
                  onPointerDown={startDrag}
                  onKeyDown={onKey}
                  className={'relative wgt flex flex-wrap items-center gap-x-3 gap-y-2 !rounded-[24px] !px-4 !py-3 cursor-grab active:cursor-grabbing '
                    + (dragging ? 'z-10 ring-2 ring-brand-400' : 'ring-1 ring-transparent')}
                  style={dragging ? undefined : { touchAction: 'pan-y' }}>
      {/* Hapus (sembunyikan) — pojok kanan atas, seperti widget HP */}
      <button type="button" data-no-drag=""
              aria-label={`Hapus ${meta.label} dari Ringkasan`}
              onClick={() => onHide(it.id)}
              className="absolute -right-1.5 -top-1.5 z-10 grid h-8 w-8 place-items-center rounded-full
                         bg-ink text-white shadow-md ring-2 ring-[var(--base)]">
        <Icon name="x" size={14} />
      </button>

      <button type="button" data-no-drag=""
              aria-label={`Pindahkan ${meta.label}. Seret kartu, atau pakai tombol panah atas dan bawah`}
              onPointerDown={(e) => {
                e.stopPropagation()
                if (e.pointerType === 'mouse' && e.button !== 0) return
                controls.start(e)
              }}
              onKeyDown={onKey}
              className="grid h-11 w-6 shrink-0 touch-none select-none cursor-grab place-items-center text-muted active:cursor-grabbing">
        <span aria-hidden="true" className="block h-[27px] w-[18px] opacity-70"
              style={{ backgroundImage: 'radial-gradient(circle, currentColor 1.7px, transparent 2px)', backgroundSize: '9px 9px' }} />
      </button>

      <div className="min-w-0 flex-1 pr-6">
        <div className="truncate text-[15px] font-semibold">{meta.label}</div>
        <div className="truncate text-[12px] text-muted">{meta.desc}</div>
        {it.size === 'half' && (
          <div className="mt-1"><PairHint pair={pair} /></div>
        )}
      </div>

      {/* Ukuran: untuk Kecil/Lebar pakai handle sudut; selain itu segmented seperti dulu */}
      {sizes && halfFull && (
        <SizeCorner id={it.id} size={it.size} sizes={sizes} def={meta.def} onSize={onSize} label={meta.label} />
      )}
      {sizes && !halfFull && (
        <div className="flex w-full items-center gap-3 pl-9" data-no-drag="">
          <div role="radiogroup" aria-label={`Ukuran ${meta.label}`}
               className="inline-flex shrink-0 gap-0.5 rounded-2xl bg-[var(--chip2)] p-0.5">
            {sizes.map(([v, text]) => {
              const on = (it.size ?? meta.def) === v
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(it.id, v)}
                        className={'min-h-10 cursor-pointer rounded-xl px-3 text-[12px] font-bold '
                          + (on ? 'bg-[var(--surface)] text-brand-600 shadow-sm' : 'text-muted')}>
                  {text}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {it.id === 'tujuan' && goals.length > 1 && (
        <label className="flex w-full items-center gap-2 pl-9 text-[12px] font-semibold text-muted" data-no-drag="">
          <span className="shrink-0">Tujuan ditampilkan</span>
          <select value={goals.some((g) => g.id === tujuanId) ? tujuanId : ''} onChange={(e) => onTujuan(e.target.value || null)}
                  className="min-h-10 min-w-0 flex-1 cursor-pointer rounded-xl bg-[var(--chip2)] px-2 text-[12.5px] font-bold text-ink">
            <option value="">Otomatis (paling dekat selesai)</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
    </Reorder.Item>
  )
}

function PairHint({ pair }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-[11.5px] font-semibold leading-tight text-muted">
      <svg aria-hidden="true" width="30" height="14" viewBox="0 0 30 14" className="shrink-0">
        {pair
          ? <><rect x="0" y="1" width="14" height="12" rx="4" fill="var(--wgt-bar-on)" /><rect x="16" y="1" width="14" height="12" rx="4" fill="var(--wgt-bar)" /></>
          : <rect x="0" y="1" width="30" height="12" rx="4" fill="var(--wgt-bar)" />}
      </svg>
      <span className="min-w-0">{pair ? `Sebaris dengan ${WIDGETS[pair].label}` : 'Sendiri, selebar baris'}</span>
    </span>
  )
}

export function EditList({ items, onMoveTo, onMove, onSize, onHide, goals = [], tujuanId = null, onTujuan }) {
  const ids = items.map((it) => it.id)
  const pairOf = {}
  for (const row of toRows(items)) {
    if (row.items.length === 2) {
      pairOf[row.items[0].id] = row.items[1].id
      pairOf[row.items[1].id] = row.items[0].id
    }
  }
  return (
    <Reorder.Group as="ul" axis="y" values={ids}
                   onReorder={(next, moved) => {
                     const to = next.indexOf(moved)
                     if (to >= 0) onMoveTo(moved, to)
                   }}
                   className="m-0 mt-3 flex list-none flex-col gap-3 p-0 pt-2">
      {items.map((it) => (
        <EditRow key={it.id} it={it} pair={pairOf[it.id] ?? null} onMove={onMove} onSize={onSize} onHide={onHide}
                 goals={goals} tujuanId={tujuanId} onTujuan={onTujuan} />
      ))}
    </Reorder.Group>
  )
}

export function EditStack({ stack, stackReady, onStack, groups = [] }) {
  const off = !stackReady && !stack
  return (
    <section className="wgt mt-3 flex items-center gap-3 !rounded-[24px] !px-4 !py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold">Tumpuk kartu</div>
        <div className="text-[12px] leading-snug text-muted">
          Kartu berukuran sama (Siklus ini, Hutang, Tujuan) jadi satu kartu yang digeser.
        </div>
        <div className="mt-1 text-[12px] font-semibold leading-snug">
          {stackReady
            ? groups.map((g) => `${g.ids.map((id) => WIDGETS[id].label).join(' + ')} (${g.size === 'half' ? 'Kecil' : 'Lebar'})`).join('; ')
            : 'Butuh minimal dua kartu berukuran sama. Ubah ukuran Hutang atau Tujuan agar sama dengan kartu lain.'}
        </div>
      </div>
      <Switch checked={stack} onChange={onStack} disabled={off} label="Tumpuk Siklus ini, Hutang, dan Tujuan" />
    </section>
  )
}

export function HiddenTray({ ids, onShow }) {
  if (ids.length === 0) return null
  return (
    <section aria-label="Kartu yang disembunyikan" className="mt-4 rounded-card border border-dashed border-line p-3">
      <h2 className={'m-0 ' + EYEBROW}>Disembunyikan</h2>
      {ids.map((id) => (
        <div key={id} className="flex items-center gap-2 border-t border-line first:mt-1 first:border-t-0">
          <span className="min-w-0 flex-1 truncate py-2 text-[13px] font-semibold">{WIDGETS[id].label}</span>
          <button type="button" onClick={() => onShow(id)} aria-label={`Tampilkan ${WIDGETS[id].label}`}
                  className={btn2 + ' !min-h-11 !px-3 !py-1.5 !text-[12.5px]'}>
            <Icon name="eye" size={14} />Tampilkan
          </button>
        </div>
      ))}
    </section>
  )
}

export function EditReset({ canReset, onReset }) {
  return (
    <div className="mt-3 flex justify-center">
      <button type="button" disabled={!canReset} onClick={onReset}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-[12.5px] font-bold text-muted disabled:cursor-default disabled:opacity-40">
        Atur ulang ke bawaan
      </button>
    </div>
  )
}
