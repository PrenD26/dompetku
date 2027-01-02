import { useEffect, useMemo, useState } from 'react'
import { bacaPerjalanan, simpanPerjalanan, fotoTujuan } from '../../lib/finance/perjalanan'
import { ringkas, susun } from '../../lib/finance/perjalananLihat'
import { RekapPerjalananModal } from '../ringkasan/AvaraWrappedModal'
import { TripDetail, TripForm, TripList, TripPicker } from './TripViews'

const today = () => new Date().toLocaleDateString('en-CA')
const blank = () => ({ name: '', destination: '', start: today(), end: today(), budget: '', status: 'active', links: {}, photo: null })

export default function TripPanel({ userId, txs = [], onClose }) {
  const [trips, setTrips] = useState([])
  const [selected, setSelected] = useState(null)
  const [picking, setPicking] = useState(false)
  const [form, setForm] = useState(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [rekap, setRekap] = useState(false)
  useEffect(() => { setTrips(bacaPerjalanan(userId)); setSelected(null); setForm(null); setPicking(false) }, [userId])

  const save = (next) => {
    try { simpanPerjalanan(userId, next); setTrips(next); return true } catch { setMsg('Penyimpanan gagal. Periksa ruang penyimpanan HP.'); return false }
  }
  const update = (trip) => save(trips.map((t) => (t.id === trip.id ? trip : t)))
  const trip = trips.find((t) => t.id === selected)
  const hari = today()
  const stats = useMemo(() => (trip ? ringkas(trip, txs) : null), [trip, txs])
  const bagian = useMemo(() => susun(trips, hari), [trips, hari])

  /* Foto tujuan dicari sekali per perjalanan lalu disimpan bersamanya. */
  useEffect(() => {
    if (!trip || trip.photo || !trip.destination) return undefined
    const controller = new AbortController()
    let live = true
    setPhotoBusy(true)
    fotoTujuan(trip.destination, controller.signal).then((photo) => {
      if (live && photo) {
        setTrips((old) => {
          const next = old.map((t) => (t.id === trip.id ? { ...t, photo } : t))
          try { simpanPerjalanan(userId, next) } catch { /* diamkan */ }
          return next
        })
      }
    }).catch(() => {}).finally(() => { if (live) setPhotoBusy(false) })
    return () => { live = false; controller.abort() }
  }, [trip?.id, trip?.destination, userId])

  const eligible = trip
    ? txs.filter((t) => t.kind === 'pengeluaran' && t.occurred_on >= trip.start && t.occurred_on <= trip.end).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))
    : []
  const toggle = (tx) => {
    const links = { ...trip.links }
    if (links[tx.id]) delete links[tx.id]
    else links[tx.id] = { category: 'Lainnya', share: Number(tx.amount) || 0 }
    update({ ...trip, links })
  }
  const changeLink = (tx, patch) => update({ ...trip, links: { ...trip.links, [tx.id]: { ...trip.links[tx.id], ...patch } } })

  const submit = (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.destination.trim() || form.end < form.start) { setMsg('Isi nama, tujuan, dan tanggal dengan benar.'); return }
    const item = {
      ...form, name: form.name.trim(), destination: form.destination.trim(), budget: Math.max(0, Number(form.budget) || 0),
      photo: form.destination.trim() === trip?.destination ? form.photo : null, id: form.id || crypto.randomUUID(),
    }
    if (save(form.id ? trips.map((t) => (t.id === item.id ? item : t)) : [item, ...trips])) { setSelected(item.id); setForm(null); setMsg('') }
  }

  const toggleDone = () => {
    const selesai = trip.status === 'active'
    if (update({ ...trip, status: selesai ? 'done' : 'active' }) && selesai) setRekap(true)
  }

  if (form) return <TripForm form={form} setForm={setForm} onSubmit={submit} onCancel={() => { setForm(null); setMsg('') }} msg={msg} />
  if (!trip) {
    return <TripList trips={trips} bagian={bagian} today={hari} hitung={(t) => ringkas(t, txs)} msg={msg} onBack={onClose}
                     onOpen={(id) => { setSelected(id); setMsg('') }} onNew={() => setForm(blank())} />
  }
  if (picking) {
    return <TripPicker trip={trip} eligible={eligible} stats={stats} onToggle={toggle} onChange={changeLink} onBack={() => setPicking(false)} />
  }
  return (
    <>
      <TripDetail trip={trip} stats={stats} photoBusy={photoBusy} today={hari} msg={msg}
                  onBack={() => { setSelected(null); setMsg('') }} onEdit={() => setForm(trip)} onPick={() => setPicking(true)}
                  onToggleDone={toggleDone} onRekap={() => setRekap(true)} />
      <RekapPerjalananModal open={rekap} onClose={() => setRekap(false)} trip={trip} txs={txs} />
    </>
  )
}
