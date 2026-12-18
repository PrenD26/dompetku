import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'

export default function GroupJoin({ onSaved }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim()) return setError('Masukkan kode undangan')
    setBusy(true)
    const { data, error } = await supabase.rpc('join_group', { p_code: code })
    setBusy(false)
    if (error) return setError(error.message)
    if (!data) return setError('Kode undangan tidak ditemukan')
    onSaved(data)
    toast.success('Berhasil bergabung')
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 px-1 text-xl font-extrabold">Gabung ke tabungan</h3>
      <p className="mb-0 mt-1 px-1 text-[13px] leading-relaxed text-muted">
        Minta kode undangan ke pembuat tabungan, lalu tempel di sini.
      </p>

      <div className="mt-5 rounded-card bg-[var(--chip2)] px-4 py-4 text-center">
        <label htmlFor="grp-kode" className="block text-xs text-muted">Kode undangan</label>
        <input id="grp-kode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXXX-XXXXX"
               autoCapitalize="characters" autoComplete="off"
               className="mt-1.5 h-12 w-full bg-transparent p-0 text-center text-[26px] font-extrabold uppercase tracking-[0.18em] text-brand-600 placeholder:text-muted focus:outline-none" />
      </div>
      <p className="mb-0 mt-3.5 px-1 text-xs leading-relaxed text-muted">Satu tabungan bisa diisi sampai 5 anggota.</p>

      <button className={pillBtn + ' mt-6 w-full'} disabled={busy}>{busy ? 'Memeriksa...' : 'Gabung'}</button>
    </form>
  )
}
