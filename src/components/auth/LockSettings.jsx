import { useEffect, useState } from 'react'
import { lockInfo, setPin, tryPin, waitText, removeLock, pinLength, PIN_LEN, bioOn, setBio, BIO_MAX_GAGAL } from '../../lib/auth/lock'
import { bioStatus, bioTanya, bioTersedia } from '../../lib/view/bioNative'
import { Section, Row, Switch } from '../ui/Controls'
import { btn2 } from '../../lib/view/ui'
import { ask } from '../../lib/view/confirm'
import { toast } from '../../lib/view/toast'
import PinPad from './PinPad'

const STEP = {
  verify: { title: 'Masukkan PIN sekarang', hint: 'Untuk memastikan yang mengganti PIN memang kamu.' },
  create: { title: `Buat PIN ${PIN_LEN} angka`, hint: 'Angka ini diminta tiap kali aplikasi dibuka.' },
  confirm: { title: 'Ulangi PIN baru', hint: 'Ketik sekali lagi angka yang sama.' },
}

/* Pengaturan kunci aplikasi di dalam Profil. Semua data disimpan di perangkat ini
   (`lib/lock.js`) — tidak ikut tersinkron ke akun. */
export default function LockSettings({ user }) {
  const uid = user.id
  const [info, setInfo] = useState(() => lockInfo(uid))
  const [step, setStep] = useState('main')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reset, setReset] = useState(0)
  /* Sidik jari (hanya APK): null = tidak ditampilkan (web atau APK lama). */
  const [bio, setBioState] = useState(() => ({ status: null, on: bioOn(uid) }))
  useEffect(() => {
    if (!bioTersedia()) return
    let batal = false
    bioStatus().then((st) => { if (!batal && st) setBioState((b) => ({ ...b, status: st.status })) })
    return () => { batal = true }
  }, [])
  /* Konfigurasi lama masih 6 angka; papan verifikasi harus mengikuti panjang
     yang tersimpan, sedangkan PIN baru selalu PIN_LEN. */
  const existingLen = pinLength(uid)

  const open = (s) => { setStep(s); setDraft(''); setError(''); setReset((r) => r + 1) }
  const back = () => { setStep('main'); setDraft(''); setError('') }

  const handle = async (pin) => {
    if (busy) return
    if (step === 'verify') {
      setBusy(true)
      const res = await tryPin(uid, pin)
      setBusy(false)
      if (!res.ok) {
        setError(res.waitS > 0 ? `PIN salah. Coba lagi dalam ${waitText(res.waitS)}.` : 'PIN sekarang salah.')
        setReset((r) => r + 1)
        return
      }
      open('create')
      return
    }
    if (step === 'create') {
      /* Jangan pakai open('confirm') di sini: open() mengosongkan draft.
         Urutannya penting — draft harus terisi setelah papan direset. */
      setStep('confirm')
      setDraft(pin)
      setError('')
      setReset((r) => r + 1)
      return
    }
    // confirm
    if (pin !== draft) {
      setError('PIN belum sama. Ulangi dari awal.')
      setReset((r) => r + 1)
      setDraft('')
      setStep('create')
      return
    }
    setBusy(true)
    try {
      await setPin(uid, pin)
      setInfo(lockInfo(uid))
      /* Sesi ini baru saja membuat PIN — jangan langsung dikunci sendiri. */
      window.dispatchEvent(new Event('avara:unlocked'))
      toast.success('PIN tersimpan dan akan diminta saat aplikasi dibuka.', { duration: 4000 })
      back()
    } catch (e) {
      setError(e.message || 'PIN gagal disimpan.')
      setReset((r) => r + 1)
    }
    setBusy(false)
  }

  /* Menyalakan sidik jari meminta sidik jari sekali dulu, supaya terbukti jalan di HP ini sebelum dipercaya. */
  const toggleBio = async (v) => {
    if (!v) {
      setBio(uid, false); setBioState((b) => ({ ...b, on: false }))
      toast.success('Sidik jari dimatikan.', { duration: 2500 })
      return
    }
    const hasil = await bioTanya({ judul: 'Aktifkan sidik jari', sub: 'Tempelkan jari untuk mencoba', batal: 'Batal', maks: BIO_MAX_GAGAL })
    if (hasil === 'ok') {
      setBio(uid, true)
      setBioState((b) => ({ ...b, on: true }))
      toast.success('Sidik jari aktif. PIN tetap jadi cadangan.', { duration: 3000 })
    } else if (hasil && hasil !== 'batal') {
      toast.error('Sidik jari belum berhasil dibaca. Coba lagi.', { duration: 3500 })
    }
  }

  const turnOff = async () => {
    const ok = await ask('PIN akan dihapus dari HP ini.',
      { title: 'Matikan kunci?', confirm: 'Matikan', danger: true })
    if (!ok) return
    removeLock(uid)
    setInfo(lockInfo(uid))
    setBioState((b) => ({ ...b, on: false }))
    toast.success('Kunci dimatikan.', { duration: 2500 })
  }

  return (
    <div className="anim-fade">
      {/* Satu saklar menggantikan kartu status + "Buat PIN" + "Matikan kunci":
          menyalakan membuka pembuatan PIN, mematikan meminta konfirmasi. */}
      <Section label="Kunci">
        <Row icon="lock" tint="green" title="Kunci aplikasi"
             trailing={<Switch checked={info.enabled} label="Kunci aplikasi"
                               onChange={(v) => (v ? open('create') : turnOff())} />} />
      </Section>
      <p className="mb-0 mt-2 px-2 text-[12px] leading-relaxed text-muted">
        {info.enabled
          ? `PIN ${existingLen} angka, diminta saat aplikasi dibuka. `
          : 'Buat PIN supaya aplikasi tidak bisa dibuka orang lain. '}
    
      </p>
      {info.enabled && existingLen !== PIN_LEN && (
        <p className="mb-0 mt-2 px-2 text-[12px] leading-snug text-muted">
          PIN perangkat ini masih {existingLen} angka. Ubah PIN untuk memakai {PIN_LEN} angka.
        </p>
      )}

      {info.enabled && (
        <Section>
          {bio.status && (
            <Row icon="fingerprint" tint="purple" title="Buka dengan sidik jari"
                 desc={bio.status === 'ok' ? 'PIN tetap diminta lagi setelah sidik jari gagal 3 kali.'
                   : bio.status === 'belum_daftar' ? 'Belum ada sidik jari terdaftar. Daftarkan dulu di pengaturan HP.'
                   : 'HP ini tidak punya sidik jari yang bisa dipakai.'}
                 trailing={<Switch checked={bio.on && bio.status === 'ok'} label="Buka dengan sidik jari"
                                   disabled={bio.status !== 'ok'} onChange={toggleBio} />} />
          )}
          <Row icon="av-pencil" tint="blue" title="Ubah PIN" onClick={() => open('verify')} />
          <Row icon="lock" tint="slate" title="Kunci sekarang"
               onClick={() => window.dispatchEvent(new Event('avara:lock'))} />
        </Section>
      )}

      {step !== 'main' && (
        <div className="anim-fade mt-4 rounded-card border border-line bg-white p-4">
          <h3 className="m-0 text-[15px] font-extrabold tracking-tight">{STEP[step].title}</h3>
          <p className="mb-0 mt-1 text-[11.5px] leading-snug text-muted">{STEP[step].hint}</p>
          <div className="mt-4">
            <PinPad key={reset} length={step === 'verify' ? existingLen : PIN_LEN}
                    onComplete={handle} disabled={busy} error={error} />
          </div>
          <button className={btn2 + ' mt-3 w-full'} onClick={back}>Batal</button>
        </div>
      )}
    </div>
  )
}
