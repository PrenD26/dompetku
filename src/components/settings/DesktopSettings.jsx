import { useState } from 'react'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { LogoMark } from '../ui/Logo'
import { MENU } from './menu'

/* Pengaturan di laptop: dua panel seperti Windows / tablet Android. Panel kiri menggantikan menu
   samping aplikasi; panel kanan menampilkan halaman yang dipilih.
   Butirnya [halaman, ikon, warna, judul, kata kunci pencarian]. */
const item = (key, words) => [key, MENU[key].icon, MENU[key].tint, MENU[key].title, words]
const GROUPS = [
  [
    item('prefs', 'tema gelap terang amoled warna aksen font huruf ukuran animasi widget suara'),
    item('avara', 'suara asisten kebiasaan kosakata memori'),
    item('lock', 'kunci pin sandi sidik jari kebijakan privasi privacy'),
    item('data', 'backup drive impor ekspor pulihkan hapus'),
  ],
  [
    item('guide', 'guide bantuan tutorial'),
    item('updates', 'versi build changelog update catatan'),
  ],
]

const card = 'rounded-card border border-line bg-white'
const NOTIF = item('notifs', 'notifikasi izin pengingat jatuh tempo pembaruan aplikasi catat cepat')

export default function DesktopSettings({ rootRef, active, title, onSelect, onExit, onBack, name, email, avatar, updateReady, onUpdates, notif = false, columns, children }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const semua = notif ? GROUPS.map((items, i) => (i === 0 ? [...items, NOTIF] : items)) : GROUPS
  const groups = semua
    .map((items) => items.filter((i) => !q || (i[3] + ' ' + i[4]).toLowerCase().includes(q)))
    .filter((items) => items.length)

  return (
    <div ref={rootRef} data-flat="" className="flex min-h-full items-start gap-6 px-4">
      <nav aria-label="Pengaturan" className="hide-scroll sticky top-0 flex h-dvh w-[300px] shrink-0 flex-col gap-3 overflow-y-auto py-4 xl:w-[340px]">
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={onExit} aria-label="Kembali ke Avara" title="Kembali ke Avara"
                  className={'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full ' + card}>
            <Icon name="chevron-left" size={18} />
          </button>
          <span className="text-[26px] font-extrabold tracking-tight">Pengaturan</span>
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
               aria-label="Cari pengaturan" placeholder="Cari pengaturan"
               className="min-h-11 w-full shrink-0 rounded-full border border-line bg-[var(--field)] px-[18px] text-[13px]" />
        <button type="button" onClick={() => onSelect('profile')} aria-current={active === 'profile' ? 'page' : undefined}
                className={'flex w-full shrink-0 cursor-pointer items-center gap-3 p-3.5 text-left ' + card
                  + (active === 'profile' ? ' !bg-[var(--chip)]' : '')}>
          {avatar}
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold">{name}</span>
            <span className="block truncate text-xs text-muted">{email}</span>
          </span>
        </button>
        {groups.map((items) => (
          <div key={items[0][0]} className={'flex shrink-0 flex-col gap-0.5 p-1.5 ' + card}>
            {items.map(([key, icon, tint, label]) => (
              <button key={key} type="button" aria-current={active === key ? 'page' : undefined}
                      onClick={() => (key === 'updates' ? onUpdates() : onSelect(key))}
                      className={'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 text-left text-sm font-bold '
                        + (active === key ? 'bg-[var(--chip)]' : 'hover:bg-[var(--chip2)]')}>
                {key === 'avara'
                  ? <IconTile tint={tint} size={32}><LogoMark size={19} className="avara-mark-mono" /></IconTile>
                  : <IconTile icon={icon} tint={tint} size={32} />}
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {key === 'updates' && (
                  <span className={'shrink-0 text-[11px] font-semibold ' + (updateReady ? 'text-pos' : 'text-muted')}>
                    {updateReady ? 'Siap' : `v${__APP_VERSION__}`}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}
        {!groups.length && <p className="m-0 px-2 text-[13px] text-muted">Tidak ada yang cocok.</p>}
      </nav>

      {/* Lebar dan posisi kolom isi sama di semua halaman, supaya judul dan tepi kartu tidak bergeser. */}
      <main className="mx-auto min-w-0 max-w-4xl flex-1 pb-8 pt-4">
        <div className="flex min-h-11 items-center gap-2.5">
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Kembali"
                    className={'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full ' + card}>
              <Icon name="chevron-left" size={18} />
            </button>
          )}
          <h1 className="m-0 text-[26px] font-extrabold tracking-tight">{title}</h1>
        </div>
        <div className={columns ? 'xl:columns-2 xl:gap-4 xl:pt-5 [&>section]:break-inside-avoid xl:[&>section]:mt-0 xl:[&>section]:mb-5' : ''}>{children}</div>
      </main>
    </div>
  )
}
