/* Lembar "Baris serupa": pilih baris mana yang ikut memakai kategori yang baru dipilih. */
import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { shortDate } from './importHelpers'

export default function ImportSerupa({ rows, ids, source, categories, onApply, onClose }) {
  /* Baris yang kategorinya sudah dipilih sendiri tidak dicentang. */
  const [pilih, setPilih] = useState(() => ids.filter((j) => !rows[j].categoryPicked))
  const nameOf = (id) => categories.find((c) => c.id === id)?.name || 'Tanpa kategori'
  return (
    <div data-serupa>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Baris serupa</h3>
      <p className="mb-0 mt-2 text-[14px] text-muted">{source.note} → {nameOf(source.category_id)}</p>
      <ul className="m-0 mt-2 list-none p-0">
        {ids.map((j) => (
          <li key={j} className="border-b border-line">
            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-1.5">
              <input type="checkbox" className="h-[22px] w-[22px] accent-[var(--a500)]" checked={pilih.includes(j)}
                     onChange={(e) => setPilih((p) => (e.target.checked ? [...p, j] : p.filter((x) => x !== j)))} />
              <span className="min-w-0 flex-1">
                <b className="block text-[15px]">{shortDate(rows[j].date)}</b>
                <span className="block truncate text-[13px] text-muted">{nameOf(rows[j].category_id)}</span>
              </span>
              <b className="shrink-0 text-[15px] tabular-nums">{rows[j].kind === 'pemasukan' ? '+' : '−'}{rupiah(rows[j].amount)}</b>
            </label>
          </li>
        ))}
      </ul>
      {ids.some((j) => rows[j].categoryPicked) && (
        <p className="mb-0 mt-3 text-[12px] text-muted">Baris yang kategorinya kamu pilih sendiri tidak dicentang.</p>
      )}
      <button className={pillBtn + ' mt-4 w-full !min-h-[52px] !text-[16px]'} disabled={!pilih.length} onClick={() => onApply(pilih)}>
        Terapkan ke {pilih.length} baris
      </button>
      <button type="button" className="mt-1 min-h-11 w-full cursor-pointer text-[15px] font-bold text-brand-600" onClick={onClose}>
        Cukup yang tadi
      </button>
    </div>
  )
}
