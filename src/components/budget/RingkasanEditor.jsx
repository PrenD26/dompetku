import { useEffect, useRef, useState } from 'react'
import { Reorder, preloadFeatures, useDragControls } from 'motion/react'
import { btn, btn2 } from '../../lib/view/ui'
import { WIDGETS, sizeOf, toRows } from '../../lib/finance/ringkasan'
import { SPRING_LIST } from '../../lib/view/motion'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Mode atur Ringkasan — mendekati picker widget HP:
   1) Kartu terpasang: seret urutan, pilih ukuran, hapus (×).
   2) "Tambahkan widget": gallery pratinjau widget yang belum tampil (seperti
      daftar widget sistem), ketuk untuk memasang.
   Bukan kanvas bebas pixel; tetap grid Kecil/Lebar Avara. */

preloadFeatures().catch(() => {})

const HOLD_MS = 480
const HOLD_MOVE = 12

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
      if (e.target.closest('button, a, input, select, textarea, [data-no-hold]')) return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        fired.current = true
        timer.current = 0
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
    onPointerLeave: (e) => { if (e.pointerType === 'mouse') clear() },
    onClickCapture: (e) => {
      if (fired.current) {
        e.preventDefault()
        e.stopPropagation()
        fired.current = false
      }
    },
  }
}

export function HoldToEdit({ onEdit, children, className = '' }) {
  const hold = useLongPress(onEdit)
  return <div className={className} {...hold}>{children}</div>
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
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[17px] font-extrabold">Atur tampilan</h2>
          <p className="m-0 mt-0.5 text-[12px] leading-snug text-muted">
            Seret untuk mengurutkan. Hapus atau tambah widget di bawah.
          </p>
        </div>
        <button type="button" className={btn + ' shrink-0 !px-4'} onClick={onDone}>
          <Icon name="check" size={16} />Selesai
        </button>
      </div>
    </section>
  )
}

/* Mini pratinjau bentuk widget (bukan data live) — membedakan Kecil vs Lebar. */
function WidgetPreview({ id, size }) {
  const half = size === 'half'
  const tone = PREVIEW_TONE[id] ?? 'slate'
  return (
    <div
      aria-hidden="true"
      className={'relative overflow-hidden rounded-[14px] border border-line '
        + (half ? 'h-[72px] w-[72px]' : 'h-[72px] w-full max-w-[148px]')}
      style={{ background: PREVIEW_BG[tone] }}
    >
      <div className="absolute inset-x-2 top-2 h-2 rounded-full opacity-40" style={{ background: PREVIEW_FG[tone] }} />
      <div className="absolute inset-x-2 top-5 h-2 w-1/2 rounded-full opacity-25" style={{ background: PREVIEW_FG[tone] }} />
      <div className={'absolute bottom-2 rounded-md opacity-50 ' + (half ? 'left-2 right-2 h-6' : 'left-2 h-8 w-10')}
           style={{ background: PREVIEW_FG[tone] }} />
      {!half && (
        <div className="absolute bottom-2 right-2 h-8 w-14 rounded-md opacity-30" style={{ background: PREVIEW_FG[tone] }} />
      )}
    </div>
  )
}

const PREVIEW_TONE = {
  siklus: 'blue', jatah: 'green', saran: 'amber', cepat: 'slate', anggaran: 'blue',
  kekayaan: 'slate', hutang: 'red', tujuan: 'green', bersama: 'pink', tagihan: 'purple',
  kategori: 'blue', bulanan: 'slate', minggu: 'blue', portofolio: 'green', rasio: 'green',
  langganan: 'purple', boros: 'amber', catat: 'slate', terbaru: 'slate',
}
const PREVIEW_BG = {
  blue: '#E8F1FF', green: '#E6F6EC', amber: '#FFF6C9', red: '#FDE8E8',
  purple: '#F3E8FF', pink: '#FCE7F3', slate: '#F1F5F9',
}
const PREVIEW_FG = {
  blue: '#3B82F6', green: '#16A34A', amber: '#D97706', red: '#DC2626',
  purple: '#9333EA', pink: '#DB2777', slate: '#64748B',
}

function sizeLabel(id, size) {
  const meta = WIDGETS[id]
  const hit = meta?.sizes?.find(([v]) => v === size)
  if (hit) return hit[1]
  if (size === 'half') return 'Kecil'
  if (size === 'full') return 'Lebar'
  return size ? String(size) : (meta?.def === 'half' ? 'Kecil' : 'Lebar')
}

/* Satu kartu terpasang: pratinjau | info | hapus; ukuran di baris kedua. Tidak ada posisi absolute yang saling timpa. */
function EditRow({ it, pair, onMove, onSize, onHide, goals, tujuanId, onTujuan }) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  const meta = WIDGETS[it.id]
  const sizes = meta.sizes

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
                  whileDrag={{ scale: 1.02, boxShadow: '0 12px 32px rgba(0,0,0,.14)' }}
                  onPointerDown={startDrag}
                  onKeyDown={onKey}
                  className={'list-none rounded-[22px] border border-line bg-white p-3 '
                    + (dragging ? 'relative z-10 ring-2 ring-brand-400' : '')}
                  style={{ touchAction: dragging ? 'none' : 'pan-y' }}>
      <div className="flex items-start gap-3">
        <button type="button" data-no-drag=""
                aria-label={`Pindahkan ${meta.label}. Seret, atau panah atas bawah`}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  if (e.pointerType === 'mouse' && e.button !== 0) return
                  controls.start(e)
                }}
                onKeyDown={onKey}
                className="mt-1 grid h-10 w-8 shrink-0 touch-none cursor-grab place-items-center text-muted active:cursor-grabbing">
          <span aria-hidden="true" className="block h-[22px] w-[14px] opacity-60"
                style={{ backgroundImage: 'radial-gradient(circle, currentColor 1.6px, transparent 1.9px)', backgroundSize: '7px 7px' }} />
        </button>

        <WidgetPreview id={it.id} size={it.size === 'half' ? 'half' : 'full'} />

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="truncate text-[15px] font-bold leading-snug">{meta.label}</div>
          <div className="mt-0.5 truncate text-[12px] text-muted">{meta.desc}</div>
          <div className="mt-1.5 text-[11.5px] font-semibold text-muted">
            {sizeLabel(it.id, it.size)}
            {it.size === 'half' && pair ? ` · sebaris ${WIDGETS[pair].label}` : ''}
            {it.size === 'half' && !pair ? ' · sendiri selebar baris' : ''}
          </div>
        </div>

        <button type="button" data-no-drag=""
                aria-label={`Hapus ${meta.label}`}
                onClick={() => onHide(it.id)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white">
          <Icon name="x" size={14} />
        </button>
      </div>

      {sizes && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3" data-no-drag="">
          <span className="text-[11.5px] font-semibold text-muted">Ukuran</span>
          <div role="radiogroup" aria-label={`Ukuran ${meta.label}`}
               className="inline-flex gap-0.5 rounded-2xl bg-[var(--chip2)] p-0.5">
            {sizes.map(([v, text]) => {
              const on = (it.size ?? meta.def) === v
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(it.id, v)}
                        className={'min-h-9 cursor-pointer rounded-xl px-3 text-[12px] font-bold '
                          + (on ? 'bg-[var(--surface)] text-brand-600 shadow-sm' : 'text-muted')}>
                  {text}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {it.id === 'tujuan' && goals.length > 1 && (
        <label className="mt-2 flex items-center gap-2 text-[12px] font-semibold text-muted" data-no-drag="">
          <span className="shrink-0">Tujuan</span>
          <select value={goals.some((g) => g.id === tujuanId) ? tujuanId : ''}
                  onChange={(e) => onTujuan(e.target.value || null)}
                  className="min-h-10 min-w-0 flex-1 cursor-pointer rounded-xl bg-[var(--chip2)] px-2 text-[12.5px] font-bold text-ink">
            <option value="">Otomatis</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}
    </Reorder.Item>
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
  if (items.length === 0) {
    return (
      <p className="mt-4 px-1 text-[13.5px] text-muted">
        Belum ada widget di Ringkasan. Tambahkan dari daftar di bawah.
      </p>
    )
  }
  return (
    <section className="mt-4">
      <h3 className={'m-0 ' + EYEBROW}>Di Ringkasan</h3>
      <Reorder.Group as="ul" axis="y" values={ids}
                     onReorder={(next, moved) => {
                       const to = next.indexOf(moved)
                       if (to >= 0) onMoveTo(moved, to)
                     }}
                     className="m-0 mt-2 flex list-none flex-col gap-3 p-0">
        {items.map((it) => (
          <EditRow key={it.id} it={it} pair={pairOf[it.id] ?? null} onMove={onMove} onSize={onSize} onHide={onHide}
                   goals={goals} tujuanId={tujuanId} onTujuan={onTujuan} />
        ))}
      </Reorder.Group>
    </section>
  )
}

/* Gallery widget yang disembunyikan — mirip "Tambahkan widget" di HP. */
export function WidgetGallery({ ids, onShow, layout }) {
  if (!ids.length) return null
  return (
    <section aria-label="Tambahkan widget" className="mt-5">
      <h3 className={'m-0 ' + EYEBROW}>Tambahkan widget</h3>
      <p className="mb-3 mt-1 text-[12.5px] leading-snug text-muted">
        Ketuk pratinjau untuk memasang ke Ringkasan.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {ids.map((id) => {
          const meta = WIDGETS[id]
          if (!meta) return null
          const size = sizeOf(layout, id) ?? meta.def ?? 'full'
          const half = size === 'half'
          return (
            <button key={id} type="button" onClick={() => onShow(id)}
                    aria-label={`Tambahkan ${meta.label}`}
                    className="flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-line bg-white p-2.5 text-left
                               transition active:scale-[0.98]">
              <div className={'flex ' + (half ? 'justify-start' : 'justify-stretch')}>
                <WidgetPreview id={id} size={half ? 'half' : 'full'} />
              </div>
              <span className="mt-2 truncate text-[13.5px] font-bold">{meta.label}</span>
              <span className="truncate text-[11.5px] font-semibold text-muted">
                {sizeLabel(id, size)}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* Kompatibilitas nama lama: HiddenTray → gallery. */
export function HiddenTray({ ids, onShow, layout }) {
  return <WidgetGallery ids={ids} onShow={onShow} layout={layout} />
}

export function EditStack({ stack, stackReady, onStack, groups = [] }) {
  const off = !stackReady && !stack
  return (
    <section className="wgt mt-4 flex items-center gap-3 !rounded-[22px] !px-4 !py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold">Tumpuk kartu</div>
        <div className="text-[12px] leading-snug text-muted">
          Kartu berukuran sama digeser sebagai satu tumpukan.
        </div>
        <div className="mt-1 text-[12px] font-semibold leading-snug">
          {stackReady
            ? groups.map((g) => `${g.ids.map((id) => WIDGETS[id].label).join(' + ')} (${g.size === 'half' ? 'Kecil' : 'Lebar'})`).join('; ')
            : 'Butuh minimal dua kartu berukuran sama.'}
        </div>
      </div>
      <Switch checked={stack} onChange={onStack} disabled={off} label="Tumpuk kartu seukuran" />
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
