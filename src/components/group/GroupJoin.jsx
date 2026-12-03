import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn, pillBtn2, input, label } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'

export default function GroupJoin({ onSaved, onClose }) {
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
    onSaved(data)
  toast.success('Berhasil bergabung')
  }

  return (
    <form onSubmit={submit}>
      <h3 className="text-lg font-extrabold">Gabung dengan kode</h3>
      <label className={label}>Kode undangan</label>
      <input className={input + ' uppercase tracking-widest'} value={code}
             onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXXX-XXXXX" />
      <div className="mt-6 flex gap-2">
        <button type="button" className={pillBtn2 + ' px-6'} onClick={onClose}>Batal</button>
        <button className={pillBtn + ' flex-1'} disabled={busy}>{busy ? 'Memeriksa...' : 'Gabung'}</button>
      </div>
    </form>
  )
}