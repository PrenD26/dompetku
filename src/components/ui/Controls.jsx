import Icon from './Icon'
import IconTile from './IconTile'

export function Group({ title, desc, children }) {
  return (
    <section className="mt-3 rounded-card border border-line bg-white p-4">
      {title && <h3 className="m-0 text-sm font-bold">{title}</h3>}
      {desc && <p className="mb-0 mt-0.5 text-xs text-muted">{desc}</p>}
      {children}
    </section>
  )
}

/* Grup gaya daftar: satu permukaan membulat besar, label kecil di atas.
   `inset` dipakai di dalam sheet (Kelola); halaman penuh (Profil) tanpa `inset`.
   Pemisah antar baris digambar oleh `Row` (lihat `sep`), bukan `divide-y`. */
export function Section({ label, children, className = '', inset = false }) {
  return (
    <section className={'mt-5 ' + className}>
      {label && (
        <h2 className="mb-2 px-2 text-[13px] font-semibold text-muted">{label}</h2>
      )}
      {/* `inset`: kartu bersarang di dalam sheet putih; latarnya `--base` supaya
          tepinya terbaca (gaya "inset grouped" iOS). Tanpa `inset`: permukaan kartu biasa. */}
      <div className={'overflow-hidden rounded-card border border-line ' + (inset ? 'bg-[var(--inset)]' : 'bg-white')}>{children}</div>
    </section>
  )
}

/* Warna kotak ikon `Row`. `accent` mengikuti warna aksen pilihan pengguna; sisanya tetap,
   supaya daftar tetap berwarna-warni seperti Pengaturan One UI.
   Ikon menu/pengaturan sebaiknya SELALU memakai warna tetap (isi `tint`
   secara eksplisit) agar warnanya tidak ikut berubah saat aksen diganti.
   Definisi warnanya ada di lib/tints.js (diekspor ulang di sini agar impor lama tetap jalan). */
export { TINTS } from '../../lib/view/tints'

/* Satu baris pengaturan. `stack` menaruh kontrol di bawah label (untuk kontrol lebar).
   `center` memusatkan judul tanpa ikon/panah (untuk aksi tunggal seperti "Keluar").
   `tint` memilih warna kotak ikon (kunci `TINTS`); `danger` selalu merah. */
export function Row({ icon, tint = 'slate', title, desc, value, badge, onClick, trailing, children, stack = false, danger = false, disabled = false, center = false }) {
  const Tag = onClick ? 'button' : 'div'
  /* Pemisah digambar dari baris itu sendiri supaya bisa dimulai setelah ikon (64px),
     bukan dari tepi kartu. Baris pertama tidak punya pemisah. */
  const sep = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
    + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line '
    + '[&:not(:first-child)]:before:left-4' /* kiri = kanan (16px), simetris */
  return (
    <Tag
      {...(onClick ? { type: 'button', disabled } : {})}
      onClick={onClick}
      className={'relative flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left ' + sep + ' '
        + (onClick ? 'cursor-pointer ' : '')
        + (disabled ? 'opacity-50 ' : '')
        + (stack ? 'flex-wrap ' : '')}>
      {icon && (
        <IconTile icon={icon} tint={danger ? 'red' : tint} size={34} />
      )}
      <span className={'min-w-0 flex-1 ' + (center ? 'text-center' : '')}>
        <span className={'block truncate text-[15px] font-semibold ' + (danger ? 'text-neg' : '')}>{title}</span>
        {desc && <span className="mt-px block text-[12px] leading-snug text-muted">{desc}</span>}
        {stack && <span className="mt-2 block w-full">{children ?? trailing}</span>}
      </span>
      {!stack && value && <span className="shrink-0 text-[13px] text-muted">{value}</span>}
      {!stack && badge}
      {!stack && trailing}
      {onClick && !stack && !center && <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />}
    </Tag>
  )
}

export function SettingRow({ title, desc, stack = false, children }) {
  return (
    <div className={'py-3 ' + (stack ? '' : 'flex items-center justify-between gap-3')}>
      <div className="min-w-0">
        <div className="text-sm font-bold">{title}</div>
        {desc && <div className="text-xs text-muted">{desc}</div>}
      </div>
      <div className={stack ? 'mt-2' : 'shrink-0'}>{children}</div>
    </div>
  )
}

// Satu ukuran untuk semua kontrol geser: ubah H di sini untuk memperbesar/memperkecil keduanya
const H = 30
const P = 3
const B = 1
const TH = H - 2 * (P + B)
const SW = 56

export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
            className={'relative shrink-0 cursor-pointer rounded-full border border-line transition-colors '
              + (checked ? 'bg-brand-500' : 'bg-brand-100')}
            style={{ width: SW, height: H }}>
      <span className="absolute rounded-full bg-white shadow-md transition-transform duration-300"
            style={{ left: P, top: P, width: TH, height: TH, transform: `translateX(${checked ? SW - 2 * (P + B) - TH : 0}px)` }} />
    </button>
  )
}

export function Segmented({ value, onChange, options }) {
  return (
    <div role="radiogroup" className="grid gap-1 rounded-2xl border border-line bg-brand-100 p-1"
         style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={o.k} type="button" role="radio" aria-checked={value === o.k} disabled={o.disabled}
                onClick={() => onChange?.(o.k)}
                className={'rounded-xl px-2 py-2 text-[13px] font-bold '
                  + (value === o.k ? 'bg-brand-500 text-white shadow-sm' : 'text-brand-600')
                  + (o.disabled ? ' cursor-not-allowed opacity-45' : ' cursor-pointer')}>
          {o.label}{o.disabled && <span className="ml-1 text-[10px] font-semibold">segera</span>}
        </button>
      ))}
    </div>
  )
}