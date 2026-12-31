import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { HARI_TUNGGU, bersihkanIngin, hariIni, umur } from '../../lib/finance/ingin'
import { statusIngin } from '../../lib/finance/inginAman'
import { DEFAULT_LOOK } from '../../lib/finance/goalLook'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { done } from '../../lib/view/toast'
import { pillBtn } from '../../lib/view/ui'
import { KCARD } from '../layout/KelolaHead'
import Icon from '../ui/Icon'

const PIL = 'min-h-10 cursor-pointer rounded-full px-3.5 text-[13px] font-bold disabled:opacity-60 '
const STATUS_STYLE = {
  aman: { chip: 'bg-[var(--ok-bg)] text-pos', icon: 'check' },
  'tunggu-gajian': { chip: 'bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] text-[var(--amber)]', icon: 'clock' },
  'geser-bulan-depan': { chip: 'bg-[var(--alert-bg)] text-neg', icon: 'alert' },
}

export default function InginSheet({ d, onClose, onCek }) {
  useMasked()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = bersihkanIngin(d.ingin)

  const jalankan = async (kerja, pesan) => {
    setBusy(true)
    setError('')
    try {
      await kerja()
      done(pesan)
    } catch (err) {
      setError(err.message || 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }
  const ubah = (fn) => simpanPrefAkun('avara_ingin', (lama) => fn(bersihkanIngin(lama)))
  const buang = (x) => jalankan(() => ubah((l) => l.filter((y) => y.id !== x.id)), 'Dihapus dari daftar')
  const tunda = (x) => jalankan(() => ubah((l) => l.map((y) => (y.id === x.id ? { ...y, since: hariIni() } : y))), 'Diingatkan lagi minggu depan')
  const jadiTujuan = (x) => jalankan(async () => {
    if (!navigator.onLine) throw new Error('Menyimpan butuh internet.')
    const { data, error: err } = await supabase.from('savings_goals').insert({
      user_id: d.userId, account_id: null, name: x.name.slice(0, 60), target_amount: x.price, ...DEFAULT_LOOK,
    }).select('id').single()
    if (err) throw err
    try {
      await ubah((l) => l.filter((y) => y.id !== x.id))
    } catch (e) {
      /* Daftar gagal diubah: tujuan yang baru dibuat dibuang supaya tidak dobel saat dicoba lagi. */
      await supabase.from('savings_goals').delete().eq('id', data.id)
      throw e
    }
    await d.load()
  }, 'Jadi tujuan tabungan')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="m-0 text-[22px] font-extrabold leading-tight">Daftar keinginan</h2>
          <p className="m-0 mt-1 text-[13.5px] text-muted">Ditanya lagi setelah {HARI_TUNGGU} hari, saat Avara dibuka.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
          <Icon name="x" size={16} />
        </button>
      </div>
      {list.length === 0 && (
        <p className={KCARD + ' m-0 p-5 text-center text-[14px] text-muted'}>Belum ada. Tambahkan lewat tombol di bawah.</p>
      )}
      {list.map((x) => {
        const hari = umur(x)
        const tanya = hari >= HARI_TUNGGU
        const st = statusIngin(x, d)
        const gaya = st ? STATUS_STYLE[st.status] : null
        return (
          <div key={x.id} className={KCARD + ' p-4'}>
            <div className="flex items-baseline justify-between gap-3">
              <b className="min-w-0 truncate text-[16px]">{x.name}</b>
              <b className="shrink-0 text-[15px] tabular-nums">{maskedRupiah(x.price)}</b>
            </div>
            <p className={'m-0 mt-0.5 text-[12.5px] ' + (tanya ? 'font-bold text-[var(--amber)]' : 'text-muted')}>
              {tanya ? 'Masih mau?' : `Ditanya lagi ${HARI_TUNGGU - hari} hari lagi`}
            </p>
            {st && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ' + gaya.chip}>
                  <Icon name={gaya.icon} size={12} />
                  {st.label}
                </span>
                <span className="text-[12px] text-muted">{st.note}</span>
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => onCek(x)} className={PIL + 'bg-brand-100 text-brand-600'}>Aman gak?</button>
              <button type="button" disabled={busy} onClick={() => jadiTujuan(x)} className={PIL + 'bg-brand-100 text-brand-600'}>Jadi tujuan</button>
              {tanya && <button type="button" disabled={busy} onClick={() => tunda(x)} className={PIL + 'bg-[var(--chip)] text-brand-600'}>Masih mau</button>}
              <button type="button" disabled={busy} onClick={() => buang(x)} className={PIL + 'text-neg'}>Buang</button>
            </div>
          </div>
        )
      })}
      {error && <p role="alert" className="m-0 px-1 text-[13px] text-neg">{error}</p>}
      <button type="button" className={pillBtn + ' w-full'} onClick={() => onCek(null)}>Tambah keinginan</button>
    </div>
  )
}
