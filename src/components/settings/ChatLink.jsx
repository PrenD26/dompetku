import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import {
  TOKEN_TTL_MS, newToken, normalizeToken, telegramBot, telegramUrl,
} from '../../lib/chat/chatLink'
import { toast } from '../../lib/view/toast'
import { ask } from '../../lib/view/confirm'
import {
  CAPTURE_ENABLED, disableNotifications, drainQueue, enableNotifications,
  notificationActive, notifySupported, permissionState, queueCount,
} from '../../lib/chat/notify'
import { Section, Row } from '../ui/Controls'
import { btn, btn2 } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'

/* "Catat tanpa buka aplikasi": dua pintu masuk yang tidak perlu membuka
   pencatat — bot Telegram dan notifikasi Android Chrome. Halaman ini hanya
   mengurus sambungannya; format pesan dan penulisan transaksi ada di
   `_shared/chat` (dipakai bersama kedua kanal). Token Telegram dibuat di klien,
   sekali pakai, dan berumur pendek; aplikasi tidak pernah mengirim pesan sendiri
   dan tidak pernah membuka tautan secara otomatis. */

const EXAMPLES = [
  { text: '+6000 gaji tunai', kind: 'pemasukan' },
  { text: '-2000 makan dana', kind: 'pengeluaran' },
  { text: 'pindah 50rb tunai>dana', kind: 'transfer' },
]

const asDate = (value) => {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

const sinceLabel = (value) => {
  const d = asDate(value)
  if (!d) return ''
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

const timeLabel = (value) => {
  const d = asDate(value)
  if (!d) return ''
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

const telegramOf = (links) => (links ?? []).find((l) => l.channel === 'telegram') ?? null

/* Galat dari Supabase tampil di dalam kartu, bukan sebagai toast: pengguna
   sedang menatap tombol yang gagal, jadi pesannya harus tetap di dekat situ. */
function InlineError({ children, onClose }) {
  return (
    <div role="alert" className="anim-fade flex items-start gap-2 bg-[var(--alert-bg)] px-3.5 py-2 text-neg">
      <Icon name="alert" size={13} className="mt-3 shrink-0" />
      <p className="m-0 min-w-0 flex-1 break-words py-2.5 text-[11.5px] leading-snug">{children}</p>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Tutup pesan"
                className="grid h-11 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-neg">
          <Icon name="x" size={13} />
        </button>
      )}
    </div>
  )
}

/* ---- Catat dari notifikasi ----
   Kanal kedua sesudah Telegram. Notifikasi di sini adalah PINTU MASUK, bukan
   kotak balas: Chrome Android tidak merender aksi teks, jadi ketukan membuka
   sheet Catat cepat di aplikasi. Batas platform ditulis apa adanya — Chrome
   mengabaikan `requireInteraction`, jadi notifikasi bisa ditutup sistem dan
   hanya dipasang ulang saat aplikasi dibuka. Jangan menjanjikan notifikasi
   yang menetap terus. */
const NOTIFY_COPY = {
  unsupported: {
    icon: 'mobile-screen',
    title: 'Belum didukung di peramban ini',
    desc: 'Paling cocok di Chrome untuk Android. Peramban ini belum bisa menampilkan notifikasi dari Avara.',
  },
  denied: {
    icon: 'ban',
    title: 'Izin notifikasi ditolak',
    desc: 'Chrome memblokir notifikasi untuk situs ini. Buka menu ⋮ → Setelan situs → Notifikasi, pilih Izinkan, lalu coba lagi.',
  },
  ready: {
    icon: 'bell',
    title: 'Nyalakan pengingat catat',
    desc: 'Sekali izin, notifikasi "Catat ke Avara" bisa dipasang di perangkat ini.',
  },
  readyGranted: {
    icon: 'bell',
    title: 'Pengingat belum aktif',
    desc: 'Izin notifikasi sudah ada. Tinggal pasang pengingatnya di perangkat ini.',
  },
  active: {
    icon: 'bell',
    title: 'Notifikasi aktif',
    desc: 'Ketuk notifikasi "Catat ke Avara" untuk membuka catat cepat.',
  },
}

/* Pratinjau notifikasi: bentuknya mengikuti panel Chrome Android supaya
   pengguna tahu apa yang harus dicari. Tidak ada kolom balas — panel Chrome
   Android memang tidak punya; yang digambarkan adalah ketukan yang membuka
   sheet Catat cepat. */
function NotifyPreview() {
  return (
    <div className="mt-3 rounded-[18px] border border-line bg-[var(--base)] p-2.5">
      <div className="flex items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] bg-brand-500 text-white">
          <Icon name="bell" size={11} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[9.5px] font-extrabold uppercase tracking-[0.07em] text-muted">
          Catat ke Avara · sekarang
        </span>
        <span className="shrink-0 text-[9px] font-semibold text-muted">contoh</span>
      </div>
      <p className="mb-0 mt-2 break-words text-[11px] leading-snug text-ink">
        Ketuk untuk mencatat ·{' '}
        <code className="font-mono text-[11px] font-bold">-5000 tunai makanan</code>
      </p>
      <div className="mt-1.5 flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.05em] text-brand-600">
        <Icon name="chevron-right" size={10} />
        Ketuk membuka catat cepat
      </div>
    </div>
  )
}

function NotifySection({
  supported = true, permission = 'default', active = false,
  busy = '', error = '', queued = 0, offline = false,
  onEnable, onDisable, onDrain, onCloseError,
}) {
  const mode = !supported ? 'unsupported'
    : active ? 'active'
      : permission === 'denied' ? 'denied'
        : permission === 'granted' ? 'readyGranted' : 'ready'
  const copy = NOTIFY_COPY[mode]
  const enabling = busy === 'enable'
  const draining = busy === 'drain'
  const working = Boolean(busy)
  const tint = mode === 'denied' ? 'red' : mode === 'unsupported' ? 'slate' : 'accent'
  const chip = working ? { text: 'Memproses…', cls: 'bg-[var(--warn-bg)] text-[var(--amber)]' }
    : mode === 'active' ? { text: 'Aktif', cls: 'bg-[#E3F4EC] text-pos' }
      : mode === 'denied' ? { text: 'Ditolak', cls: 'bg-[var(--alert-bg)] text-neg' }
        : mode === 'unsupported' ? { text: 'Tidak didukung', cls: 'bg-brand-100 text-muted' }
          : { text: 'Belum aktif', cls: 'bg-brand-100 text-brand-600' }

  return (
    <Section label="Catat dari notifikasi">
      <div className="p-3.5">
        <div className="flex items-start gap-3">
          <IconTile icon={copy.icon} tint={tint} size={42} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[14.5px] font-bold leading-tight">{copy.title}</span>
              <span className={'shrink-0 rounded-full px-2 py-[3px] text-[9.5px] font-extrabold uppercase tracking-[0.06em] ' + chip.cls}>
                {chip.text}
              </span>
            </div>
            <p className="mb-0 mt-0.5 break-words text-[11.5px] leading-snug text-muted">{copy.desc}</p>
          </div>
        </div>

        <NotifyPreview />

        {mode === 'active' && (
          <p className="mb-0 mt-2 break-words text-[10.5px] leading-snug text-muted">
            Panel notifikasi Chrome Android tidak punya kolom balas; ketukan membuka catat cepat.
            Sistem bisa menutup notifikasi kapan saja, dan Avara memasangnya lagi saat aplikasi dibuka.
          </p>
        )}

        {mode === 'ready' && (
          <p className="mb-0 mt-2 text-[10.5px] leading-snug text-muted">
            Notifikasi ini pintu masuk: Chrome Android tidak punya kolom balas, jadi ketuk lalu
            tulis satu baris di catat cepat.
          </p>
        )}

        {mode === 'readyGranted' && (
          <p className="mb-0 mt-2 text-[10.5px] leading-snug text-muted">
            Ketuk notifikasi untuk membuka catat cepat. Notifikasi bisa ditutup sistem,
            jadi pengingat dipasang lagi saat aplikasi dibuka.
          </p>
        )}

        {(mode === 'ready' || mode === 'readyGranted') && (
          <button type="button" onClick={onEnable} disabled={working || offline}
                  className={btn + ' mt-3 w-full'}>
            <Icon name="bell" size={16} />
            {enabling ? 'Meminta izin…' : mode === 'readyGranted' ? 'Nyalakan pengingat' : 'Aktifkan notifikasi'}
          </button>
        )}

        {mode === 'denied' && (
          <button type="button" onClick={onEnable} disabled={working || offline}
                  className={btn2 + ' mt-3 w-full'}>
            <Icon name="rotate" size={14} />
            {enabling ? 'Memeriksa izin…' : 'Coba lagi'}
          </button>
        )}

        {(mode === 'ready' || mode === 'readyGranted' || mode === 'denied') && offline && (
          <p className="mb-0 mt-2 text-center text-[10.5px] leading-snug text-muted">
            Butuh internet untuk mengaktifkan.
          </p>
        )}

        {mode === 'active' && queued > 0 && (
          <div className="mt-2.5 rounded-2xl border border-line bg-[var(--warn-bg)] px-3 py-2.5">
            <div className="flex items-start gap-2">
              <Icon name="cloud" size={13} className="mt-0.5 shrink-0 text-[var(--amber)]" />
              <p className="m-0 min-w-0 flex-1 break-words text-[11px] leading-snug text-ink">
                {queued} balasan menunggu terkirim.
              </p>
            </div>
            <button type="button" onClick={onDrain} disabled={working || offline}
                    className={btn2 + ' mt-2 w-full'}>
              <Icon name="rotate" size={14} />{draining ? 'Mengirim…' : 'Kirim sekarang'}
            </button>
          </div>
        )}
      </div>

      {mode === 'active' && (
        <Row danger icon="ban" title="Matikan notifikasi" desc="Berhenti memasang pengingat catat di perangkat ini."
             onClick={onDisable} disabled={working} />
      )}

      {error && <InlineError onClose={onCloseError}>{error}</InlineError>}
    </Section>
  )
}

/* Murni tampilan: semua keadaan bisa dirender dengan prop palsu. Tidak ada
   Supabase, clipboard, atau window. */
export function ChatLinkView({
  bot = '', links = [], token = null, busy = '', offline = false, error = '',
  onConnect, onUnlink, onCopy, onCloseError,
  notifyEnabled = false,
  notify = {}, onEnableNotify, onDisableNotify, onDrainQueue, onClearNotifyError,
}) {
  const {
    supported = true, permission = 'default', active = false,
    busy: notifyBusy = '', error: notifyError = '', queued = 0,
  } = notify
  const link = telegramOf(links)
  const linking = busy === 'link'
  const unlinking = busy === 'unlink'
  const copying = busy === 'copy'
  const since = link ? sinceLabel(link.verified_at || link.created_at) : ''
  const expiry = token ? timeLabel(token.expiresAt) : ''

  return (
    <div className="anim-fade mt-2">
      <div className="px-1">
        <h2 className="m-0 text-[18px] font-extrabold leading-tight tracking-tight">Catat tanpa buka aplikasi</h2>
        <p className="mb-0 mt-1 text-[12px] leading-relaxed text-muted">
          {bot && notifyEnabled
            ? 'Kirim satu pesan lewat Telegram atau ketuk notifikasi; transaksi masuk ke wallet serta catatan yang sama.'
            : bot
              ? 'Kirim satu pesan lewat Telegram; transaksi masuk ke wallet serta catatan yang sama.'
              : 'Ketuk notifikasi "Catat ke Avara", lalu tulis satu baris; transaksi masuk ke wallet serta catatan yang sama.'}
        </p>
      </div>

      {bot && (
        <Section label="Sambungan Telegram">
          <div className="p-3.5">
            {link ? (
              <div className="flex items-start gap-3">
                <IconTile icon="check" tint="green" size={42} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-bold leading-tight">Terhubung</div>
                  <div className="mt-0.5 break-words text-[11.5px] leading-snug text-muted">
                    {since ? `Sejak ${since}` : 'Tersambung'} · @{bot}
                  </div>
                </div>
              </div>
            ) : token?.url ? (
              <div className="anim-drop">
                <div className="flex items-start gap-3">
                  <IconTile icon="chat" tint="accent" size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-bold leading-tight">Buka Telegram</div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-muted">
                      Tekan Mulai di chat bot untuk menautkan akun ini.
                    </div>
                  </div>
                </div>

                <a className={btn + ' mt-3 w-full'} href={token.url} target="_blank" rel="noreferrer">
                  <Icon name="chat" size={16} />Buka Telegram
                </a>

                <div className="mt-2.5 rounded-2xl border border-line bg-[var(--base)] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.09em] text-muted">Kode tautan</span>
                    {expiry && <span className="shrink-0 text-[10px] font-semibold text-muted">Berlaku sampai {expiry}</span>}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="min-w-0 flex-1 select-all whitespace-nowrap font-mono text-[15px] font-extrabold tracking-[0.18em] text-ink">
                      {normalizeToken(token.value)}
                    </code>
                    <button type="button" onClick={onCopy} disabled={copying}
                            aria-label="Salin tautan"
                            className={btn2 + ' min-h-11 shrink-0 px-3 text-[11.5px]'}>
                      <Icon name="copy" size={13} />{copying ? 'Menyalin…' : 'Salin tautan'}
                    </button>
                  </div>
                  <p className="mb-0 mt-1.5 text-[10.5px] leading-snug text-muted">
                    Kode sekali pakai. Kalau hangus, buat kode baru.
                  </p>
                </div>

                <button type="button" onClick={onConnect} disabled={Boolean(busy) || offline}
                        className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center rounded-2xl text-[12px] font-bold text-brand-600 disabled:cursor-not-allowed disabled:opacity-50">
                  Buat kode baru
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-start gap-3">
                  <IconTile icon="chat" tint="accent" size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-bold leading-tight">Belum tersambung</div>
                    <div className="mt-0.5 text-[11.5px] leading-snug text-muted">
                      Hubungkan sekali, lalu catat dari chat.
                    </div>
                  </div>
                </div>
                <button type="button" onClick={onConnect} disabled={linking || offline}
                        className={btn + ' mt-3 w-full'}>
                  <Icon name="chat" size={16} />{linking ? 'Menyiapkan kode…' : 'Hubungkan Telegram'}
                </button>
                {offline && (
                  <p className="mb-0 mt-2 text-center text-[10.5px] leading-snug text-muted">
                    Butuh internet untuk menyambungkan.
                  </p>
                )}
              </div>
            )}
          </div>

          {link && (
            <Row danger icon="x" title="Cabut tautan" desc="Bot berhenti mencatat dari chat ini."
                 onClick={onUnlink} disabled={unlinking} />
          )}

          {error && <InlineError onClose={onCloseError}>{error}</InlineError>}
        </Section>

      )}

      {notifyEnabled && (
        <NotifySection
          supported={supported}
          permission={permission}
          active={active}
          busy={notifyBusy}
          error={notifyError}
          queued={queued}
          offline={offline}
          onEnable={onEnableNotify}
          onDisable={onDisableNotify}
          onDrain={onDrainQueue}
          onCloseError={onClearNotifyError}
        />
      )}

      <Section label="Contoh pesan">
        <div className="px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
              <Icon name="chat" size={14} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-extrabold leading-tight">{bot ? 'Bot Telegram' : 'Contoh format'}</div>
              <div className="truncate text-[10.5px] leading-tight text-muted">
                {bot ? `@${bot}` : 'Contoh balasan'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-col items-end gap-1.5">
            {EXAMPLES.map((e) => (
              <div key={e.text} className="max-w-full rounded-2xl rounded-br-md bg-brand-100 px-3 py-2">
                <code className="block whitespace-nowrap font-mono text-[11.5px] font-bold text-ink">{e.text}</code>
                <span className="mt-0.5 block text-right text-[9px] font-extrabold uppercase tracking-[0.08em] text-brand-600">
                  {e.kind}
                </span>
              </div>
            ))}
          </div>

          <p className="mb-0 mt-2.5 border-t border-line pt-2.5 text-[11px] leading-relaxed text-muted">
            {bot
              ? <>Balas <span className="font-mono font-bold text-ink">batal</span> dalam 10 menit untuk membatalkan catatan terakhir.</>
              : notifyEnabled
                ? 'Contoh format yang bisa diketik di catat cepat setelah notifikasi diketuk.'
                : 'Format yang sama dipakai bot Telegram saat kanal itu aktif.'}
          </p>
        </div>
      </Section>

      <Section label="Kanal lain">
        <Row icon="chat" tint="green" title="WhatsApp" desc="Segera hadir"
             trailing={<span className="rounded-full bg-brand-100 px-2 py-[3px] text-[10px] font-bold text-muted">Segera</span>} />
      </Section>
    </div>
  )
}

/* Pemilik data: memuat tautan, membuat token, mencabut tautan, dan menyalin.
   Semua aksi jaringan memakai RLS pengguna sendiri — tidak ada kunci layanan
   di klien. */
export default function ChatLink({ user, online = true }) {
  const uid = user?.id
  /* Sama dengan gerbang baris menu di Profil: bot kosong = tidak ada Telegram. */
  const bot = telegramBot()
  const [links, setLinks] = useState([])
  const [token, setToken] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notify, setNotify] = useState(() => ({
    supported: notifySupported(),
    permission: permissionState(),
    active: false,
    busy: '',
    error: '',
    queued: 0,
  }))
  const offline = !online

  const load = useCallback(async () => {
    if (!uid) return
    /* Tanpa bot Telegram tidak ada yang bisa ditautkan; jangan query tabel
       `chat_links` (yang mungkin belum ada di database khusus-notifikasi). */
    if (!bot) { setLinks([]); setError(''); return }
    const { data, error: loadError } = await supabase
      .from('chat_links')
      .select('id,channel,external_id,verified_at,created_at')
      .eq('user_id', uid)
    if (loadError) { setError(loadError.message); return }
    const rows = data ?? []
    setLinks(rows)
    setError('')
    /* Tautan yang baru diverifikasi bot membuat kode di layar sudah tidak
       berguna — jangan biarkan pengguna menyalin tautan yang sudah hangus. */
    if (rows.some((l) => l.channel === 'telegram')) setToken(null)
  }, [uid, bot])

  /* Keadaan notifikasi tidak disimpan di Supabase yang bisa dibaca langsung:
     token tinggal di IndexedDB, izin di peramban. Jadi dibaca ulang setiap
     kali layar ini difokuskan — pengguna bisa mengubah izin di setelan Chrome
     lalu kembali tanpa memuat ulang halaman. `busy` sengaja tidak disentuh. */
  const refreshNotify = useCallback(async () => {
    if (!uid) return
    try {
      const [active, queued] = await Promise.all([notificationActive(), queueCount()])
      setNotify((n) => ({
        ...n,
        supported: notifySupported(),
        permission: permissionState(),
        active,
        queued,
        /* Izin bisa berubah di setelan Chrome; galat lama tidak relevan lagi. */
        error: n.busy ? n.error : '',
      }))
    } catch {
      /* IndexedDB diblokir / mode privat: tetap tampilkan keadaan izin saja. */
      setNotify((n) => ({
        ...n,
        supported: notifySupported(),
        permission: permissionState(),
        active: false,
        queued: 0,
      }))
    }
  }, [uid])

  useEffect(() => { load(); refreshNotify() }, [load, refreshNotify])

  /* Kembali dari Telegram atau dari setelan Chrome tidak memuat ulang halaman;
     fokus/visible dipakai sebagai penanda bahwa status mungkin sudah berubah. */
  useEffect(() => {
    const onFocus = () => { load(); refreshNotify() }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      load()
      refreshNotify()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, refreshNotify])

  /* Sambungan yang pulih setelah putus juga perlu memuat ulang. Jangan
     memanggil `load` di sini saat mount — efek pertama sudah melakukannya. */
  useEffect(() => {
    if (!online) return
    const onOnline = () => { load(); refreshNotify() }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [online, load, refreshNotify])

  const connect = async () => {
    if (busy) return
    if (offline) { toast.error('Butuh internet untuk menyambungkan.'); return }
    setBusy('link')
    setError('')
    try {
      const { error: clearError } = await supabase
        .from('chat_link_tokens')
        .delete()
        .eq('user_id', user.id)
        .eq('channel', 'telegram')
      if (clearError) throw clearError

      const value = newToken()
      const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString()
      const url = telegramUrl(value)
      if (!url) throw new Error('Bot Telegram belum disiapkan.')

      const { error: insertError } = await supabase
        .from('chat_link_tokens')
        .insert({ token: value, user_id: user.id, channel: 'telegram', expires_at: expiresAt })
      if (insertError) throw insertError

      setToken({ value, url, expiresAt })
    } catch (e) {
      setError(e.message || 'Gagal membuat kode tautan.')
    }
    setBusy('')
  }

  const unlink = async () => {
    if (busy) return
    const target = telegramOf(links)
    if (!target) return
    const ok = await ask('Cabut tautan Telegram?')
    if (!ok) return
    setBusy('unlink')
    setError('')
    const { error: deleteError } = await supabase
      .from('chat_links')
      .delete()
      .eq('id', target.id)
    if (deleteError) {
      setBusy('')
      setError(deleteError.message)
      return
    }
    setToken(null)
    await load()
    setBusy('')
    toast.success('Tautan Telegram dicabut.')
  }

  const copy = async () => {
    if (!token?.url || busy) return
    setBusy('copy')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard')
      await navigator.clipboard.writeText(token.url)
      toast.success('Tautan disalin.')
    } catch {
      toast.error('Tidak bisa menyalin. Buka tautannya langsung.')
    }
    setBusy('')
  }

  /* Galat notifikasi tinggal di kartu (dekat tombolnya), bukan toast: pesan
     seperti "izin ditolak" harus terbaca sambil pengguna memperbaiki setelan.
     Toast hanya untuk hasil yang berhasil. */
  const enableNotify = async () => {
    if (notify.busy) return
    if (offline) { toast.error('Butuh internet untuk mengaktifkan notifikasi.'); return }
    setNotify((n) => ({ ...n, busy: 'enable', error: '' }))
    try {
      await enableNotifications({ userId: uid, supabase })
      const [active, queued] = await Promise.all([
        notificationActive(),
        queueCount().catch(() => 0),
      ])
      setNotify((n) => ({
        ...n, busy: '', active, queued,
        permission: permissionState(),
        error: '',
      }))
      toast.success('Notifikasi catat aktif di perangkat ini.')
    } catch (e) {
      setNotify((n) => ({
        ...n,
        busy: '',
        permission: permissionState(),
        error: e?.message || 'Gagal mengaktifkan notifikasi.',
      }))
    }
  }

  const disableNotify = async () => {
    if (notify.busy) return
    const ok = await ask('Hapus pengingat notifikasi?')
    if (!ok) return
    setNotify((n) => ({ ...n, busy: 'disable', error: '' }))
    try {
      await disableNotifications({ supabase })
      setNotify((n) => ({
        ...n, busy: '', active: false, queued: 0, error: '',
        permission: permissionState(),
      }))
      toast.success('Notifikasi catat dimatikan.')
    } catch (e) {
      setNotify((n) => ({
        ...n,
        busy: '',
        error: e?.message || 'Gagal mematikan notifikasi.',
      }))
    }
  }

  const drainNotify = async () => {
    if (notify.busy) return
    if (offline) { toast.error('Butuh internet untuk mengirim balasan.'); return }
    setNotify((n) => ({ ...n, busy: 'drain', error: '' }))
    try {
      const res = await drainQueue()
      setNotify((n) => ({ ...n, busy: '', queued: res.left ?? 0, error: '' }))
      if (res.sent > 0) toast.success(`${res.sent} balasan terkirim.`)
      else if (res.left > 0) toast.warn('Belum bisa mengirim. Coba lagi saat sinyal membaik.')
      else toast('Tidak ada balasan yang menunggu.')
    } catch {
      setNotify((n) => ({
        ...n,
        busy: '',
        error: 'Antrean belum bisa dikirim. Coba lagi nanti.',
      }))
    }
  }

  return (
    <ChatLinkView
      bot={bot}
      links={links}
      token={token}
      busy={busy}
      offline={offline}
      error={error}
      notifyEnabled={CAPTURE_ENABLED}
      onConnect={connect}
      onUnlink={unlink}
      onCopy={copy}
      onCloseError={() => setError('')}
      notify={notify}
      onEnableNotify={enableNotify}
      onDisableNotify={disableNotify}
      onDrainQueue={drainNotify}
      onClearNotifyError={() => setNotify((n) => ({ ...n, error: '' }))}
    />
  )
}
