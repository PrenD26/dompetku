import { useState } from 'react'
import { rupiah, useMasked } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import { clock } from '../../lib/util/dates'
import { saveTransaction } from '../../lib/data/offline'
import { hitungPenyesuaian } from '../../lib/finance/penyesuaian'
import { rencanaCocokSaldo } from '../../lib/finance/cocokSaldo'
import { catatCocok, tundaCocok } from '../../lib/view/cocokSaldo'
import Icon from '../ui/Icon'
import MoneyInput from '../ui/MoneyInput'
import WalletMark from './WalletMark'

/* Cocokkan saldo: seminggu sekali tanyakan saldo asli tiap wallet, lalu rapikan
   selisihnya lewat penyesuaian saldo yang sudah ada (bukan mengubah
   `opening_balance`). Wallet yang kolomnya dikosongkan dilewati; yang angkanya
   sama tidak membuat transaksi. Wallet paylater yang diisi adalah tagihannya. */
const today = () => new Date().toLocaleDateString('en-CA')

export default function CocokSaldo({ userId, accounts = [], categories = [], online = true, onSaved, onClose }) {
  useMasked()
  const [targets, setTargets] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useToastFrom(error, setError)

  const isi = (id, v) => setTargets((t) => ({ ...t, [id]: v }))

  const submit = async () => {
    if (busy) return
    if (!userId) return setError('Sesi belum siap. Coba lagi sebentar.')
    const rencana = rencanaCocokSaldo({ accounts, targets, categories, today: today(), time: clock() })
    if (rencana.errors.length) return setError(rencana.errors[0].error)
    if (!rencana.diisi.length) return setError('Isi dulu saldo asli minimal satu wallet.')
    if (!rencana.payloads.length) {
      catatCocok(userId, today())
      toast('Saldo sudah sama. Tidak ada transaksi baru.', { id: 'saldo', duration: 2500 })
      onSaved?.()
      return
    }
    setBusy(true)
    let queued = false
    for (const payload of rencana.payloads) {
      const res = await saveTransaction(userId, payload)
      if (res.error) {
        setBusy(false)
        const msg = res.error.message || 'Gagal menyimpan'
        return setError(/column|schema cache|sistem|category/i.test(msg) ? 'Jalankan migrasi terbaru dulu' : msg)
      }
      if (res.queued) queued = true
    }
    setBusy(false)
    catatCocok(userId, today())
    toast.success(
      queued ? 'Disimpan di HP, dikirim saat internet kembali.' : `${rencana.payloads.length} wallet disesuaikan`,
      { id: 'saldo', duration: 2500 },
    )
    onSaved?.()
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Cocokkan saldo</h3>
      <p className="mb-0 mt-1 text-[14px] leading-snug text-muted">
        Isi saldo asli tiap wallet. Selisihnya dicatat sebagai transaksi “Penyesuaian saldo” yang tidak dihitung ke anggaran.
      </p>

      {!accounts.length ? (
        <p className="mb-0 mt-4 rounded-card border border-line bg-white p-5 text-center text-sm text-muted">Belum ada wallet.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5">
          {accounts.map((a) => {
            const h = hitungPenyesuaian(a, targets[a.id] ?? '')
            return (
              <div key={a.id} className="rounded-card border border-line bg-white px-4 py-3">
                <div className="flex items-center gap-3">
                  <WalletMark name={a.name} kind={a.kind} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold">{a.name}</div>
                    <div className="text-[12.5px] text-muted">{h.bill ? 'Tagihan' : 'Saldo'} di app {rupiah(h.now)}</div>
                  </div>
                  {h.diff != null && h.diff !== 0 && (
                    <span className={'shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums ' + 'bg-[var(--chip)] text-brand-600'}>
                      {(h.diff > 0 ? '+' : '\u2212') + rupiah(Math.abs(h.diff))}
                    </span>
                  )}
                </div>
                <label className="mt-2.5 flex items-center gap-2 rounded-2xl bg-[var(--inset)] px-3.5">
                  <span className="shrink-0 text-[12.5px] font-semibold text-muted">{h.bill ? 'Tagihan asli' : 'Saldo asli'}</span>
                  <div className="min-w-0 flex-1">
                    <MoneyInput value={targets[a.id] ?? ''} onChange={(v) => isi(a.id, v)} placeholder="kosongkan bila dilewati" />
                  </div>
                </label>
              </div>
            )
          })}
        </div>
      )}

      {!online && (
        <p className="mb-0 mt-3 rounded-xl bg-[var(--inset)] px-3 py-2 text-[12px] text-muted">
          Tanpa internet, penyesuaian masuk antrean dan dikirim otomatis saat online kembali.
        </p>
      )}

      <div className="mt-4 flex gap-2.5">
        <button type="button" onClick={() => { tundaCocok(userId, today()); onClose?.() }}
                className="min-h-12 flex-1 cursor-pointer rounded-full bg-[var(--surface)] text-sm font-bold text-muted">
          Nanti saja
        </button>
        <button type="button" className={pillBtn + ' flex-[1.4] !min-h-12 !text-[15px]'}
                onClick={submit} disabled={busy || !accounts.length}>
          {busy ? 'Menyimpan…' : 'Simpan saldo'}
        </button>
      </div>
      <p className="mb-0 mt-3 flex items-start gap-2 text-[12.5px] leading-snug text-muted">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        <span>Kosongkan wallet yang tidak ingin disesuaikan. Tawaran ini muncul lagi seminggu kemudian.</span>
      </p>
    </div>
  )
}
