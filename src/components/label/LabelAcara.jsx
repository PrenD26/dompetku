import { useMemo, useState } from 'react'
import KelolaHead, { KCARD, KLABEL, CatTile } from '../layout/KelolaHead'
import WalletMark from '../wallet/WalletMark'
import { rekapLabel } from '../../lib/finance/labelAcara'
import { useViewLayer } from '../../lib/view/history'
import { maskedRupiah, useMasked } from '../../lib/util/format'

const tgl = (s) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '')
const rentang = (r) => {
  if (!r.first) return ''
  return r.first === r.last ? tgl(r.first) : `${tgl(r.first)} – ${tgl(r.last)}`
}

/* Label acara (#lebaran, #renovasi): hashtag di catatan transaksi. Menjumlahkan
   pengeluaran lintas kategori tanpa membuat perjalanan. Daftar semua label yang
   pernah dipakai, lalu rincian satu label: total, kategori, wallet, bulan, dan
   daftar transaksinya. */
export default function LabelAcara({ txs = [], categories = [], wallets = [], onClose }) {
  useMasked()
  const daftar = useMemo(() => rekapLabel(txs), [txs])
  const [buka, setBuka] = useState(null)
  const label = buka ? daftar.find((x) => x.label === buka) ?? null : null
  useViewLayer(!!label, () => setBuka(null), 'view')

  const catOf = useMemo(() => new Map((categories || []).map((c) => [c.id, c])), [categories])
  const walOf = useMemo(() => new Map((wallets || []).map((w) => [w.id, w])), [wallets])
  const catName = (id) => catOf.get(id)?.name || 'Tanpa kategori'
  const walName = (id) => walOf.get(id)?.name || 'Tanpa wallet'

  if (label) {
    const kategori = label.categories.slice(0, 6)
    const maksKat = Math.max(1, ...kategori.map((x) => x.total))
    const maksBulan = Math.max(1, ...label.months.map((x) => x.total))
    return (
      <>
        <KelolaHead title={`#${label.label}`} onBack={() => setBuka(null)} />
        <div className="mt-4 flex flex-col gap-3">
          <div className={KCARD + ' px-5 py-4'}>
            <div className="text-[13px] text-muted">Total pengeluaran</div>
            <div className="text-[28px] font-extrabold tracking-tight tabular-nums">{maskedRupiah(label.total)}</div>
            <div className="mt-1 text-[13px] text-muted">
              {label.count} transaksi{rentang(label) ? ` · ${rentang(label)}` : ''}
            </div>
          </div>

          <h3 className={KLABEL}>Per kategori</h3>
          <div className={KCARD + ' flex flex-col gap-3 px-5 py-4'}>
            {kategori.map((k) => {
              const c = catOf.get(k.key)
              return (
                <div key={String(k.key)} className="flex items-center gap-3">
                  <CatTile name={catName(k.key)} icon={c?.icon} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-[14px] font-bold">{catName(k.key)}</span>
                      <span className="shrink-0 text-[14px] font-extrabold tabular-nums">{maskedRupiah(k.total)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--inset)]">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(4, Math.round((k.total / maksKat) * 100))}%` }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <h3 className={KLABEL}>Per wallet</h3>
          <div className={KCARD}>
            {label.wallets.map((w) => {
              const wal = walOf.get(w.key)
              return (
                <div key={String(w.key)} className="flex items-center gap-3 px-5 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                  <WalletMark name={walName(w.key)} kind={wal?.kind} size={34} />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{walName(w.key)}</span>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums">{maskedRupiah(w.total)}</span>
                </div>
              )
            })}
          </div>

          {label.months.length > 1 && (
            <>
              <h3 className={KLABEL}>Per bulan</h3>
              <div className={KCARD + ' flex flex-col gap-3 px-5 py-4'}>
                {label.months.map((m) => (
                  <div key={m.key}>
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="font-semibold">{m.key}</span>
                      <span className="font-bold tabular-nums">{maskedRupiah(m.total)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--inset)]">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(4, Math.round((m.total / maksBulan) * 100))}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className={KLABEL}>Transaksi</h3>
          <div className={KCARD}>
            {label.txs.map((t) => (
              <div key={t.id} className="flex items-start gap-3 px-5 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                <span className="w-12 shrink-0 text-[12px] text-muted">{tgl(String(t.occurred_on || '').slice(0, 10))}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{String(t.note || '').replace(/#[\p{L}\p{N}_-]+/gu, '').trim() || catName(t.category_id)}</span>
                  <span className="block truncate text-[12px] text-muted">{catName(t.category_id)} · {walName(t.account_id)}</span>
                </span>
                <span className="shrink-0 text-[14px] font-extrabold tabular-nums">{maskedRupiah(t.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <KelolaHead title="Label acara" onBack={onClose} />
      {!daftar.length ? (
        <p className={KCARD + ' mt-4 p-6 text-center text-sm text-muted'}>
          Belum ada label. Tulis #lebaran atau #renovasi di catatan transaksi, pengeluarannya akan dijumlahkan di sini.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <p className="m-0 px-2 text-[13px] leading-snug text-muted">
            Pengeluaran bertanda #label di catatan, dijumlahkan lintas kategori. Ketuk satu label untuk rinciannya.
          </p>
          <div className={KCARD}>
            {daftar.map((r) => (
              <button key={r.label} type="button" onClick={() => setBuka(r.label)}
                      className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-500/10 text-[17px] font-extrabold text-brand-600">#</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold">#{r.label}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {r.count} transaksi{rentang(r) ? ` · ${rentang(r)}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[15px] font-extrabold tabular-nums">{maskedRupiah(r.total)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
