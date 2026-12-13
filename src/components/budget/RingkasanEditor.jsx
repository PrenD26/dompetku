import { useState } from 'react'
import { Reorder, preloadFeatures, useDragControls } from 'motion/react'
import { btn, btn2 } from '../../lib/view/ui'
import { WIDGETS } from '../../lib/finance/ringkasan'
import { SPRING_LIST } from '../../lib/view/motion'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Potongan antarmuka mode "Atur tampilan" (gaya One UI). Murni tampilan: semua
   keputusan (urutan, ukuran, tumpukan) ada di lib/ringkasan.js, dan state-nya di
   Dashboard. Komponen ini hanya menggambar dan memanggil callback.

   Urutan: seret pegangan (Motion `Reorder`; `touch-action: none` hanya di
   pegangan, jadi halaman tetap bisa digulir). Reorder juga menggulir halaman
   sendiri saat pegangan dibawa ke tepi atas/bawah layar. Tanpa gestur: pegangan
   juga bisa difokus dan digeser dengan panah atas/bawah (pembaca layar, keyboard,
   tangan satu). Sembunyikan: sakelar. Ukuran: segmented per kartu. */

/* Motion memuat kode seret sebagai potongan terpisah. Muat lebih awal supaya
   seretan pertama tidak terlewat saat potongannya belum siap. Gagal memuat
   (mis. offline) tidak boleh menjatuhkan halaman; seret tetap dicoba saat dipakai. */
preloadFeatures().catch(() => {})

/* Pintu masuk, di bawah kartu "Hari ini". Berupa baris teks kecil (bukan tombol
   besar) supaya tidak menambah tinggi Ringkasan secara berarti. */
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

/* Bilah judul mode atur. Sengaja TIDAK menempel (sticky): bilah yang ikut
   menggulir menutupi kartu di bawahnya, padahal justru kartu itu yang sedang
   diurutkan. Dashboard menaruhnya paling atas halaman. Perubahan tersimpan
   otomatis tiap kali diubah; "Simpan" hanya menutup mode atur. */
export function EditBar({ onDone }) {
  return (
    <section aria-label="Atur tampilan" className="mt-5 rounded-card border border-line bg-white p-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[17px] font-extrabold">Atur tampilan</h2>
          <p className="m-0 mt-0.5 text-[12px] leading-snug text-muted">Seret pegangan untuk mengurutkan. Matikan sakelar untuk menyembunyikan kartu.</p>
        </div>
        <button type="button" className={btn + ' shrink-0 !px-4'} onClick={onDone}>
          <Icon name="check" size={16} />Simpan
        </button>
      </div>
    </section>
  )
}

/* Satu baris kartu. `useDragControls` harus dipanggil per baris (hook), jadi
   barisnya komponen sendiri; Reorder.Item tetap yang menggerakkan dan menggeser
   baris lain lewat layout-nya. */
function EditRow({ it, onMove, onSize, onHide, goals, tujuanId, onTujuan }) {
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

  return (
    <Reorder.Item as="li" value={it.id} dragListener={false} dragControls={controls}
                  tabIndex={-1} transition={SPRING_LIST}
                  onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
                  whileDrag={{ scale: 1.02 }}
                  className={'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border bg-white px-4 py-3 '
                    + (dragging ? 'relative z-10 border-brand-400 shadow-xl ring-2 ring-brand-400' : 'border-line')}>
      <button type="button"
              aria-label={`Pindahkan ${meta.label}. Seret, atau pakai tombol panah atas dan bawah`}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return
                controls.start(e)
              }}
              onKeyDown={onKey}
              className="grid h-11 w-6 shrink-0 touch-none select-none cursor-grab place-items-center text-muted active:cursor-grabbing">
        <span aria-hidden="true" className="block h-[27px] w-[18px] opacity-70"
              style={{ backgroundImage: 'radial-gradient(circle, currentColor 1.7px, transparent 2px)', backgroundSize: '9px 9px' }} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold">{meta.label}</div>
        <div className="truncate text-[12px] text-muted">{meta.desc}</div>
      </div>
      <Switch checked onChange={() => onHide(it.id)} label={`Tampilkan ${meta.label}`} />
      {sizes && (
        <div className="w-full pl-9">
          <div role="radiogroup" aria-label={`Ukuran ${meta.label}`}
               className="inline-flex gap-0.5 rounded-2xl bg-[var(--chip2)] p-0.5">
            {sizes.map(([v, text]) => {
              const on = (it.size ?? meta.def) === v
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(it.id, v)}
                        className={'min-h-10 cursor-pointer rounded-xl px-3 text-[12px] font-bold '
                          + (on ? 'bg-white text-brand-600 shadow-sm' : 'text-muted')}>
                  {text}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {it.id === 'tujuan' && goals.length > 1 && (
        <label className="flex w-full items-center gap-2 pl-9 text-[12px] font-semibold text-muted">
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

/* Daftar baris kartu yang bisa diurutkan. `items`: [{ id, size }] berurutan.
   `onReorder` memberi urutan baru + nilai yang digeser; `moveTo` di
   lib/ringkasan.js yang memutuskan hasil akhirnya (widget tersembunyi tetap di
   slotnya). `goals`/`tujuanId`/`onTujuan`: pilihan tujuan untuk widget Tujuan. */
export function EditList({ items, onMoveTo, onMove, onSize, onHide, goals = [], tujuanId = null, onTujuan }) {
  const ids = items.map((it) => it.id)
  return (
    <Reorder.Group as="ul" axis="y" values={ids}
                   onReorder={(next, moved) => {
                     const to = next.indexOf(moved)
                     if (to >= 0) onMoveTo(moved, to)
                   }}
                   className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
      {items.map((it) => (
        <EditRow key={it.id} it={it} onMove={onMove} onSize={onSize} onHide={onHide} goals={goals} tujuanId={tujuanId} onTujuan={onTujuan} />
      ))}
    </Reorder.Group>
  )
}

/* Sakelar tumpukan, di bawah daftar. */
export function EditStack({ stack, stackReady, onStack }) {
  return (
    <section className="mt-4 flex items-center gap-3 rounded-card border border-line bg-white p-4">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold">Tumpuk kartu</div>
        <div className="text-[12px] leading-snug text-muted">
          Kartu berukuran sama (Siklus ini, Hutang, Tujuan) jadi satu kartu yang digeser.
          {stack && !stackReady && ' Butuh minimal dua kartu berukuran sama yang terlihat.'}
        </div>
      </div>
      <Switch checked={stack} onChange={onStack} label="Tumpuk Siklus ini, Hutang, dan Tujuan" />
    </section>
  )
}

/* Kartu yang disembunyikan tetap bisa dikembalikan dari sini. */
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
