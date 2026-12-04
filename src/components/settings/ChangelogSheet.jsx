import { BottomSheet } from '../wallet/WalletSheets'
import { parseChangelog, formatDate, inlineParts } from '../../lib/util/changelog'
import changelogRaw from '../../../CHANGELOG.md?raw'

/* Lembar "Catatan perubahan": daftar bersih per build, terbaru di atas.
   Sumbernya CHANGELOG.md (dibundel `?raw`). Build yang sedang dipakai
   diberi lencana "Terpasang". `Release` dipakai juga di modal pembaruan. */
const RELEASES = parseChangelog(changelogRaw)

/* Judul kelompok → label singkat untuk awam. */
const GROUP_LABEL = {
  'Fitur baru': 'Baru',
  Peningkatan: 'Lebih baik',
  Perbaikan: 'Diperbaiki',
  Dihapus: 'Dihapus',
}

function Inline({ text }) {
  return inlineParts(text).map((p, i) => {
    if (p.type === 'code') {
      return <code key={i} className="rounded-md bg-[var(--tile)] px-1 py-px font-mono text-[11.5px]">{p.value}</code>
    }
    if (p.type === 'bold') return <strong key={i} className="font-semibold">{p.value}</strong>
    return p.value
  })
}

export function Release({ release, current, compact = false }) {
  return (
    <section className={compact ? 'py-3' : 'border-b border-line py-4 last:border-b-0'}>
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="m-0 flex flex-wrap items-center gap-2 text-[15px] font-bold tracking-tight">
          <span>v{release.version}</span>
          {current && (
            <span className="rounded-full bg-brand-100 px-2 py-[2px] text-[10px] font-bold text-brand-600">
              Terpasang
            </span>
          )}
        </h3>
        {release.date && (
          <time dateTime={release.date} className="shrink-0 text-[12px] text-muted">
            {formatDate(release.date)}
          </time>
        )}
      </header>
      {release.groups.map((g, gi) => (
        <div key={gi} className={compact ? 'mt-2' : 'mt-2.5'}>
          {g.title && (
            <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-muted">
              {GROUP_LABEL[g.title] ?? g.title}
            </p>
          )}
          <ul className="m-0 mt-1 list-none space-y-1.5 p-0">
            {g.items.map((it, ii) => (
              <li key={ii} className="flex gap-2 text-[13.5px] leading-snug text-ink">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500/70" />
                <span className="min-w-0"><Inline text={it} /></span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

export default function ChangelogSheet({ onClose, closing }) {
  return (
    <BottomSheet label="Catatan perubahan" onClose={onClose} closing={closing}>
      <div className="mb-1 text-center">
        <h2 className="m-0 text-[18px] font-bold tracking-tight">Apa yang baru</h2>
        <p className="m-0 mt-1 text-[12.5px] text-muted">Build yang terpasang: v{__APP_VERSION__}</p>
      </div>
      {RELEASES.length === 0
        ? <p className="mt-8 text-center text-[13px] text-muted">Belum ada catatan.</p>
        : (
          <div className="mt-2">
            {RELEASES.map((r) => (
              <Release key={r.version} release={r} current={r.version === __APP_VERSION__} />
            ))}
          </div>
        )}
    </BottomSheet>
  )
}
