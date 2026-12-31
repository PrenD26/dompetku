import { useState } from 'react'
import { MAKS_ALARM, bersihkanAlarm, namaAlarm, tercapai } from '../../lib/pasar/alarm'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { rupiah } from '../../lib/util/format'
import { done } from '../../lib/view/toast'
import { btn, card } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import Icon from '../ui/Icon'

/* Alarm harga: kartu di detail Pasar (`AlarmHarga`) dan daftar semua alarm di tab Pasar (`DaftarAlarm`). */

const teks = (a) => `${a.dir === 'bawah' ? 'Turun ke' : 'Naik ke'} ${rupiah(a.price)}`

function useSimpan() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const simpan = async (ubah, pesan) => {
    setBusy(true)
    setError('')
    try {
      await simpanPrefAkun('avara_alarm', (lama) => ubah(bersihkanAlarm(lama)))
      done(pesan)
      return true
    } catch (err) {
      setError(err.message || 'Gagal menyimpan alarm')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, simpan }
}

function Baris({ a, title, busy, onDelete, onOpen }) {
  return (
    <div className="flex items-center gap-2 border-t border-line py-2 first:border-t-0">
      <button type="button" onClick={onOpen} disabled={!onOpen}
              className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default">
        <span className="block truncate text-[14px] font-bold">{title}</span>
        <span className={'block truncate text-[12px] tabular-nums ' + (a.hit ? 'font-bold text-pos' : 'text-muted')}>
          {a.hit ? `Tercapai · ${teks(a)}` : teks(a)}
        </span>
      </button>
      <button type="button" aria-label={`Hapus alarm ${title}`} disabled={busy} onClick={onDelete}
              className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
        <Icon name="trash" size={16} />
      </button>
    </div>
  )
}

const hapus = (simpan, a) => simpan((list) => list.filter((x) => x.id !== a.id), 'Alarm dihapus')

export function AlarmHarga({ kind, code, price, alarms }) {
  const [value, setValue] = useState('')
  const { busy, error, setError, simpan } = useSimpan()
  const semua = bersihkanAlarm(alarms)
  const milik = semua.filter((a) => a.kind === kind && a.code === code)
  const target = Number(value) || 0
  const dir = target < price ? 'bawah' : 'atas'

  const tambah = async (e) => {
    e.preventDefault()
    if (!(target > 0)) return
    if (semua.length >= MAKS_ALARM) return setError(`Maksimal ${MAKS_ALARM} alarm. Hapus salah satu dulu.`)
    const baru = { id: Date.now().toString(36), kind, code, dir, price: target, hit: null }
    if (tercapai(baru, price)) return setError('Harga sekarang sudah di angka itu.')
    if (await simpan((list) => [...list, baru], 'Alarm dipasang')) setValue('')
  }

  return (
    <section className={card + ' !py-4'}>
      <h2 className="m-0 text-[15px] font-bold text-ink">Alarm harga</h2>
      <p className="mb-2 mt-1 text-[12px] leading-relaxed text-muted">Dicek saat Avara dibuka, bukan saat tertutup.</p>
      {milik.map((a) => <Baris key={a.id} a={a} title={namaAlarm(a)} busy={busy} onDelete={() => hapus(simpan, a)} />)}
      <form onSubmit={tambah} className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="alarm-harga" className="sr-only">Harga alarm</label>
          <MoneyInput id="alarm-harga" value={value} onChange={(v) => { setValue(v); setError('') }} placeholder="Harga" />
        </div>
        <button type="submit" className={btn + ' shrink-0'} disabled={busy || !(target > 0)}>Pasang</button>
      </form>
      {target > 0 && !error && (
        <p className="mb-0 mt-1.5 text-[12px] text-muted">Kabari kalau harga {dir === 'bawah' ? 'turun' : 'naik'} ke {rupiah(target)}.</p>
      )}
      {error && <p role="alert" className="mb-0 mt-1.5 text-[12px] text-neg">{error}</p>}
    </section>
  )
}

export function DaftarAlarm({ alarms, onOpen }) {
  const { busy, error, simpan } = useSimpan()
  const semua = bersihkanAlarm(alarms)
  if (!semua.length) return null
  return (
    <section className={card + ' mb-3 !px-5 !py-4'}>
      <h2 className="m-0 mb-1 text-[15px] font-bold text-ink">Alarm harga</h2>
      {semua.map((a) => (
        <Baris key={a.id} a={a} title={namaAlarm(a)} busy={busy} onDelete={() => hapus(simpan, a)}
               onOpen={() => onOpen({ kind: a.kind, id: a.code })} />
      ))}
      {error && <p role="alert" className="mb-0 mt-1.5 text-[12px] text-neg">{error}</p>}
    </section>
  )
}
