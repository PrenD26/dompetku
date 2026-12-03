import { useState } from 'react'
import SegTabs from '../ui/SegTabs'
import GroupCreate from './GroupCreate'
import GroupJoin from './GroupJoin'

/* Satu lembar untuk dua jalan masuk: buat tabungan baru atau gabung dengan kode.
   Sebelumnya dua modal terpisah; isi form-nya tidak berubah. */
export default function GroupStart({ mode = 'create', onSaved, onClose }) {
  const [m, setM] = useState(mode)
  return (
    <div className="soft-form">
      <SegTabs label="Mulai tabungan" role="tablist" value={m} onChange={setM} className="mb-5"
               items={[{ key: 'create', label: 'Buat baru' }, { key: 'join', label: 'Gabung kode' }]} />
      {m === 'create'
        ? <GroupCreate onSaved={onSaved} onClose={onClose} />
        : <GroupJoin onSaved={onSaved} onClose={onClose} />}
    </div>
  )
}
