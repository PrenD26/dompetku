import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { effectiveGerak } from '../../lib/view/gerak'
import { createPortal } from 'react-dom'
import { btn } from '../../lib/view/ui'
import { WIDGETS, dropSlot, sizeOf, toRows } from '../../lib/finance/ringkasan'
import { reduced } from '../../lib/view/gerak'
import { Sheet } from '../ui/PanelParts'
import Icon from '../ui/Icon'
import { useGlassUi } from '../../lib/view/navStyle'

/* Mode atur Ringkasan: edit di tempat.
   1) Halaman tetap tampil dengan widget ASLI (data sungguhan, tidak bisa diketuk isinya).
      Tiap widget diberi garis putus-putus, tombol − (sembunyikan) dan pegangan seret di atasnya.
   2) Seret dari pegangan: penanda (garis atau kotak putus-putus) menunjukkan tempat widget akan masuk,
      termasuk ruang kosong di samping kartu Kecil. Lepas di mana saja; widget hanya kembali ke asal bila dibatalkan.
   3) Ketuk widget: panel di bawah (EditPanel) untuk ukuran, Naik/Turun, dan Sembunyikan.
      Widget di atas panel berubah langsung saat ukuran diganti.
   4) "Tambah widget": lembar berisi widget asli yang belum terpasang (AddSheet).
   5) Tumpukan: dari panel sebuah widget, "Tumpuk dengan…" memilih widget seukuran lain (StackSheet). Tumpukan tampil
      sebagai SATU kartu di sini; panelnya (StackPanel) untuk menambah, mengeluarkan, memindah, atau memisahkan.
   Bukan kanvas bebas pixel; tetap grid Kecil/Lebar Avara. */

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

export function HoldToEdit({ onEdit, children, className = '', style }) {
  const hold = useLongPress(onEdit)
  return <div className={className} style={style} {...hold}>{children}</div>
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


function sizeLabel(id, size) {
  const meta = WIDGETS[id]
  const hit = meta?.sizes?.find(([v]) => v === size)
  if (hit) return hit[1]
  if (size === 'half') return 'Kecil'
  if (size === 'full') return 'Lebar'
  return size ? String(size) : (meta?.def === 'half' ? 'Kecil' : 'Lebar')
}

function Tile({ it, selected, drag, setRef, onSelect, onHide, onGrip, onMove, children }) {
  const stack = it.kind === 'stack'
  const label = stack ? it.ids.map((x) => WIDGETS[x].label).join(' + ') : WIDGETS[it.id].label
  const dragging = !!drag
  const outline = dragging || selected
    ? '3px solid var(--wgt-ink)'
    : '2px dashed color-mix(in srgb, var(--ink) 24%, transparent)'
  const onKey = (e) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onMove(it.id, e.key === 'ArrowUp' ? -1 : 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(it.id)
    }
  }
  return (
    <div ref={setRef} role="button" tabIndex={0} aria-pressed={selected}
         aria-label={`${stack ? 'Tumpukan ' : ''}${label}. Ketuk untuk mengatur, panah atas bawah untuk memindah`}
         onClick={() => onSelect(it.id)} onKeyDown={onKey}
         className="relative h-full min-w-0 cursor-pointer rounded-[28px]"
         style={{
           outline, outlineOffset: 3,
           zIndex: dragging ? 30 : undefined,
           boxShadow: dragging ? '0 16px 40px rgba(0,0,0,.22)' : undefined,
           touchAction: 'pan-y',
         }}>
      <div inert className={'h-full select-none [&>*]:!mt-0 ' + (it.size === 'half' ? 'flex min-w-0 ' : '')
        + (it.id === 'terbaru' ? 'max-h-[300px] overflow-hidden rounded-[28px]' : '')}>
        {children}
      </div>
      {stack ? (
        <span aria-hidden="true" className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">
          <Icon name="copy" size={11} />{it.ids.length}
        </span>
      ) : (
        <button type="button" aria-label={`Sembunyikan ${label}`}
                onClick={(e) => { e.stopPropagation(); onHide(it.id) }}
                className="absolute -left-2 -top-2 z-10 grid h-9 w-9 cursor-pointer place-items-center rounded-full border-[3px] border-[var(--base)] bg-ink text-white">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7h9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      )}
      <button type="button" aria-label={`Seret ${label} untuk memindah`}
              onPointerDown={(e) => onGrip(it.id, e)} onClick={(e) => e.stopPropagation()}
              className="absolute -top-3.5 left-1/2 z-10 flex h-7 w-14 rounded-full bg-ink text-white -translate-x-1/2 cursor-grab touch-none items-center justify-center active:cursor-grabbing">
        <span aria-hidden="true" className="text-[15px] font-extrabold leading-none tracking-[3px]">•••</span>
      </button>
    </div>
  )
}

/* Widget asli dalam kerangka atur. Seret dari pegangan: tempat masuknya dihitung dari posisi jari
   (`dropSlot`) dan ditandai di layar; saat dilepas widget masuk ke sana. Gulir otomatis di dekat tepi layar. */
export function EditCanvas({ items, renderItem, selected, onSelect, onHide, onMove, onMoveTo }) {
  const rows = toRows(items)
  const tiles = useRef(new Map())
  const box = useRef(null)
  const run = useRef(null)
  const [drag, setDrag] = useState(null)
  useEffect(() => () => { if (run.current) cancelAnimationFrame(run.current.raf) }, [])

  const flip = useRef(null)
  useLayoutEffect(() => {
    const old = flip.current
    if (!old || drag) return
    flip.current = null
    const level = effectiveGerak()
    if (level === 'mati') return
    for (const [id, el] of tiles.current) {
      const a = old.get(id)
      if (!a || !el.animate) continue
      const b = el.getBoundingClientRect()
      const dx = a.left - b.left
      const dy = a.top - b.top
      if (dx || dy) {
        el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }],
          { duration: level === 'penuh' ? 420 : 220, easing: 'cubic-bezier(.22, 1.18, .36, 1)' })
      }
    }
  }, [items, drag])

  const step = () => {
    const s = run.current
    if (!s) return
    const dx = s.cx - s.x
    const dy = s.cy - s.y + (window.scrollY - s.sy)
    const rects = {}
    for (const [id, el] of tiles.current) {
      if (id === s.id || !el) continue
      const r = el.getBoundingClientRect()
      rects[id] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    }
    const b = box.current?.getBoundingClientRect()
    const slot = b ? dropSlot(items, s.id, { x: s.cx, y: s.cy }, rects, { left: b.left, right: b.right }) : null
    s.slot = slot
    const el = tiles.current.get(s.id)
    if (el) { el.style.translate = `${dx}px ${dy}px`; el.style.scale = '1.03' }
    const key = slot ? [slot.to, slot.mark.left, slot.mark.top, slot.mark.width, slot.mark.height].map(Math.round).join() : ''
    if (s.key === key) return
    s.key = key
    setDrag({ id: s.id, mark: slot?.mark ?? null })
  }
  const stop = (commit) => {
    const s = run.current
    if (!s) return
    cancelAnimationFrame(s.raf)
    run.current = null
    /* Catat posisi sebelum pindah, lalu semua widget meluncur ke tempat barunya. */
    flip.current = new Map([...tiles.current].map(([id, el]) => [id, el.getBoundingClientRect()]))
    const el = tiles.current.get(s.id)
    if (el) { el.style.translate = ''; el.style.scale = '' }
    setDrag(null)
    if (commit && s.slot) onMoveTo(s.id, s.slot.to)
  }
  const begin = (id, e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const grip = e.currentTarget
    grip.setPointerCapture?.(e.pointerId)
    const s = { id, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, sy: window.scrollY, slot: null, key: null, raf: 0 }
    const tick = () => {
      if (s.cy < 140) window.scrollBy(0, -9)
      else if (s.cy > window.innerHeight - 200) window.scrollBy(0, 9)
      step()
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
    run.current = s
    const move = (ev) => { s.cx = ev.clientX; s.cy = ev.clientY }
    const end = (commit) => () => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', up)
      grip.removeEventListener('pointercancel', cancel)
      stop(commit)
    }
    const up = end(true)
    const cancel = end(false)
    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', up)
    grip.addEventListener('pointercancel', cancel)
    step()
  }

  /* Setelah dipilih, widget digulirkan ke area yang tidak tertutup panel bawah. */
  useEffect(() => {
    if (!selected) return undefined
    const t = window.setTimeout(() => {
      const el = tiles.current.get(selected)
      if (!el) return
      const r = el.getBoundingClientRect()
      const limit = window.innerHeight - 380
      const behavior = reduced() ? 'auto' : 'smooth'
      if (r.bottom > limit) window.scrollBy({ top: Math.min(r.bottom - limit, r.top - 130), behavior })
      else if (r.top < 120) window.scrollBy({ top: r.top - 130, behavior })
    }, 80)
    return () => window.clearTimeout(t)
  }, [selected])

  const m = drag?.mark
  return (
    <div ref={box}>
      {m && createPortal(
        <div aria-hidden="true" className="pointer-events-none fixed z-[29]"
             style={{
               left: m.left, top: m.top, width: m.width, height: m.height,
               borderRadius: m.box ? 28 : 999,
               ...(m.box
                 ? { border: '3px dashed var(--wgt-ink)', background: 'color-mix(in srgb, var(--wgt-ink) 8%, transparent)' }
                 : { background: 'var(--wgt-ink)' }),
             }} />,
        document.body,
      )}
      <div className="grid grid-cols-2 gap-4 [&:not(:empty)]:mt-4">
        {rows.flatMap((row) => row.items.map((it) => (
          <div key={it.id} className={'min-w-0 ' + (row.half ? '' : 'col-span-2') + (row.half && it === row.items[0] ? ' col-start-1' : '')}>
            <Tile it={it} selected={selected === it.id}
                  drag={drag?.id === it.id ? drag : null}
                  setRef={(el) => { if (el) tiles.current.set(it.id, el); else tiles.current.delete(it.id) }}
                  onSelect={onSelect} onHide={onHide} onGrip={begin} onMove={onMove}>
              {renderItem(it)}
            </Tile>
          </div>
        )))}
      </div>
      {rows.length === 0 && (
        <p className="mt-6 px-1 text-[13.5px] text-muted">Belum ada widget di Ringkasan. Tambahkan lewat tombol di bawah.</p>
      )}
      {selected && <div aria-hidden="true" style={{ height: 360 }} />}
    </div>
  )
}

/* Panel bawah untuk widget yang dipilih. Tidak menggelapkan halaman: widgetnya tetap terlihat di atasnya. */
export function EditPanel({ id, size, pair, canUp, canDown, onSize, onMove, onHide, onClose, goals = [], tujuanId = null, onTujuan, canStack = false, onStack, fixedSize = false }) {
  const meta = WIDGETS[id]
  const cur = size ?? meta.def ?? null
  const where = fixedSize ? meta.desc : cur === 'half'
    ? (pair ? `Setengah baris, sebaris ${WIDGETS[pair].label}` : 'Setengah baris, sendirian di barisnya')
    : (cur == null || cur === 'full' ? 'Selebar baris' : sizeLabel(id, cur))
  const act = 'inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-[var(--chip2)] px-3 text-[14px] font-bold text-ink disabled:cursor-default disabled:opacity-40'
  return (
    <section role="dialog" aria-label={`Atur ${meta.label}`}
             className="fixed inset-x-0 bottom-0 z-[42] mx-auto w-full max-w-[1100px] rounded-t-[32px] lg:left-[272px] lg:max-w-[720px] lg:rounded-b-[32px] lg:bottom-4 bg-white px-4 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))] pt-2.5 shadow-[0_-8px_32px_rgba(0,0,0,.18)]">
      <div aria-hidden="true" className="mx-auto h-1 w-9 rounded-full bg-muted/30" />
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-[20px] font-extrabold leading-tight">{meta.label}</h2>
          <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-muted">{where}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup pengaturan widget"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-ink">
          <Icon name="x" size={16} />
        </button>
      </div>

      {meta.sizes && !fixedSize && (
        <>
          <div className="mb-2 mt-4 text-[12px] font-bold text-muted">Ukuran</div>
          <div role="radiogroup" aria-label={`Ukuran ${meta.label}`} className="flex gap-0.5 rounded-2xl bg-[var(--chip2)] p-[3px]">
            {meta.sizes.map(([v, text]) => {
              const on = cur === v
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(id, v)}
                        className={'min-h-11 flex-1 cursor-pointer rounded-[13px] px-3 text-[13px] font-bold '
                          + (on ? 'bg-[var(--surface)] text-brand-600 shadow-sm' : 'text-muted')}>
                  {text}
                </button>
              )
            })}
          </div>
        </>
      )}

      {id === 'tujuan' && goals.length > 1 && (
        <label className="mt-3 flex items-center gap-2 text-[12.5px] font-semibold text-muted">
          <span className="shrink-0">Tujuan</span>
          <select value={goals.some((g) => g.id === tujuanId) ? tujuanId : ''}
                  onChange={(e) => onTujuan(e.target.value || null)}
                  className="min-h-11 min-w-0 flex-1 cursor-pointer rounded-xl bg-[var(--chip2)] px-2 text-[13px] font-bold text-ink">
            <option value="">Otomatis</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      )}

      <div className="mb-2 mt-4 text-[12px] font-bold text-muted">Posisi</div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={!canUp} onClick={() => onMove(id, -1)} className={act}>
          <Icon name="chevron-up" size={16} />Naik
        </button>
        <button type="button" disabled={!canDown} onClick={() => onMove(id, 1)} className={act}>
          <Icon name="chevron-down" size={16} />Turun
        </button>
      </div>
      {canStack && (
        <button type="button" onClick={onStack} className={act + ' mt-2.5 w-full'}>
          <Icon name="copy" size={16} />Tumpuk dengan…
        </button>
      )}
      <button type="button" onClick={() => onHide(id)}
              className="mt-2.5 inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-[color-mix(in_srgb,var(--neg)_12%,var(--surface))] px-3 text-[14px] font-bold text-[var(--neg)]">
        <Icon name="eye-off" size={16} />Sembunyikan dari Ringkasan
      </button>
    </section>
  )
}

/* Panel bawah untuk tumpukan yang dipilih: isinya, posisi, tambah kartu, dan pisahkan. `ids` = anggota yang tampil. */
export function StackPanel({ ids, canUp, canDown, canAdd, onMove, onAdd, onLeave, onSplit, onClose }) {
  const act = 'inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-[var(--chip2)] px-3 text-[14px] font-bold text-ink disabled:cursor-default disabled:opacity-40'
  return (
    <section role="dialog" aria-label="Atur tumpukan"
             className="fixed inset-x-0 bottom-0 z-[42] mx-auto max-h-[78vh] w-full max-w-[1100px] overflow-y-auto rounded-t-[32px] lg:left-[272px] lg:max-w-[720px] lg:rounded-b-[32px] lg:bottom-4 bg-white px-4 pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))] pt-2.5 shadow-[0_-8px_32px_rgba(0,0,0,.18)]">
      <div aria-hidden="true" className="mx-auto h-1 w-9 rounded-full bg-muted/30" />
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-[20px] font-extrabold leading-tight">Tumpukan</h2>
          <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-muted">{ids.length} kartu, digeser berganti di satu tempat</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup pengaturan tumpukan"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip2)] text-ink">
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="mb-2 mt-4 text-[12px] font-bold text-muted">Isi tumpukan</div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ids.map((id) => (
          <li key={id} className="flex min-h-12 items-center gap-2 rounded-[16px] bg-[var(--chip2)] pl-3.5 pr-1.5">
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{WIDGETS[id].label}</span>
            <button type="button" onClick={() => onLeave(id)} aria-label={`Keluarkan ${WIDGETS[id].label} dari tumpukan`}
                    className="min-h-11 cursor-pointer rounded-xl px-3 text-[12.5px] font-bold text-muted">
              Keluarkan
            </button>
          </li>
        ))}
      </ul>
      {canAdd && (
        <button type="button" onClick={onAdd} className={act + ' mt-2 w-full'}>
          <Icon name="plus" size={16} />Tambah kartu
        </button>
      )}

      <div className="mb-2 mt-4 text-[12px] font-bold text-muted">Posisi</div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={!canUp} onClick={() => onMove(ids[0], -1)} className={act}>
          <Icon name="chevron-up" size={16} />Naik
        </button>
        <button type="button" disabled={!canDown} onClick={() => onMove(ids[0], 1)} className={act}>
          <Icon name="chevron-down" size={16} />Turun
        </button>
      </div>
      <button type="button" onClick={onSplit} className={act + ' mt-2.5 w-full'}>
        Pisahkan tumpukan
      </button>
    </section>
  )
}

/* Lembar pilih widget untuk ditumpuk. `candidates` sudah disaring (`stackCandidates`): seukuran dan bebas. */
export function StackSheet({ candidates, adding = false, onConfirm, onClose }) {
  const [picked, setPicked] = useState([])
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  return (
    <Sheet title={adding ? 'Tambah ke tumpukan' : 'Tumpuk dengan'} centered onClose={onClose}>
      {(close) => (
        <>
          <p className="m-0 -mt-1 mb-3 text-center text-[12.5px] leading-snug text-muted">
            Hanya widget seukuran yang muncul. Pilih satu atau lebih.
          </p>
          <div className="flex flex-col gap-2">
            {candidates.map((id) => {
              const on = picked.includes(id)
              return (
                <button key={id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(id)}
                        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[18px] bg-[var(--surface)] px-3.5 text-left">
                  <span aria-hidden="true"
                        className={'grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 '
                          + (on ? 'border-transparent bg-[var(--wgt-ink)] text-white' : 'border-[color-mix(in_srgb,var(--ink)_30%,transparent)]')}>
                    {on && <Icon name="check" size={13} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{WIDGETS[id].label}</span>
                    <span className="block truncate text-[11.5px] text-muted">{WIDGETS[id].desc}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" disabled={picked.length === 0} onClick={() => { onConfirm(picked); close() }}
                  className={btn + ' mt-4 w-full disabled:opacity-50'}>
            Tumpuk
          </button>
        </>
      )}
    </Sheet>
  )
}

/* Bilah aksi bawah (menggantikan dock selama mode atur): satu kapsul berisi Batal, Atur ulang, Tambah,
   Selesai. Mengikuti Dock kaca: kapsulnya kaca beku yang sama dengan kapsul dock; tanpa itu solid,
   supaya tidak tenggelam di atas widget berwarna. */
export function EditActions({ hiddenCount, canReset, onCancel, onReset, onAdd, onDone }) {
  const glass = useGlassUi()
  const item = 'flex h-[60px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-full text-[11.5px] font-bold disabled:cursor-default disabled:opacity-40 '
  const plain = item + 'text-ink'
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[41] flex justify-center px-3.5 lg:pl-[286px] pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
      <div role="toolbar" aria-label="Atur Ringkasan"
           className={'pointer-events-auto relative flex w-full max-w-[420px] gap-1 rounded-full border p-[7px] '
             + (glass ? 'bulk-glass dock-glass' : 'border-line bg-[var(--surface)] shadow-[0_8px_30px_rgba(15,23,42,.24)]')}>
        <button type="button" onClick={onCancel} className={plain}>
          <Icon name="x" size={18} />Batal
        </button>
        <button type="button" disabled={!canReset} onClick={onReset} className={plain}>
          <Icon name="rotate" size={18} />Atur ulang
        </button>
        <button type="button" disabled={hiddenCount === 0} onClick={onAdd} className={plain}
                aria-label={hiddenCount === 0 ? 'Semua widget terpasang' : 'Tambah widget'}>
          <Icon name="plus" size={18} />Tambah
        </button>
        <button type="button" onClick={onDone} className={item + 'bg-brand-500 text-white'}>
          <Icon name="check" size={18} />Selesai
        </button>
      </div>
    </div>
  )
}

/* Lembar "Tambah widget": widget asli (data sungguhan) yang belum terpasang. Ukuran dipilih dulu di kartunya. */
export function AddSheet({ ids, layout, renderItem, onAdd, onSize, onClose, fixedSize = false }) {
  const closeRef = useRef(null)
  useEffect(() => {
    if (ids.length !== 0) return
    if (closeRef.current) closeRef.current()
    else onClose()
  }, [ids.length, onClose])
  return (
    <Sheet title="Tambah widget" centered onClose={onClose}>
      {(close) => {
        closeRef.current = close
        return (
          <>
            <p className="m-0 -mt-1 mb-3 text-center text-[12.5px] leading-snug text-muted">
              {fixedSize ? 'Tampilan asli dengan datamu. Pilih widget, lalu tambahkan.' : 'Tampilan asli dengan datamu. Pilih ukuran, lalu tambahkan.'}
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-5">
              {ids.map((id) => {
                const meta = WIDGETS[id]
                if (!meta) return null
                const size = sizeOf(layout, id) ?? meta.def ?? 'full'
                const half = size === 'half'
                return (
                  <div key={id} className={'min-w-0 ' + (half ? '' : 'col-span-2')}>
                    <div inert className={'select-none [&>*]:!mt-0 ' + (half ? 'flex ' : '') + (id === 'terbaru' ? 'max-h-[260px] overflow-hidden' : '')}>
                      {renderItem({ kind: 'widget', id, size })}
                    </div>
                    {meta.sizes && !fixedSize && (
                      <div role="radiogroup" aria-label={`Ukuran ${meta.label}`} className="mt-2 flex gap-0.5 rounded-2xl bg-[var(--chip2)] p-[3px]">
                        {meta.sizes.map(([v, text]) => {
                          const on = size === v
                          return (
                            <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(id, v)}
                                    className={'min-h-9 flex-1 cursor-pointer rounded-[13px] px-2 text-[12px] font-bold '
                                      + (on ? 'bg-[var(--surface)] text-brand-600 shadow-sm' : 'text-muted')}>
                              {text}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-bold">{meta.label}</div>
                        <div className="truncate text-[11.5px] text-muted">{meta.desc}</div>
                      </div>
                      <button type="button" onClick={() => onAdd(id)} aria-label={`Tambahkan ${meta.label}`}
                              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[var(--wgt-tint)] px-3.5 text-[13px] font-bold text-[var(--wgt-ink)]">
                        <Icon name="plus" size={13} />Tambah
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )
      }}
    </Sheet>
  )
}
