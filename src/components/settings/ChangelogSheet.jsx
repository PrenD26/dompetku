import { useState } from 'react'
import { BottomSheet } from '../wallet/WalletSheets'
import Icon from '../ui/Icon'
import Collapse from '../ui/Collapse'
import { Roket } from './Ilustrasi'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { checkForUpdate, requestUpdateModal, useUpdateStatus } from '../../lib/view/pwa'
import { afterBack } from '../../lib/view/history'
import { parseChangelog, formatDate, inlineParts, mergeGroups } from '../../lib/util/changelog'
import changelogRaw from '../../../CHANGELOG.md?raw'

/* Lembar "Pembaruan & catatan": status pembaruan aplikasi (hanya bila `withUpdate`, yaitu dari
   Pengaturan) di atas daftar bersih catatan perubahan per versi, terbaru di atas.
   Modal pembaruan memakai lembar ini tanpa `withUpdate`: tombolnya sudah ada di modal itu.
   Sumbernya CHANGELOG.md (dibundel `?raw`). Tiga versi terbaru terbuka, sisanya
   di balik "Tampilkan versi lama". Versi yang sedang dipakai diberi lencana
   "Terpasang". Kelompok dilebur jadi Baru, Diperbaiki, Dihapus (`mergeGroups`).
   `Release` dipakai juga di modal pembaruan. */
const RELEASES = parseChangelog(changelogRaw)
const OPEN_COUNT = 3

/* Teks status di kartu pembaruan; kuncinya status dari lib/view/pwa.js. */
const UPDATE_TEXT = {
  idle: 'Cek apakah ada versi baru.',
  checking: 'Memeriksa…',
  available: 'Versi baru siap dipasang.',
  installing: 'Memasang…',
  latest: 'Kamu sudah memakai versi terbaru.',
  offline: 'Perlu internet untuk memeriksa.',
  unsupported: 'Pembaruan tidak tersedia di sini.',
}

function UpdateCard({ onClose }) {
  const status = useUpdateStatus()
  const ready = status === 'available'
  const busy = status === 'checking' || status === 'installing'
  return (
    <div className="mt-3 rounded-card border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[15px] font-bold">Versi v{__APP_VERSION__}</div>
          <div className="mt-px text-[12.5px] text-muted" aria-live="polite">{UPDATE_TEXT[status] ?? UPDATE_TEXT.idle}</div>
        </div>
        <button type="button" disabled={busy} className={(ready ? pillBtn : pillBtn2) + ' shrink-0'}
                onClick={() => {
                  /* Modal pembaruan ada di atas panel; tutup lembar ini dulu dan tunggu back-nya
                     selesai sebelum mendorong lapisan modal supaya tidak bertumpuk. */
                  if (ready) { afterBack(requestUpdateModal); onClose() } else checkForUpdate()
                }}>
          {ready ? 'Perbarui' : status === 'latest' ? 'Periksa lagi' : 'Periksa'}
        </button>
      </div>
    </div>
  )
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

/** `head={false}` menyembunyikan baris versi + tanggal (modal pembaruan yang hanya satu versi). */
export function Release({ release, current, compact = false, head = true, delay = 0 }) {
  return (
    <section className={compact ? 'border-t border-line py-3 first:border-t-0' : 'art-naik relative mb-3 ml-6 rounded-card border border-line bg-white p-4'}
             style={compact ? undefined : { animationDelay: `${delay}ms` }}>
      {!compact && <span aria-hidden="true" className="absolute -left-[22px] top-[22px] h-3 w-3 rounded-full bg-brand-600" />}
      {head && (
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
      )}
      {mergeGroups(release.groups).map((g, gi) => (
        <div key={gi} className={head ? 'mt-2.5' : gi ? 'mt-2.5' : ''}>
          {g.title && (
            <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-muted">{g.title}</p>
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

export default function ChangelogSheet({ onClose, closing, layer, withUpdate = false }) {
  const [all, setAll] = useState(false)
  const shown = RELEASES.slice(0, OPEN_COUNT)
  const rest = RELEASES.slice(OPEN_COUNT)
  const hidden = rest.length
  return (
    <BottomSheet label={withUpdate ? 'Pembaruan dan catatan perubahan' : 'Catatan perubahan'} onClose={onClose} closing={closing} layer={layer}>
      <div className="flex items-center justify-between gap-3 rounded-[28px] bg-brand-600 px-5 py-4 text-white">
        <div className="min-w-0">
          <h2 className="m-0 text-[22px] font-extrabold leading-tight tracking-tight">Yang baru<br />di Avara</h2>
          <p className="m-0 mt-2 text-[12.5px]">Terpasang: v{__APP_VERSION__}</p>
        </div>
        <Roket />
      </div>
      {withUpdate && <UpdateCard onClose={onClose} />}
      {RELEASES.length === 0
        ? <p className="mt-8 text-center text-[13px] text-muted">Belum ada catatan.</p>
        : (
          <div className="mt-3">
            {/* Garis waktu hanya membungkus kartu versi, supaya tidak melintasi tombol di bawahnya. */}
            <div className="relative">
            <span aria-hidden="true" className="absolute bottom-3 left-[7px] top-6 w-0.5 bg-brand-100" />
            {shown.map((r, i) => (
              <Release key={r.version} release={r} current={r.version === __APP_VERSION__} delay={100 + i * 120} />
            ))}
            <Collapse open={all}>
              {rest.map((r) => (
                <Release key={r.version} release={r} current={r.version === __APP_VERSION__} />
              ))}
            </Collapse>
            </div>
            {hidden > 0 && (
              <button type="button" className={pillBtn2 + ' mt-4 w-full'} aria-expanded={all} onClick={() => setAll((v) => !v)}>
                {all ? 'Sembunyikan versi lama' : 'Tampilkan versi lama'}
                <Icon name={all ? 'chevron-up' : 'chevron-down'} size={18} />
              </button>
            )}
          </div>
        )}
    </BottomSheet>
  )
}
