import Icon from './Icon'
import IconTile from './IconTile'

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
   Definisi warnanya ada di lib/view/tints.js. */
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
