import { useEffect, useState } from 'react'
import { Row, Switch } from '../ui/Controls'

/* Pemilih tema gaya One UI: dua pratinjau layar (Terang dan Gelap) bersisian,
   masing-masing dengan label dan tombol radio di bawahnya. Pratinjaunya digambar
   dengan warna TETAP (bukan variabel tema), supaya "Terang" selalu tampak terang
   walau aplikasi sedang gelap, dan sebaliknya.

   Pilihan "Sistem" (mode `auto`) dipindah ke saklar "Ikuti pengaturan sistem" di
   bawah pratinjau. Saat saklar nyala, pratinjau yang ditandai mengikuti tema
   sistem saat ini; mengetuk pratinjau mematikan saklar dan mengunci pilihannya. */
const SCHEMES = {
  light: { label: 'Terang', bg: '#E9EAEE', bar: '#FFFFFF', card: '#FFFFFF', avatar: '#B8BCC4', avatarInk: '#FFFFFF' },
  dark: { label: 'Gelap', bg: '#2B2E34', bar: '#55575D', card: '#55575D', avatar: '#B8BCC4', avatarInk: '#2B2E34' },
}
const GROUPS = [
  ['#3478F6', '#3478F6'],
  ['linear-gradient(135deg,#2FB5D8,#6C4EF2)', '#7A55F0', '#7A55F0', '#E8591A'],
  ['#A5D61E', '#7CCB4C'],
]

function Phone({ s }) {
  /* Tinggi ditentukan isinya (bukan dipaksa), supaya kartu tidak pernah keluar
     dari bingkai: 10 padding + 16 bilah + 3 kartu (31 + 57 + 31) + 16 bilah bawah + 4 celah 5 = 181 px. */
  return (
    <span aria-hidden="true" className="flex w-[82px] flex-col gap-[5px] rounded-[10px] p-[5px]" style={{ background: s.bg }}>
      {/* Kolom Cari: lingkaran kanan = tombol mikrofon (aksen), BUKAN foto profil. */}
      <span className="relative block h-4 rounded-full" style={{ background: s.bar }}>
        <span className="absolute right-[3px] top-[3px] h-2.5 w-2.5 rounded-full" style={{ background: '#3478F6' }} />
      </span>
      {GROUPS.map((dots, i) => (
        <span key={i} className="flex flex-col gap-[5px] rounded-md px-[7px] py-[5px]" style={{ background: s.card }}>
          {dots.map((c, j) => <span key={j} className="block h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />)}
        </span>
      ))}
      {/* Bilah bawah: tiga tab dan, paling kanan, foto profil (tombol Pengaturan). */}
      <span className="flex h-4 items-center justify-between rounded-full px-[6px]" style={{ background: s.bar }}>
        {[0, 1, 2].map((i) => <span key={i} className="block h-1.5 w-3 rounded-full" style={{ background: s.avatar, opacity: 0.55 }} />)}
        <span className="block h-2.5 w-2.5 rounded-full" style={{ background: s.avatar }} />
      </span>
    </span>
  )
}

const systemDark = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches

/* `mode`: 'light' | 'dark' | 'auto'. `onChange(mode)` dipanggil dengan salah satunya. */
export default function ThemeCards({ mode, onChange }) {
  const [sysDark, setSysDark] = useState(systemDark)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return undefined
    const sync = () => setSysDark(mq.matches)
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])
  const auto = mode === 'auto'
  const active = auto ? (sysDark ? 'dark' : 'light') : mode
  return (
    <>
      <div role="radiogroup" aria-label="Mode tampilan" className="grid grid-cols-2 px-4 pb-4 pt-5">
        {Object.entries(SCHEMES).map(([key, s]) => {
          const on = active === key
          return (
            <button key={key} type="button" role="radio" aria-checked={on} onClick={() => onChange(key)}
                    className="flex cursor-pointer flex-col items-center gap-2.5 rounded-xl py-1">
              <Phone s={s} />
              <span className={'text-[15px] ' + (on ? 'font-semibold text-brand-600' : 'text-muted')}>{s.label}</span>
              <span aria-hidden="true"
                    className={'grid h-6 w-6 place-items-center rounded-full border-2 transition-colors ' + (on ? 'border-brand-500' : 'border-muted/60')}>
                <span className={'h-3 w-3 rounded-full bg-brand-500 transition-transform duration-200 ' + (on ? 'scale-100' : 'scale-0')} />
              </span>
            </button>
          )
        })}
      </div>
      <Row title="Ikuti pengaturan sistem" desc="Terang atau gelap otomatis mengikuti perangkat"
           trailing={<Switch checked={auto} label="Ikuti pengaturan sistem" onChange={(v) => onChange(v ? 'auto' : active)} />} />
    </>
  )
}
