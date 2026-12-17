import { useState } from 'react'
import { PRIVASI, PRIVASI_DIPERBARUI, PRIVASI_PEMBUKA, KONTAK_TEKS } from '../../lib/legal/privasi'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'
import { Perisai } from './Ilustrasi'

/* Profil → Kebijakan privasi. Isinya dari lib/legal/privasi.js, sumber yang sama dengan halaman publik
   /privasi.html. Judul halaman sudah dipasang OneHeader di Settings, jadi tidak diulang di sini. */
const RINGKAS = [
  ['lock', 'Data dipisah per pengguna'],
  ['download', 'Transaksi bisa diekspor ke CSV'],
  ['trash', 'Data bisa dihapus kapan saja'],
]
const BAGIAN = [...PRIVASI, { h: 'Kontak', p: [KONTAK_TEKS] }]

export default function PrivasiPage() {
  const [buka, setBuka] = useState(0)
  return (
    <article className="mt-2">
      <div className="rounded-[28px] bg-[color-mix(in_srgb,#168A57_14%,var(--surface))] p-4 text-center">
        <Perisai />
        <h2 className="m-0 text-[20px] font-extrabold tracking-tight">Datamu, kendalimu</h2>
        <p className="m-0 mt-1 text-[12px] text-muted">Diperbarui {PRIVASI_DIPERBARUI}</p>
      </div>
      <p className="mb-0 mt-3 px-1 text-[13.5px] leading-relaxed">{PRIVASI_PEMBUKA}</p>
      <ul className="m-0 mt-3 grid list-none grid-cols-3 gap-2 p-0">
        {RINGKAS.map(([ikon, teks], i) => (
          <li key={teks} className="art-naik rounded-card border border-line bg-white px-2 py-3 text-center" style={{ animationDelay: `${150 + i * 130}ms` }}>
            <span className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-2xl bg-brand-100 text-brand-600"><Icon name={ikon} size={20} /></span>
            <span className="block text-[12px] font-bold leading-snug">{teks}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-card border border-line bg-white px-4">
        {BAGIAN.map((s, i) => (
          <section key={s.h} className="border-t border-line first:border-t-0">
            <h2 className="m-0">
              <button type="button" aria-expanded={buka === i} aria-controls={`privasi-${i}`} onClick={() => setBuka(buka === i ? -1 : i)}
                      className="flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent p-0 text-left text-[14px] font-bold text-ink">
                {s.h}
                <Icon name={buka === i ? 'chevron-up' : 'chevron-down'} size={18} />
              </button>
            </h2>
            <Collapse open={buka === i} id={`privasi-${i}`}>
              <div className="pb-4 text-[13.5px] leading-relaxed text-muted">
                {s.p.map((t) => <p key={t} className="m-0 mt-1.5 first:mt-0">{t}</p>)}
                {s.li && (
                  <ul className="mb-0 mt-2 list-disc space-y-1.5 pl-5">
                    {s.li.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </div>
            </Collapse>
          </section>
        ))}
      </div>
    </article>
  )
}
