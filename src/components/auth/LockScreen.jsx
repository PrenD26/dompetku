import { useEffect, useState } from 'react'
import { verifyPin, pinLength, setPin, removeLock, setRecoveryIntent, clearRecoveryIntent, PIN_LEN } from '../../lib/auth/lock'
import { supabase } from '../../lib/data/supabase'
import { isGuest } from '../../lib/auth/guest'
import { disableNotifications } from '../../lib/chat/notify'
import PinPad from './PinPad'
import Logo from '../ui/Logo'
import Icon from '../ui/Icon'
import { haptic } from '../../lib/view/haptic'

const MAX_TRIES = 5
const WAIT_S = 30

function maskEmail(email = '') {
  const [local = '', domain = ''] = String(email).split('@')
  if (!domain) return email
  const head = local.slice(0, 2)
  return `${head}${local.length > 2 ? '***' : ''}@${domain}`
}

/* Layar kunci: menutupi seluruh aplikasi sampai PIN terbukti. Konfigurasi
   versi lama masih 6 angka; PIN lama itu diterima sekali, lalu layar ini
   meminta PIN 4 angka baru sebelum membuka aplikasi. */
export default function LockScreen({ user, onUnlock }) {
  const uid = user.id
  const name = user.user_metadata?.full_name || user.email || 'Akun'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reset, setReset] = useState(0)
  const [tries, setTries] = useState(0)
  const [wait, setWait] = useState(0)
  const [askOut, setAskOut] = useState(false)
  const [recover, setRecover] = useState('idle') // idle | sent
  const [recoverMsg, setRecoverMsg] = useState('')
  /* Panjang PIN yang tersimpan dibaca sekali: sesudah migrasi nilai ini tidak
     dipakai lagi karena aplikasi langsung terbuka. */
  const [existingLen] = useState(() => pinLength(uid))
  const [stage, setStage] = useState('unlock') // unlock | create | confirm
  const [draft, setDraft] = useState('')

  // Hitung mundur setelah terlalu banyak PIN salah
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => {
      setWait((s) => s - 1)
      if (wait === 1) setError('') // pesan "coba lagi dalam …" ikut hilang
    }, 1000)
    return () => clearTimeout(t)
  }, [wait])

  const unlock = () => {
    haptic('success')
    clearRecoveryIntent()
    setError('')
    onUnlock()
  }

  const check = async (pin) => {
    if (busy || wait > 0) return
    setBusy(true)

    if (stage === 'unlock') {
      const ok = await verifyPin(uid, pin)
      setBusy(false)
      if (ok) {
        /* PIN baru (atau konfigurasi 4 angka) langsung membuka. PIN lama 6
           angka diterima sekali, lalu diganti sebelum aplikasi dibuka. */
        if (existingLen === PIN_LEN) return unlock()
        haptic('success')
        clearRecoveryIntent()
        setDraft('')
        setError('')
        setReset((r) => r + 1)
        setStage('create')
        return
      }
      const n = tries + 1
      setTries(n)
      setReset((r) => r + 1)
      if (n >= MAX_TRIES) {
        setTries(0)
        setWait(WAIT_S)
        setError(`PIN salah ${MAX_TRIES} kali. Coba lagi dalam ${WAIT_S} detik.`)
      } else {
        setError(`PIN salah. Sisa ${MAX_TRIES - n} percobaan.`)
      }
      return
    }

    setBusy(false)
    if (stage === 'create') {
      /* Jangan pakai helper yang mengosongkan draft: draft harus terisi
         setelah papan direset. */
      haptic('tap')
      setDraft(pin)
      setError('')
      setStage('confirm')
      setReset((r) => r + 1)
      return
    }

    // confirm
    if (pin !== draft) {
      setError('PIN belum sama. Ulangi dari awal.')
      setDraft('')
      setStage('create')
      setReset((r) => r + 1)
      return
    }
    setBusy(true)
    try {
      await setPin(uid, pin)
      setBusy(false)
      unlock()
    } catch (e) {
      setBusy(false)
      setError(e.message || 'PIN gagal disimpan.')
      setDraft('')
      setStage('create')
      setReset((r) => r + 1)
    }
  }

  const sendRecoveryLink = async () => {
    const email = user.email
    if (!email) {
      setRecoverMsg(isGuest(user)
        ? 'Akun tamu tidak punya email untuk pemulihan PIN. Keluar akan menghapus data tamu di perangkat ini.'
        : 'Akun ini tidak punya email untuk menerima tautan. Coba keluar lalu masuk lagi.')
      return
    }
    setBusy(true)
    setRecoverMsg('')
    setError('')
    setRecoveryIntent(uid)
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: window.location.origin,
        },
      })
      if (err) throw err
      haptic('success')
      setRecover('sent')
      setRecoverMsg(`Tautan pemulihan dikirim ke ${maskEmail(email)}.`)
    } catch (e) {
      clearRecoveryIntent()
      setRecoverMsg(e?.message || 'Tautan gagal dikirim. Periksa koneksi, atau gunakan keluar akun.')
    } finally {
      setBusy(false)
    }
  }

  const cancelRecovery = () => {
    clearRecoveryIntent()
    setRecover('idle')
    setAskOut(false)
    setRecoverMsg('')
  }

  const signOut = async () => {
    setBusy(true)
    try {
      /* Pemulihan "lupa PIN": hapus kunci lokal perangkat ini supaya login ulang
         akun yang sama tidak langsung terkunci lagi oleh PIN lama. */
      try { removeLock(uid) } catch { /* abaikan */ }
      /* Token notifikasi juga perangkat ini: jangan biarkan catatan dari
         notifikasi masih menulis ke akun setelah keluar. */
      try { await disableNotifications({ supabase }) } catch { /* tetap keluar */ }
      await supabase.auth.signOut()
    } catch {
      setBusy(false)
      setError('Gagal keluar. Periksa koneksi lalu coba lagi.')
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Kunci aplikasi"
         className="anim-fade fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-[var(--base)] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.75rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-1 flex-col">
        {/* Logo rata tengah di atas: terasa seperti layar kunci, bukan header aplikasi */}
        <div className="anim-rise flex items-center justify-center gap-2.5 pt-2">
          <Logo size={30} />
          <span className="text-[15px] font-extrabold tracking-tight">Avara</span>
        </div>

        <div className="mt-auto pt-6">
          <div className="anim-rise text-center" style={{ animationDelay: '90ms' }}>
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-100 text-brand-600 shadow-sm">
              <Icon name={recover === 'sent' ? 'mail' : 'lock'} size={22} />
            </span>
            <h1 className="mb-0 mt-3 text-[19px] font-extrabold tracking-tight">
              {recover === 'sent' ? 'Cek emailmu'
                : stage === 'create' ? 'Buat PIN baru'
                : stage === 'confirm' ? 'Ulangi PIN baru'
                : 'Masukkan PIN'}
            </h1>
            <p className={'mb-0 mt-1 text-[12.5px] text-muted '
              + (stage === 'unlock' ? 'truncate' : 'leading-snug')}>
              {recover === 'sent'
                ? (user.email ? maskEmail(user.email) : name)
                : stage === 'create'
                  ? `PIN lama masih ${existingLen} angka. Buat PIN ${PIN_LEN} angka untuk menggantinya.`
                : stage === 'confirm'
                  ? `Ketik sekali lagi PIN ${PIN_LEN} angka yang sama.`
                : name}
            </p>
          </div>

          {recover === 'sent' ? (
            <div className="anim-rise mt-6" style={{ animationDelay: '170ms' }}>
              <p className="mb-0 mt-0 text-center text-[12.5px] leading-relaxed text-muted">
                Buka email dari Supabase di perangkat ini, lalu klik tautan pemulihannya. Setelah tautan
                dibuka, PIN perangkat ini otomatis terhapus dan kamu bisa membuat PIN baru.
              </p>
              {recoverMsg && (
                <p className="mb-0 mt-2 text-center text-[12px] font-semibold text-muted" aria-live="polite">
                  {recoverMsg}
                </p>
              )}
              <button type="button" onClick={sendRecoveryLink} disabled={busy}
                      className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-brand-600 px-4 text-[13px] font-bold text-white disabled:opacity-40">
                {busy ? 'Mengirim…' : 'Kirim ulang tautan'}
              </button>
              <button type="button" onClick={cancelRecovery}
                      className="mt-2 flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-line px-3 text-[12.5px] font-bold text-muted">
                Kembali ke PIN
              </button>
            </div>
          ) : (
            <>
              <div className="anim-rise mt-6" style={{ animationDelay: '170ms' }}>
                <PinPad key={reset} length={stage === 'unlock' ? existingLen : PIN_LEN}
                        onComplete={check} disabled={busy || (stage === 'unlock' && wait > 0)}
                        error={error} />
              </div>
            </>
          )}
        </div>

        {stage === 'unlock' && (
        <div className="mt-auto pt-6 text-center">
          {recover === 'sent' ? (
            <button type="button" onClick={signOut} disabled={busy}
                    className="cursor-pointer text-[12.5px] font-semibold text-muted underline underline-offset-4 transition-colors hover:text-ink disabled:opacity-40">
              Tidak bisa akses email? Keluar akun
            </button>
          ) : askOut ? (
            <div className="anim-fade rounded-2xl border border-line bg-white p-3 text-left">
              <p className="mb-0 mt-0 text-[12px] leading-relaxed text-muted">
                Kirim tautan pemulihan ke email untuk menghapus PIN perangkat ini, atau keluar akun dan
                masuk lagi. Datamu tetap aman di akunmu.
              </p>
              {recoverMsg && (
                <p className="mb-0 mt-2 text-[12px] font-semibold text-muted" aria-live="polite">{recoverMsg}</p>
              )}
              <div className="mt-2.5 flex flex-col gap-2">
                <button type="button" onClick={sendRecoveryLink} disabled={busy || !user.email}
                        className="flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl bg-brand-600 px-3 text-[12.5px] font-bold text-white disabled:opacity-40">
                  {busy ? 'Mengirim tautan…' : 'Kirim tautan ke email'}
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setAskOut(false); setRecoverMsg('') }}
                          className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border border-line px-3 text-[12.5px] font-bold text-muted">
                    Batal
                  </button>
                  <button type="button" onClick={signOut} disabled={busy}
                          className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[#C0453B] px-3 text-[12.5px] font-bold text-white disabled:opacity-50">
                    Keluar akun
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => { setAskOut(true); setRecoverMsg('') }}
                    className="cursor-pointer text-[12.5px] font-semibold text-muted underline underline-offset-4 transition-colors hover:text-ink">
              Lupa PIN?
            </button>
          )}
        </div>
        )}
      </div>
    </div>
  )
}
