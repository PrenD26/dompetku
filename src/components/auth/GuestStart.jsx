import { useEffect, useRef, useState } from 'react'
import { signInGuest, guestErrorMessage } from '../../lib/auth/guest'
import { input, pillBtn, pillBtn2 } from '../../lib/view/ui'

/* Langkah nama di layar masuk. Sesudah berhasil, onAuthStateChange di App
   memasang sesi dan komponen ini otomatis dilepas. */
export default function GuestStart({ onBack }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const field = useRef(null)

  useEffect(() => { field.current?.focus() }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Isi namamu dulu.')
    if (!navigator.onLine) return setError('Masuk butuh internet.')
    setBusy(true)
    setError('')
    try {
      await signInGuest(name)
    } catch (err) {
      setError(guestErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="m-0 text-[18px] font-extrabold">Siapa namamu?</h2>
      <p className="mb-0 mt-2 text-[13px] leading-relaxed text-muted">
        Datamu terikat ke sesi tamu di perangkat ini, tanpa email. Tautkan akun Google kapan saja dari Profil supaya datamu aman dan tidak hilang.
      </p>
      <label htmlFor="guest-name" className="mb-1.5 mt-4 block text-[13px] font-semibold text-muted">Nama</label>
      <input id="guest-name" ref={field} className={input} value={name} maxLength={60} autoComplete="given-name"
             placeholder="misal: Budi" onChange={(e) => { setName(e.target.value); setError('') }} />
      {error && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}
      <button type="submit" className={pillBtn + ' mt-4 !min-h-14 w-full !text-[15px]'} disabled={busy || !name.trim()}>
        {busy ? 'Menyiapkan...' : 'Mulai'}
      </button>
      <button type="button" className={pillBtn2 + ' mt-2.5 !min-h-14 w-full !text-[15px]'} onClick={onBack} disabled={busy}>
        Kembali
      </button>
    </form>
  )
}
