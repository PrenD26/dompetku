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
   `tint` memilih warna kotak ikon (kunci `TINTS`); `danger` selalu merah.
   `icon` boleh nama ikon Material atau elemen sendiri (mis. `LogoMark`). */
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
      {icon && (typeof icon === 'string'
        ? <IconTile icon={icon} tint={danger ? 'red' : tint} size={34} />
        : <IconTile tint={danger ? 'red' : tint} size={34}>{icon}</IconTile>)}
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

/* Baris dengan kontrol geser (rentang) di bawah judul. `value` = teks nilai di kanan judul,
   `minLabel`/`maxLabel` = penanda di ujung geseran (mis. "A" kecil dan besar).
   `onChange` dipanggil terus selagi digeser (pratinjau di panel), `onCommit` sekali
   saat jari/ tombol dilepas untuk menyimpan nilainya. Gaya geseran ada di index.css
   (`.range-oneui`); `--p` = persen isi untuk trek WebKit. */
const SLIDER_SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line [&:not(:first-child)]:before:left-4'

export function SliderRow({ icon, tint = 'slate', title, value, current, min, max, step = 1, onChange, onCommit, minLabel, maxLabel, dots = 0 }) {
  const pct = ((current - min) / (max - min)) * 100
  return (
    <div className={'relative px-4 py-3 ' + SLIDER_SEP}>
      <div className="flex items-center gap-3">
        {icon && <IconTile icon={icon} tint={tint} size={34} />}
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</span>
        <span className="shrink-0 text-[13px] text-muted tabular-nums">{value}</span>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span aria-hidden="true" className="w-5 shrink-0 text-center text-[12px] font-bold leading-none text-muted">{minLabel}</span>
        <span className="relative flex min-w-0 flex-1">
        <input type="range" aria-label={title} aria-valuetext={String(value)} min={min} max={max} step={step} value={current}
               onChange={(e) => {
                 const v = Number(e.target.value)
                 onChange(v)
               }}
               onPointerUp={onCommit}
               onPointerCancel={onCommit}
               onKeyUp={onCommit}
               onBlur={onCommit}
               className="range-oneui w-full min-w-0" style={{ '--p': pct + '%' }} />
        {/* Titik langkah; yang tertutup tombol geser disembunyikan. Pusat tombol bergerak dari 11px sampai lebar-11px. */}
        {Array.from({ length: dots }, (_, i) => i / (dots - 1)).filter((f) => Math.abs(pct / 100 - f) > 0.06).map((f) => (
          <span key={f} aria-hidden="true" className="pointer-events-none absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-1 ring-brand-300"
                style={{ left: `calc(11px + (100% - 22px) * ${f})` }} />
        ))}
        </span>
        <span aria-hidden="true" className="w-5 shrink-0 text-center text-[20px] font-bold leading-none text-muted">{maxLabel}</span>
      </div>
    </div>
  )
}

// Satu ukuran untuk semua kontrol geser: ubah H di sini untuk memperbesar/memperkecil keduanya
const H = 30
const P = 3
const B = 1
const TH = H - 2 * (P + B)
const SW = 56

export function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => { onChange(!checked) }}
            className={'relative shrink-0 rounded-full border border-line transition-colors '
              + (disabled ? 'cursor-default opacity-40 ' : 'cursor-pointer ')
              + (checked ? 'bg-brand-500' : 'bg-brand-100')}
            style={{ width: SW, height: H }}>
      <span className="absolute rounded-full bg-white shadow-md transition-transform duration-300"
            style={{ left: P, top: P, width: TH, height: TH, transform: `translateX(${checked ? SW - 2 * (P + B) - TH : 0}px)` }} />
    </button>
  )
}
