/* Komponen UI kecil bersama alur impor: langkah, penanda antrean, animasi saldo. */
import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import AnimatedRupiah from '../ui/AnimatedRupiah'

/* Penanda antrean (hanya bila berkas lebih dari satu): "Berkas 2 dari 3" dan, di layar periksa, Lewati. */
export function BatchChip({ i, n, onSkip }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3" data-import-batch>
      <span className="rounded-full bg-brand-100 px-3 py-1 text-[13px] font-extrabold tabular-nums text-brand-600">
        Berkas {i + 1} dari {n}
      </span>
      {onSkip && (
        <button type="button" onClick={onSkip} className="min-h-10 cursor-pointer text-[13px] font-bold text-brand-600">
          Lewati berkas ini
        </button>
      )}
    </div>
  )
}

/* Tiga langkah impor di atas layar membaca, periksa, simpan, dan selesai. `at` = langkah yang sedang
   jalan (0 berkas, 1 periksa, 2 simpan); 3 = semuanya sudah selesai. */
const STEPS = ['Berkas', 'Periksa data', 'Simpan']
export function ImportSteps({ at }) {
  return (
    <ol className="m-0 mt-4 grid list-none grid-cols-3 gap-1.5 p-0" aria-label="Langkah impor">
      {STEPS.map((text, i) => {
        const st = i < at ? 'done' : i === at ? 'now' : 'next'
        return (
          <li key={text} aria-current={st === 'now' ? 'step' : undefined}>
            <div className={'h-1 rounded-full ' + (st === 'next' ? 'bg-line' : 'bg-brand-500')} />
            <div className={'mt-1.5 flex items-center gap-1 text-xs '
              + (st === 'done' ? 'font-bold text-brand-600' : st === 'now' ? 'font-extrabold' : 'font-bold text-muted')}>
              {st === 'done' && <Icon name="check" size={12} />}{text}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* Saldo akhir di layar selesai: mulai dari saldo sebelum impor lalu bergerak ke saldo sesudahnya. */
export function SaldoAfter({ before, after }) {
  const [v, setV] = useState(before)
  useEffect(() => {
    const t = setTimeout(() => setV(after), 450)
    return () => clearTimeout(t)
  }, [after])
  return <AnimatedRupiah value={v} data-saldo-after />
}
