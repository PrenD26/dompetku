import { PRIVASI, PRIVASI_DIPERBARUI, PRIVASI_PEMBUKA, KONTAK_TEKS } from '../../lib/legal/privasi'

/* Profil → Kebijakan privasi. Isinya dari lib/legal/privasi.js, sumber yang sama dengan halaman publik
   /privasi.html. Judul halaman sudah dipasang OneHeader di Settings, jadi tidak diulang di sini. */
export default function PrivasiPage() {
  return (
    <article className="mt-2 rounded-card border border-line bg-white p-4">
      <p className="m-0 text-[12px] font-semibold text-muted">Diperbarui {PRIVASI_DIPERBARUI}</p>
      <p className="mb-0 mt-2 text-[13.5px] leading-relaxed">{PRIVASI_PEMBUKA}</p>
      {PRIVASI.map((s) => (
        <section key={s.h} className="mt-5">
          <h2 className="m-0 text-[15px] font-extrabold tracking-tight">{s.h}</h2>
          {s.p.map((t) => (
            <p key={t} className="mb-0 mt-1.5 text-[13.5px] leading-relaxed text-muted">{t}</p>
          ))}
          {s.li && (
            <ul className="mb-0 mt-2 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-muted">
              {s.li.map((t) => <li key={t}>{t}</li>)}
            </ul>
          )}
        </section>
      ))}
      <section className="mt-5">
        <h2 className="m-0 text-[15px] font-extrabold tracking-tight">Kontak</h2>
        <p className="mb-0 mt-1.5 text-[13.5px] leading-relaxed text-muted">{KONTAK_TEKS}</p>
      </section>
    </article>
  )
}
