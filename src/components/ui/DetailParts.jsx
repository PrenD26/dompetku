import Icon from './Icon'
import { initialsOf, maskedRupiah, useMasked } from '../../lib/util/format'
import { EYEBROW } from './PanelParts'
import { fitFontSize } from '../../lib/util/fit'

/* Potongan tampilan bersama untuk halaman rincian (Total Kekayaan, Total Saldo,
   Arus kas) supaya ketiganya satu bahasa: kartu ringkasan di atas, lalu
   kelompok-kelompok berupa kartu putih berisi baris yang dipisah garis tipis.
   Semua murni tampilan; angka lewat `maskedRupiah`, jadi ikut tersamar saat
   tombol mata di hero ditekan. */

export const SHARE_TONES = ['bg-brand-600', 'bg-brand-400', 'bg-brand-300']
const TONES = SHARE_TONES

/* Kartu ringkasan: label kecil, angka besar, keterangan, lalu isi bebas. */
export function SummaryCard({ eyebrow, value, note, children }) {
  return (
    <section className="mt-3 rounded-card border border-line bg-white p-5">
      <div className={EYEBROW}>{eyebrow}</div>
      {/* Nominal tidak bisa turun baris (spasi tak-terputus setelah "Rp"), jadi
          ukurannya menyesuaikan lebar kartu — lihat lib/util/fit.js. */}
      <div className="[container-type:inline-size]">
        <div className="mt-1 font-extrabold leading-tight tracking-tight tabular-nums"
             style={{ fontSize: fitFontSize(value, { max: '32px' }) }}>{value}</div>
      </div>
      {note && <p className="m-0 mt-1 text-[12px] leading-snug text-muted">{note}</p>}
      {children}
    </section>
  )
}

/* Satu baris di dalam kartu ringkasan: label kiri, nilai kanan. */
export function StatRow({ label, sub, value, tone = '' }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{label}</span>
        {sub && <span className="block text-[11px] text-muted">{sub}</span>}
      </span>
      <b className={'shrink-0 text-right text-[13.5px] tabular-nums ' + tone}>{value}</b>
    </div>
  )
}

/* Bilah komposisi + legenda. `parts`: [{ key, label, value }]. Hanya nilai
   positif yang digambar. Saat angka disamarkan, komposisi juga disamarkan
   (bilah netral, persen jadi titik) — kalau tidak, bilahnya membocorkan
   proporsi yang justru mau disembunyikan. Tingginya tetap, jadi tidak melompat.
   `legend={false}`: hanya bilahnya (pemakai menulis legendanya sendiri, mis. baris
   berisi nominal di hero Total Kekayaan). */
export function ShareBar({ parts, legend = true, className = 'mt-4' }) {
  const masked = useMasked()
  const list = parts.filter((p) => p.value > 0)
  const sum = list.reduce((s, p) => s + p.value, 0)
  if (sum <= 0 || list.length < 2) return null
  const pct = (v) => Math.round((v / sum) * 100)

  return (
    <div className={className}>
      <div role="img" aria-label={masked ? 'Komposisi disembunyikan' : 'Komposisi: ' + list.map((p) => `${p.label} ${pct(p.value)}%`).join(', ')}
           className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-[var(--chip)]">
        {!masked && list.map((p, k) => (
          <span key={p.key} className={'block h-full ' + TONES[k % TONES.length]} style={{ width: `${(p.value / sum) * 100}%` }} />
        ))}
      </div>
      {legend && <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[11.5px] text-muted">
        {list.map((p, k) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={'h-2 w-2 rounded-full ' + (masked ? 'bg-[var(--chip)]' : TONES[k % TONES.length])} />
            {p.label}
            <b className="tabular-nums text-ink">{masked ? '••' : pct(p.value) + '%'}</b>
          </li>
        ))}
      </ul>}
    </div>
  )
}

/* Kelompok: judul kecil + total di kepala, baris-baris di bawahnya. */
export function GroupCard({ title, total, children }) {
  return (
    <section className="mt-4 overflow-hidden rounded-card border border-line bg-white">
      <header className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-3.5">
        <h2 className={'m-0 ' + EYEBROW}>{title}</h2>
        {total != null && <span className="shrink-0 text-[13px] font-extrabold tabular-nums">{maskedRupiah(total)}</span>}
      </header>
      <div className="[&>*+*]:border-t [&>*+*]:border-line">{children}</div>
    </section>
  )
}

export const EmptyNote = ({ children }) => (
  <p className="m-0 px-4 py-3 text-[12.5px] text-muted">{children}</p>
)

export function ListRow({ name, sub, amount, icon, negative = false }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span aria-hidden="true"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--chip)] text-[11px] font-extrabold text-brand-600">
        {icon ? <Icon name={icon} size={16} /> : initialsOf(name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{name}</span>
        {sub && <span className="block truncate text-[11.5px] text-muted">{sub}</span>}
      </span>
      <b className={'shrink-0 text-right text-[13.5px] tabular-nums' + (negative ? ' text-neg' : '')}>
        {negative ? '\u2212' : ''}{maskedRupiah(amount)}
      </b>
    </div>
  )
}
