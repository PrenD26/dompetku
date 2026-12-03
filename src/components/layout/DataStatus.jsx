import Icon from '../ui/Icon'

/* Status data tipis di bawah header.

   Sebelum ini satu-satunya tanda offline adalah toast yang hilang sendiri, jadi
   pengguna tidak tahu kenapa angka tidak berubah atau berapa catatan yang masih
   menunggu. `cachedAt` sudah diisi Dashboard sejak dulu tetapi tidak pernah
   ditampilkan; di sini ia menjadi kalimat yang jujur ("data tersimpan 12 menit
   lalu") alih-alih angka yang terlihat normal padahal dari cache.

   Tidak ada state di komponen ini: semua keputusan tampil/sembunyi berasal dari
   props, supaya mudah diuji dan tidak menambah render. */

const rel = (at) => {
  const ms = Date.now() - Number(at)
  if (!Number.isFinite(ms) || ms < 60000) return 'baru saja'
  const m = Math.floor(ms / 60000)
  if (m < 60) return `${m} menit lalu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} jam lalu`
  return `${Math.floor(h / 24)} hari lalu`
}

const link = 'min-h-9 shrink-0 cursor-pointer rounded-xl px-2 text-[11.5px] font-bold underline decoration-1 underline-offset-2 disabled:opacity-60'

export default function DataStatus({ online, count = 0, cachedAt = null, syncing = false, onSync, onReload }) {
  const offline = !online
  /* Online dan tidak ada yang perlu dilaporkan → tidak ada bilah sama sekali.
     Bilah permanen hanya menambah tinggi tanpa memberi kabar baru. */
  if (!offline && count === 0 && !cachedAt) return null

  const warn = offline || count > 0
  const message = offline
    ? (count > 0
        ? `Offline · ${count} catatan menunggu`
        : cachedAt ? `Offline · data tersimpan ${rel(cachedAt)}` : 'Offline')
    : count > 0
      ? `${count} catatan menunggu dikirim`
      : `Data tersimpan · ${rel(cachedAt)}`

  return (
    <div className={'mt-3 flex items-center gap-2 rounded-2xl border border-line px-3 py-2 text-[12px] font-semibold '
      + (warn ? 'bg-[var(--warn-bg)] text-[var(--amber)]' : 'bg-brand-100 text-brand-600')}>
      <Icon name="cloud" size={14} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">{message}</span>
      {!offline && count > 0 && onSync && (
        <button type="button" className={link} onClick={onSync} disabled={syncing}>
          {syncing ? 'Mengirim…' : 'Kirim sekarang'}
        </button>
      )}
      {offline && count > 0 && <span className="shrink-0 text-[11px] font-normal">Menunggu koneksi</span>}
      {!offline && count === 0 && cachedAt && onReload && (
        <button type="button" className={link} onClick={onReload}>Muat ulang</button>
      )}
    </div>
  )
}
