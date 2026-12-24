import { SENI, WARNA } from '../../lib/finance/kategoriSeni'

const bentuk = (baris, i) => {
  const [jenis, w, ...sisa] = baris.split(' ')
  const warna = WARNA[w]
  const garis = (tebal) => ({ fill: 'none', stroke: warna, strokeWidth: tebal, strokeLinecap: 'round', strokeLinejoin: 'round' })
  if (jenis === 'p') return <path key={i} fill={warna} d={sisa.join(' ')} />
  if (jenis === 's') return <path key={i} {...garis(sisa[0])} d={sisa.slice(1).join(' ')} />
  if (jenis === 'c') return <circle key={i} fill={warna} cx={sisa[0]} cy={sisa[1]} r={sisa[2]} />
  if (jenis === 'o') return <circle key={i} {...garis(sisa[0])} cx={sisa[1]} cy={sisa[2]} r={sisa[3]} />
  return <rect key={i} fill={warna} x={sisa[0]} y={sisa[1]} width={sisa[2]} height={sisa[3]} rx={sisa[4]} />
}

/* Ikon kategori berwarna. Kunci tanpa gambar → null. */
export default function CatArt({ name, size = 24, className = '' }) {
  if (!SENI[name]) return null
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"
         className={'block shrink-0 ' + className}>
      {SENI[name].split(';').map(bentuk)}
    </svg>
  )
}
