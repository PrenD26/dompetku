import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { saveOp } from '../../lib/data/offline'
import { btn, btn2, label } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import { SOURCE_LABEL, today, unitLabel } from '../../lib/finance/investasi'
import MoneyInput from '../ui/MoneyInput'

export default function PriceUpdate({ userId, items, onSaved, onClose, onAuto, canAuto, refreshing }) {
  const [vals, setVals] = useState(() => Object.fromEntries(items.map((h) => [h.id, String(h.price)])))
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const changed = items.filter((h) => vals[h.id] && Number(vals[h.id]) !== h.price)
    if (changed.length === 0) return onClose()
    setBusy(true)
    const stamp = new Date().toISOString()
    let failed = null
    for (const h of changed) {
      const res = await saveOp(userId, 'price', {
        investment_id: h.id,
        current_price: Number(vals[h.id]),
        price_updated_at: today(),
        price_set_at: stamp,
      })
      if (res.error) { failed = res.error; break }
    }
    setBusy(false)
    if (failed) return setError(failed.message)
    onSaved()
  }

  return (
    <form onSubmit={submit}>
      <h3 className="text-lg font-extrabold">Perbarui nilai</h3>
    {canAuto && (
        <button type="button" className={btn2 + ' mt-3 w-full'} disabled={refreshing}
                onClick={async () => { await onAuto(); onClose() }}>
          {refreshing ? 'Mengambil harga...' : 'Ambil harga otomatis'}
        </button>
      )}
      {items.length === 0 && <p className="mt-4 text-sm text-muted">Belum ada aset yang bisa diperbarui.</p>}
      {items.map((h) => (
        <div key={h.id} className="mt-4">
          <div className="text-sm font-bold">{h.name}</div>
          <div className="text-xs text-muted">
            Terakhir {rupiah(h.price)} · {SOURCE_LABEL[h.price_source] ?? 'harga'} · {h.price_updated_at || 'belum diisi'}
          </div>
          <label className={label}>{unitLabel(h.type)}</label>
          <MoneyInput value={vals[h.id]} onChange={(v) => setVals({ ...vals, [h.id]: v })} />
        </div>
      ))}
      <div className="mt-5 flex justify-end gap-2">
        <button className={btn} disabled={busy || items.length === 0}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
        <button type="button" className={btn2} onClick={onClose}>Batal</button>
      </div>
    </form>
  )
}
