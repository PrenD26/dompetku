/* Dua pilihan membuat tabungan berdampingan: tujuan pribadi dan tabungan bersama. Dipakai di lembar tombol +
   dan di kartu kosong halaman Tabungan. Gabung pakai kode ada di dalam form tabungan bersama (tab Gabung kode).
   Pilihan bersama hanya tampil bila callback-nya ada (butuh internet); tanpa itu kartu pribadi selebar penuh.
   `guide` memasang penanda tur Guide di pilihan pertama. */
const OPT = 'flex min-w-0 cursor-pointer flex-col items-center gap-2.5 rounded-box bg-[var(--chip)] px-2 pb-3.5 pt-2 text-center transition-transform duration-100 active:scale-[0.97]'
/* Warna ilustrasi ikut aksen dan tema. */
const ART = 'block aspect-[140/92] max-h-28 w-full rounded-tile bg-[var(--chip2)] [--seni:var(--a500)] [.dark_&]:[--seni:var(--atd)]'
const BADAN = {
  fill: 'color-mix(in srgb, var(--seni) 18%, var(--surface))',
  stroke: 'var(--seni)', strokeWidth: 2.5, strokeLinejoin: 'round',
}
const KOIN = '#F0BE30'

/* Siluet orang: kepala di atas bahu, alasnya di garis y = 80. */
function Orang({ x, r = 11, lebar = 18, y = 48 }) {
  const bahu = y + r + 2
  return (
    <g style={BADAN}>
      <circle cx={x} cy={y} r={r} />
      <path d={`M${x - lebar} 80C${x - lebar} ${bahu + 6} ${x - lebar * 0.55} ${bahu} ${x} ${bahu}S${x + lebar} ${bahu + 6} ${x + lebar} 80Z`} />
    </g>
  )
}

/* Toples berisi koin, satu koin sedang masuk. */
function Toples({ x }) {
  return (
    <g transform={`translate(${x} 49)`}>
      <circle cy="-22" r="7" fill={KOIN} />
      <rect x="-1.5" y="-26" width="3" height="8" rx="1.5" fill="#8A6A00" />
      <rect x="-16" y="-11" width="32" height="8" rx="3" fill="var(--seni)" />
      <rect x="-21" y="-2" width="42" height="33" rx="11" style={BADAN} />
      <g fill={KOIN}>
        {[[-15, 22], [-15, 16], [1, 22], [1, 16], [1, 10]].map(([cx, cy]) => (
          <rect key={`${cx} ${cy}`} x={cx} y={cy} width="14" height="5" rx="2.5" />
        ))}
      </g>
      <rect x="-15" y="3" width="4" height="9" rx="2" fill="var(--seni)" opacity=".45" />
    </g>
  )
}

function Seni({ bersama = false }) {
  return (
    <svg viewBox="0 0 140 92" className={ART} aria-hidden="true" focusable="false">
      {bersama
        ? <><Orang x={23} /><Toples x={70} /><Orang x={117} /></>
        : <><Orang x={40} y={41} r={13} lebar={22} /><Toples x={100} /></>}
      <rect x="6" y="80" width="128" height="2" rx="1" fill="var(--seni)" opacity=".25" />
    </svg>
  )
}

export default function SavingsOptions({ onPersonal, onShared, guide = false }) {
  return (
    <div className={'grid gap-2.5 ' + (onShared ? 'grid-cols-2' : 'grid-cols-1')}>
      <button type="button" className={OPT} onClick={onPersonal} data-guide={guide ? 'tujuan-tambah' : undefined}>
        <Seni />
        <span className="text-[14px] font-bold leading-tight">Tujuan pribadi</span>
      </button>
      {onShared && (
        <button type="button" className={OPT} onClick={onShared}>
          <Seni bersama />
          <span className="text-[14px] font-bold leading-tight">Tabungan bersama</span>
        </button>
      )}
    </div>
  )
}
