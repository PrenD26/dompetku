import { rupiah } from '../../lib/util/format'
import { card } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import { topMover, withChange } from '../../lib/finance/kategori'
import { LINE_REST, LINE_STYLES } from '../budget/CategoryLines'
import Donut from './Donut'
import { label } from './format'
import ChangeChip from './ChangeChip'

/* Kartu "Per kategori" di tab Analisis: grafik multi-garis (lima kategori
   terbesar + "Lainnya") dan daftar bulan terpilih yang sekaligus jadi legenda
   garisnya. Ketuk baris = sorot garisnya; ketuk lagi = buka rincian kategori.
   Di scope modul, BUKAN di dalam `Riwayat`: komponen yang dideklarasikan di
   dalam render punya identitas baru setiap render, jadi React me-remount
   seluruh kartu tiap ganti bulan/filter. */
/* Daftar item SegTabs dibuat sekali di scope modul: kalau dibuat di dalam render, identitas
   array-nya berubah tiap render dan efek pengukuran pil (ResizeObserver) ikut dibongkar-pasang. */
const CAT_KIND_ITEMS = [{ key: 'pengeluaran', label: 'Keluar' }, { key: 'pemasukan', label: 'Masuk' }]
const MODE_ITEMS = [{ key: 'kategori', label: 'Kategori' }, { key: 'grup', label: 'Grup' }]
export default function CategoryCard({ kind, lines, month, total, prev, prevMap = {}, catName = {}, grup = false, canGrup = false, onGrup, onKind, onPick, onAll }) {
  const { months, series } = lines
  const sel = months.indexOf(month)
  const at = sel >= 0 ? sel : months.length - 1
  const styled = series.map((sr, i) => ({
    ...sr,
    name: sr.rest ? 'Lainnya' : (catName[sr.key] ?? (grup ? 'Tanpa grup' : 'Tanpa kategori')),
    style: sr.rest ? LINE_REST : LINE_STYLES[i % LINE_STYLES.length],
  }))
  const cur = styled.map((sr) => ({ ...sr, total: sr.values[at] ?? 0 }))
  /* Penanda naik/turun hanya untuk kategori sungguhan; "Lainnya" gabungan
     beberapa kategori, jadi tidak punya pembanding sendiri. */
  const main = withChange(cur.filter((r) => !r.rest).sort((a, b) => b.total - a.total), prevMap, prev ?? 0)
  const rows = [...main, ...cur.filter((r) => r.rest)]
  const mover = topMover(main)
  const delta = total - (prev ?? 0)
  const up = delta > 0
  /* Warna mengikuti makna, bukan arah panah: pengeluaran naik = merah. */
  const good = kind === 'pengeluaran' ? delta < 0 : delta > 0
  const noun = kind === 'pengeluaran' ? 'keluar' : 'masuk'
  const sumRows = rows.reduce((t, r) => t + r.total, 0)
  const restRow = rows.find((r) => r.rest)
  const restPct = restRow && total > 0 ? Math.round((restRow.total / total) * 100) : 0
  const slices = rows.filter((r) => r.total > 0).map((r) => ({ key: r.key, color: r.style.color, value: r.total }))
  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-extrabold leading-tight">{grup ? 'Per grup' : 'Per kategori'}</h2>
        <SegTabs fill={false} className="shrink-0" role="group" label="Jenis statistik" value={kind} onChange={onKind}
                 itemClass="h-8 text-[13px]" items={CAT_KIND_ITEMS} />
      </div>
      {canGrup && (
        <SegTabs className="mt-3" role="group" label="Tampilan kartu" value={grup ? 'grup' : 'kategori'}
                 onChange={(k) => onGrup(k === 'grup')} itemClass="h-8 text-[13px]" items={MODE_ITEMS} />
      )}
      {series.length === 0 || sumRows === 0 ? (
        <p className="m-0 mt-4 text-sm text-muted">Belum ada data untuk ditampilkan.</p>
      ) : (
        <>
          <Donut slices={slices} total={total} label={'Total ' + noun}
                 ariaLabel={`${label(month)}, total ${noun} per kategori: `
                   + rows.map((r) => `${r.name} ${total > 0 ? Math.round((r.total / total) * 100) : 0} persen`).join(', ')} />
          <div className="mt-4 flex justify-center" data-cat-total>
            {prev > 0 && (delta === 0 ? (
              <span className="rounded-full bg-[var(--chip2)] px-3.5 py-2 text-[13px] font-semibold text-muted">Sama dengan bulan lalu</span>
            ) : (
              <span className={'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold ' + (good ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg')}>
                <Icon name={up ? 'trend-up' : 'trend-down'} size={12} />
                {Math.abs((delta / prev) * 100).toFixed(1).replace('.', ',')}% {up ? 'naik' : 'turun'} dari bulan lalu
              </span>
            ))}
          </div>
          <div className="mt-4 border-t border-line">
            {rows.map((r, i) => {
              const pct = total > 0 ? Math.round((r.total / total) * 100) : 0
              const body = (
                <>
                  <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.style.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold leading-tight">{r.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
                      <span className="tabular-nums">{pct}%</span>
                      {r.rest ? <span>· {r.count} kategori</span> : <ChangeChip change={r.change} k={kind} />}
                    </span>
                  </span>
                  <b className="shrink-0 text-[15px] tabular-nums">{rupiah(r.total)}</b>
                </>
              )
              const cls = 'flex w-full items-center gap-3.5 py-3.5 text-left ' + (i > 0 ? 'border-t border-line' : '')
              /* Baris kategori sungguhan membuka rincian transaksinya; "Lainnya" gabungan, jadi tidak. */
              return r.rest || grup
                ? <div key={r.key} className={cls}>{body}</div>
                : (
                  <button key={r.key} type="button" className={cls + ' cursor-pointer'}
                          onClick={() => onPick({ kind, category_id: r.category_id, name: r.name })}>
                    {body}
                  </button>
                )
            })}
          </div>
          {!grup && restRow && restPct >= 25 && restRow.count >= 3 && (
            <p className="m-0 mt-1.5 border-t border-line pt-3 text-[12px] leading-snug text-muted">
              <b className="text-ink">Lainnya</b> sudah {restPct}% dari {noun}, gabungan {restRow.count} kategori kecil.
              Merapikan atau menggabung kategori yang mirip di Kekayaan membuat grafik ini lebih jelas.
            </p>
          )}
          {mover && (
            <p className="m-0 mt-1.5 border-t border-line pt-3 text-[12px] leading-snug text-muted">
              {mover.change.type === 'new'
                ? <>Baru bulan ini: <b className="text-ink">{mover.name}</b> {rupiah(mover.total)}</>
                : <><b className="text-ink">{mover.name}</b> paling berubah: {mover.change.type === 'up' ? 'naik' : 'turun'} {rupiah(Math.abs(mover.change.diff))} dari bulan lalu</>}
            </p>
          )}
          <button type="button" onClick={onAll}
                  className="mt-1 flex min-h-12 w-full cursor-pointer items-center justify-between border-t border-line text-[14px] font-bold text-brand-600 lg:hidden">
            Lihat semua transaksi bulan ini
            <Icon name="chevron-right" size={18} />
          </button>
        </>
      )}
    </section>
  )
}
