import { useState } from 'react'
import { saveBackupFile } from '../../lib/data/backup'
import { forgetUser } from '../../lib/data/offline'
import { signInExisting } from '../../lib/auth/guest'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import Modal from '../ui/Modal'

/* Penautan ditolak karena akun Google itu sudah punya data. Dua akun tidak
   digabung (saldo dan wallet bisa ganda); pengguna memilih: masuk ke akun itu
   (data tamu diunduh dulu sebagai berkas) atau tetap jadi tamu. */
export default function GuestConflict({ user, onDismiss }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async () => {
    setBusy(true)
    setError('')
    try {
      await saveBackupFile(user)
      forgetUser() // cache lokal milik sesi tamu tidak perlu tersisa
      const { error: err } = await signInExisting()
      if (err) throw err
    } catch (e) {
      setError(e.message || 'Gagal. Periksa koneksi lalu coba lagi.')
      setBusy(false)
    }
  }

  return (
    <Modal label="Akun Google sudah punya data" onClose={busy ? undefined : onDismiss}>
      <h2 className="m-0 text-[22px] font-extrabold leading-tight tracking-tight">Akun Google ini sudah punya data</h2>
      <p className="mb-0 mt-3 text-[14px] leading-relaxed text-muted">
        Akun yang kamu pilih sudah dipakai di Avara dan punya datanya sendiri. Dua akun tidak digabung supaya saldo dan wallet tidak ganda.
      </p>
      <p className="mb-0 mt-3 text-[14px] leading-relaxed text-muted">
        Kalau kamu masuk ke akun itu, data tamu di perangkat ini tidak ikut. Kami unduh dulu cadangannya sebagai berkas, jadi tidak hilang diam-diam.
        Memulihkan berkas itu ke akun yang sudah ada akan menimpa isinya.
      </p>
      {error && <p role="alert" className="mb-0 mt-3 text-sm text-neg">{error}</p>}
      <button type="button" className={pillBtn + ' mt-5 !min-h-14 w-full !text-[15px]'} onClick={go} disabled={busy}>
        {busy ? 'Menyiapkan...' : 'Unduh cadangan & masuk ke akun itu'}
      </button>
      <button type="button" className={pillBtn2 + ' mt-2.5 !min-h-14 w-full !text-[15px]'} onClick={onDismiss} disabled={busy}>
        Tetap jadi tamu
      </button>
    </Modal>
  )
}
