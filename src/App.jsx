import { googleSignIn } from './lib/auth/oauth'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/data/supabase'
import { rememberUser, readLastUser, forgetUser } from './lib/data/offline'
import { hasPin, LOCK_AFTER_MS, takeRecoveryIntent, removeLock } from './lib/auth/lock'
import Dashboard from './pages/Dashboard'
import LockScreen from './components/auth/LockScreen'
import Logo from './components/ui/Logo'
import Icon from './components/ui/Icon'
import BootScreen from './components/layout/BootScreen'
import GuestStart from './components/auth/GuestStart'
import LoginArt from './components/auth/LoginArt'
import GuestConflict from './components/auth/GuestConflict'
import { bootAuthError, cleanAuthUrl, isGuest, takeLinking } from './lib/auth/guest'
import { toast } from './lib/view/toast'
import { pillBtn2 } from './lib/view/ui'

/* Latar layar masuk: gradasi lembut dari aksen, plus dua gumpalan cahaya yang melayang pelan.
   Memakai color-mix dari --a500 supaya ikut aksen dan tetap serasi di mode gelap. */
const LOGIN_BG = { background: 'linear-gradient(180deg, color-mix(in srgb, var(--a500) 10%, var(--base)) 0%, var(--base) 62%)' }
const BLOBS = [
  { size: 260, pos: { left: -90, top: 70 }, mix: 18, delay: 0 },
  { size: 200, pos: { right: -70, top: 210 }, mix: 14, delay: -4 },
]

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  /* Langkah nama mode tamu, dan lembar "akun Google sudah punya data". */
  const [guestStep, setGuestStep] = useState(false)
  const [conflict, setConflict] = useState(false)
  /* Data pertama Dashboard sudah masuk? Layar pembuka (BootScreen) baru
     dilepas setelah ini — selama belum, Dashboard ter-mount di bawahnya tapi
     angka "Rp 0" tidak pernah terlihat. */
  const [dataReady, setDataReady] = useState(false)
  const markDataReady = useCallback(() => setDataReady(true), [])
  /* Layar pembuka mulai memudar? Gerak masuk komponen dimulai saat itu juga, bukan
     saat Dashboard masih tertutup penuh oleh overlay (tidak ada yang terlihat) dan
     bukan setelah overlay lepas (isi sudah telanjur tampil lalu menghilang). */
  const [booted, setBooted] = useState(false)
  const markBooted = useCallback(() => setBooted(true), [])
  /* uid yang sudah melewati layar kunci pada sesi ini. Disimpan sebagai uid, bukan
     boolean, supaya berganti akun otomatis mengunci lagi. */
  const [unlockedFor, setUnlockedFor] = useState(null)

  const uid = session?.user?.id
  const locked = !!uid && unlockedFor !== uid && hasPin(uid)

  /* Kunci lagi setelah sekian lama di latar belakang, dan saat diminta dari
     pengaturan ("Kunci sekarang"). Dashboard sengaja tetap ter-mount di bawah
     lapisan kunci supaya antrean offline dan data tidak dimuat ulang. */
  useEffect(() => {
    if (!uid) return
    let hiddenAt = 0
    const onVis = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return }
      if (hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER_MS && hasPin(uid)) setUnlockedFor(null)
      hiddenAt = 0
    }
    const onLock = () => setUnlockedFor(null)
    const onUnlocked = () => setUnlockedFor(uid)
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('avara:lock', onLock)
    window.addEventListener('avara:unlocked', onUnlocked)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('avara:lock', onLock)
      window.removeEventListener('avara:unlocked', onUnlocked)
    }
  }, [uid])

  // Keluar akun membuang status "sudah dibuka" supaya masuk lagi tetap bertanya PIN
  useEffect(() => { if (!session) setUnlockedFor(null) }, [session])

  useEffect(() => {
    let active = true

    /* "Lupa PIN" lewat tautan email: niat pemulihan dibuat di layar kunci dan
       baru dipakai setelah Supabase memulihkan sesi dari tautan. Login biasa
       tidak pernah menghapus PIN karena tidak ada niat yang cocok. */
    const consumePinRecovery = (user) => {
      if (!user?.id || !takeRecoveryIntent(user.id)) return
      removeLock(user.id)
      setUnlockedFor(user.id)
    }

    const init = async () => {
      const { data } = await supabase.auth.getSession()
      if (!active) return
      if (data.session) {
        rememberUser(data.session.user)
        setSession(data.session)
        consumePinRecovery(data.session.user)
      } else if (!navigator.onLine) {
        // Offline dan token habis: tetap buka dengan data terakhir di HP ini
        const u = readLastUser()
        if (u) setSession((cur) => cur ?? { user: u, offline: true })
      } else {
        setSession((cur) => (cur?.offline ? null : cur))
      }
      /* Kembali dari Google setelah "Tautkan akun": berhasil, ditolak karena
         akun itu sudah punya data, atau dibatalkan. */
      if (takeLinking()) {
        if (bootAuthError) {
          cleanAuthUrl()
          if (bootAuthError.conflict) setConflict(true)
          else toast.error('Gagal menautkan akun. Coba lagi.')
        } else if (data.session && !isGuest(data.session.user)) {
          toast.success('Akun Google tertaut. Datamu aman.')
        }
      }
      setLoading(false)
    }
    init()

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (s) {
        rememberUser(s.user)
        setSession(s)
        consumePinRecovery(s.user)
      } else if (event === 'SIGNED_OUT') {
        forgetUser()
        setSession(null)
      }
    })

    window.addEventListener('online', init)
    return () => {
      active = false
      sub.subscription.unsubscribe()
      window.removeEventListener('online', init)
    }
  }, [])

  const login = () => googleSignIn()

  let body = null
  if (!loading) body = session ? (
    <>
      <div {...(locked ? { inert: true, 'aria-hidden': 'true' } : {})}>
        <Dashboard session={session} onReady={markDataReady} booted={booted} />
      </div>
      {locked && <LockScreen user={session.user} onUnlock={() => setUnlockedFor(uid)} />}
      {conflict && isGuest(session.user) && <GuestConflict user={session.user} onDismiss={() => setConflict(false)} />}
    </>
  ) : (
    <main className={'login-wrap relative flex min-h-dvh flex-col overflow-hidden' + (booted ? ' app-enter' : '')} style={LOGIN_BG}>
      {BLOBS.map((b, i) => (
        <span key={i} aria-hidden="true" className="lg-blob login-blob pointer-events-none absolute rounded-full"
              style={{ width: b.size, height: b.size, ...b.pos, animationDelay: `${b.delay}s`,
                       background: `color-mix(in srgb, var(--a500) ${b.mix}%, transparent)` }} />
      ))}
      <div className="login-grid relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="login-logo anim-rise flex items-center gap-3">
          <Logo size={52} />
          <span className="text-[20px] font-extrabold tracking-tight">Avara</span>
        </div>

        {/* Ilustrasi hiasan: angka contoh untuk menggambarkan aplikasi, bukan data pengguna */}
        <div className="login-art anim-rise mt-4 h-[clamp(170px,27dvh,236px)]" style={{ animationDelay: '70ms' }}>
          <LoginArt className="mx-auto block h-full w-full max-w-[342px]" />
        </div>

        <h1 className="login-title anim-rise m-0 mt-4 text-[30px] font-extrabold leading-[1.14] tracking-[-0.02em] min-[380px]:text-[34px]" style={{ animationDelay: '140ms' }}>
          Keuangan rapi,<br />tabungan jadi<br /><span className="text-brand-600">lebih jelas.</span>
        </h1>
        <p className="login-text anim-rise mb-0 mt-3 text-[14px] leading-[1.6] text-muted" style={{ animationDelay: '210ms' }}>
          Catat keuangan pribadimu dan tabungan bersama. Rapi, aman, dan tetap jalan tanpa internet.
        </p>

        {/* Spacer lentur dengan jarak minimal: di layar pendek kartu dan panel
            tidak pernah bertumpuk; halaman justru bertambah tinggi. */}
        <div className="login-spacer min-h-4 flex-1" />

        <section className="login-card anim-sheet-up surface -mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] rounded-[36px] border border-line px-5 pb-[1.375rem] pt-5 shadow-[var(--shadow)] sm:mb-6"
                 style={{ animationDelay: '280ms' }}>
          {guestStep ? <GuestStart onBack={() => setGuestStep(false)} /> : (<>
          <h2 className="m-0 text-[18px] font-extrabold">Masuk untuk mulai</h2>
          {!navigator.onLine && (
            <p role="status" className="mb-0 mt-3.5 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold leading-snug text-neg"
               style={{ background: 'var(--alert-bg)' }}>
              <Icon name="alert" size={14} className="shrink-0" />
              Kamu sedang offline. Masuk butuh internet.
            </p>
          )}
          <button onClick={login} type="button"
                  style={{ background: '#fff', color: '#1B2A4A' }}
                  className="login-btn mt-3.5 flex h-[58px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-line text-[15px] font-bold shadow-md hover:brightness-95">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.74 3.27-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
            </svg>
            Lanjutkan dengan Google
          </button>
          <button type="button" onClick={() => setGuestStep(true)}
                  className={pillBtn2 + ' login-btn mt-2.5 w-full'}>
            Masuk sebagai tamu
          </button>
          <p className="mb-0 mt-3 text-balance text-center text-[11px] leading-relaxed text-muted">
            Dengan masuk, kamu menyetujui{' '}
            <a href="/privasi.html" target="_blank" rel="noopener" className="font-bold text-brand-600 underline">Kebijakan Privasi</a>.
          </p>
          </>)}
        </section>
      </div>
    </main>
  )

  /* BootScreen sengaja satu elemen di posisi tetap, di luar `body`: isi di
     bawahnya berganti (kosong → login → Dashboard) tanpa me-mount ulang
     layar pembuka, jadi intro dan bunyinya tidak terulang. */
  return (
    <>
      {body}
      <BootScreen ready={!loading && (!session || dataReady)} userId={uid} onLeave={markBooted} onGone={markBooted} />
    </>
  )
}
