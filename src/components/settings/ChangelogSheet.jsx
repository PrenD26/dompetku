import { BottomSheet } from '../wallet/WalletSheets'
import { EYEBROW } from '../ui/PanelParts'
import { parseChangelog, formatDate, inlineParts } from '../../lib/util/changelog'
import changelogRaw from '../../../CHANGELOG.md?raw'

/* Lembar "Catatan perubahan": satu kartu per build, terbaru di atas, dengan tanggalnya.
   Sumbernya CHANGELOG.md di akar proyek (dibundel lewat `?raw`), jadi catatan yang
   ditulis tiap commit otomatis muncul di sini tanpa menyentuh kode ini. Build yang
   sedang berjalan diberi lencana "Terpasang". Lihat lib/util/changelog.js untuk formatnya.
   `Release` juga dipakai modal pembaruan (layout/UpdatePrompt.jsx). */
const RELEASES = parseChangelog(changelogRaw)

function Inline({ text }) {
  return inlineParts(text).map((p, i) => {
    if (p.type === 'code') {
      return <code key={i} className="rounded-md bg-[var(--tile)] px-1 py-px font-mono text-[11.5px]">{p.value}</code>
    }
    if (p.type === 'bold') return <strong key={i} className="font-bold">{p.value}</strong>
    return p.value
  })
}

export function Release({ release, current }) {
  return (
    <section className="mt-3 rounded-card border border-line bg-white p-4">
      <header className="flex items-center justify-between gap-2">
        <h3 className="m-0 flex items-center gap-2 text-[15px] font-bold">
          Build v{release.version}
          {current && (
            <span className="rounded-full bg-[var(--chip)] px-2 py-[3px] text-[10px] font-bold text-brand-600">Terpasang</span>
          )}
        </h3>
        {release.date && <time dateTime={release.date} className="shrink-0 text-[12px] text-muted">{formatDate(release.date)}</time>}
      </header>
      {release.groups.map((g, gi) => (
        <div key={gi} className="mt-3">
          {g.title && <div className={EYEBROW}>{g.title}</div>}
          <ul className="m-0 mt-1.5 list-disc space-y-1.5 pl-4 text-[13px] leading-snug marker:text-muted">
            {g.items.map((it, ii) => <li key={ii}><Inline text={it} /></li>)}
          </ul>
        </div>
      ))}
    </section>
  )
}

export default function ChangelogSheet({ onClose, closing }) {
  return (
    <BottomSheet label="Catatan perubahan" onClose={onClose} closing={closing}>
      <h2 className="m-0 mb-1 text-center text-[18px] font-semibold">Catatan perubahan</h2>
      <p className="m-0 text-center text-[12px] text-muted">Build v{__APP_VERSION__}</p>
      {RELEASES.length === 0
        ? <p className="mt-6 text-center text-[13px] text-muted">Belum ada catatan perubahan.</p>
        : RELEASES.map((r) => <Release key={r.version} release={r} current={r.version === __APP_VERSION__} />)}
    </BottomSheet>
  )
}
