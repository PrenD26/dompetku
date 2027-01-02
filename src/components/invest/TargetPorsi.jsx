import { useState } from 'react'
import { createPortal } from 'react-dom'
import { JENIS_PORSI, bersihkanPorsi, hitungPorsi, saranBeli, totalPorsi } from '../../lib/finance/porsi'
import { TYPE_LABEL } from '../../lib/finance/investasi'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { rupiah } from '../../lib/util/format'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { done } from '../../lib/view/toast'
import { card, pillBtn } from '../../lib/view/ui'
import Modal from '../ui/Modal'
import Icon from '../ui/Icon'
import MoneyInput from '../ui/MoneyInput'

/* Kartu "Target porsi" di Portofolio: porsi sekarang dibanding target tiap jenis investasi. */

const pct = (n) => Math.round(n) + '%'

export default function TargetPorsi({ holdings, target, online }) {
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dana, setDana] = useState('')
  const [saranOpen, setSaranOpen] = useState(false)
  const held = useHeldPanel(draft)
  const close = () => { setDraft(null); setError('') }
  useViewLayer(!!draft, close, 'sheet')

  const saved = bersihkanPorsi(target)
  const punya = Object.keys(saved).length > 0
  const { total, rows } = hitungPorsi(holdings, saved)
  const saran = saranBeli(holdings, saved, dana)

  const buka = () => setDraft(Object.fromEntries(JENIS_PORSI.map((k) => [k, saved[k] ? String(saved[k]) : ''])))

  const simpan = async (value) => {
    setBusy(true)
    setError('')
    try {
      await simpanPrefAkun('avara_porsi', () => value)
      close()
      done(value ? 'Target porsi disimpan' : 'Target porsi dihapus')
    } catch (err) {
      setError(err.message || 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const jumlah = draft ? totalPorsi(draft) : 0

  return (
    <>
      <section className={card + ' mt-3 !px-4 !py-3'}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[14px] font-bold">Target porsi</h2>
          <button type="button" onClick={buka} disabled={!online}
                  className="min-h-9 cursor-pointer rounded-full bg-brand-100 px-4 text-[12.5px] font-bold text-brand-600 disabled:opacity-60">
            {punya ? 'Ubah' : 'Atur'}
          </button>
        </div>
        {!punya && <p className="mb-0 mt-1.5 text-[12.5px] leading-relaxed text-muted">Tentukan porsi tiap jenis, lalu lihat mana yang kurang atau lebih.</p>}
        {punya && total === 0 && <p className="mb-0 mt-1.5 text-[12.5px] text-muted">Belum ada aset investasi untuk dibandingkan.</p>}
        {punya && total > 0 && rows.map((r) => (
          <div key={r.k} className="mt-2.5">
            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
              <span className="min-w-0 truncate">
                <b className="font-bold">{TYPE_LABEL[r.k]}</b>
                <span className={'ml-1.5 text-[11.5px] font-semibold tabular-nums ' + (r.status === 'pas' ? 'text-pos' : 'text-muted')}>
                  {r.status === 'pas' ? 'sudah pas' : `${r.status === 'kurang' ? 'kurang' : 'lebih'} ${rupiah(Math.abs(r.diff))}`}
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-muted">{pct(r.actual)} dari {pct(r.target)}</span>
            </div>
            <div className="relative mt-1 h-2 rounded-full bg-[var(--chip)]" aria-hidden="true">
              <i className="block h-full rounded-full" style={{ width: Math.min(100, r.actual) + '%', background: 'var(--wgt-bar-on)' }} />
              <i className="absolute -top-0.5 h-3 w-[2px] rounded-full bg-ink" style={{ left: `calc(${r.target}% - 1px)` }} />
            </div>
          </div>
        ))}
        {punya && totalPorsi(saved) === 100 && (
          <div className="mt-3 border-t border-line pt-1">
            <button type="button" aria-expanded={saranOpen} onClick={() => setSaranOpen((v) => !v)}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 text-left text-[12.5px] font-bold">
              Saran beli bulan ini
              <Icon name="chevron-down" size={16} className={'text-muted transition-transform ' + (saranOpen ? 'rotate-180' : '')} />
            </button>
            {saranOpen && (
              <div className="pb-1">
                <label htmlFor="dana-investasi" className="mb-1.5 block text-[12.5px] text-muted">Mau investasi berapa bulan ini?</label>
                <MoneyInput id="dana-investasi" value={dana} onChange={setDana} placeholder="500.000" />
                {saran.map((s) => (
                  <div key={s.k} className="mt-2 flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="truncate">{TYPE_LABEL[s.k]}</span>
                    <b className="shrink-0 tabular-nums">{rupiah(s.amount)}</b>
                  </div>
                ))}
                {saran.some((s) => s.k === 'saham') && (
                  <p className="mb-0 mt-2 text-[11.5px] text-muted">Saham dibeli per lot, jadi sesuaikan nominalnya.</p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {held.mounted && held.data && createPortal(
        <Modal closing={held.closing} label="Target porsi" onClose={close}>
          <form onSubmit={(e) => { e.preventDefault(); if (jumlah === 100) simpan(bersihkanPorsi(held.data)) }} className="mx-auto w-full max-w-md">
            <h2 className="m-0 text-[20px] font-bold">Target porsi</h2>
            <p className="mb-2 mt-1 text-[12.5px] text-muted">Jumlah semua jenis harus 100%. Aset fisik tidak dihitung.</p>
            {JENIS_PORSI.map((k) => (
              <label key={k} className="flex min-h-13 items-center justify-between gap-3 border-t border-line py-2 first-of-type:border-t-0">
                <span className="text-[14.5px] font-bold">{TYPE_LABEL[k]}</span>
                <span className="flex items-center gap-1.5">
                  <input type="number" inputMode="numeric" min="0" max="100" step="1" placeholder="0" value={held.data[k]}
                         onChange={(e) => { const v = e.target.value; setDraft((d) => d && ({ ...d, [k]: v })) }}
                         className="h-11 w-20 rounded-2xl bg-[var(--inset)] px-3 text-right text-[16px] font-bold tabular-nums text-ink focus:outline-none" />
                  <span className="text-[13px] text-muted">%</span>
                </span>
              </label>
            ))}
            <p role="status" className={'mb-0 mt-3 text-center text-[13px] font-bold ' + (jumlah === 100 ? 'text-pos' : 'text-muted')}>
              Total {jumlah}%
            </p>
            {error && <p role="alert" className="mb-0 mt-2 text-sm text-neg">{error}</p>}
            <button type="submit" className={pillBtn + ' mt-3 !min-h-14 w-full !text-base'} disabled={busy || jumlah !== 100}>
              {busy ? 'Menyimpan...' : 'Simpan target'}
            </button>
            {punya && (
              <button type="button" disabled={busy} onClick={() => simpan(null)}
                      className="mt-1 min-h-11 w-full cursor-pointer text-[13.5px] font-bold text-neg">
                Hapus target
              </button>
            )}
          </form>
        </Modal>,
        document.body,
      )}
    </>
  )
}
