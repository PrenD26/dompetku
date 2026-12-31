import { useCallback, useEffect, useState } from 'react'
import { App } from '@capacitor/app'
import { Row, Section, Switch } from '../ui/Controls'
import { toast } from '../../lib/view/toast'
import { pengingatAktif, setCocokNotif, setPengingat } from '../../lib/view/pengingat'
import { cocokNotifAktif } from '../../lib/view/cocokSaldo'
import {
  notifBukaIzin, notifCatatCepat, notifMintaIzin, notifStatus, notifUpdate,
} from '../../lib/view/notifNative'

/* Pengaturan > Notifikasi (khusus APK). Satu izin Android di atas untuk semua fitur,
   lalu saklar tiap fitur. Akses pembaca notifikasi ShopeePay tetap di halaman Catat otomatis. */
export default function NotifSettings({ userId }) {
  const [status, setStatus] = useState(undefined) // undefined = memeriksa, null = plugin tidak ada
  const [ingat, setIngat] = useState(() => pengingatAktif(userId))
  const [cocok, setCocok] = useState(() => cocokNotifAktif(userId))

  const muat = useCallback(async () => {
    setStatus(await notifStatus())
    setIngat(pengingatAktif(userId))
    setCocok(cocokNotifAktif(userId))
  }, [userId])

  useEffect(() => {
    muat()
    const h = App.addListener('resume', muat)
    return () => { h.then((x) => x.remove()).catch(() => {}) }
  }, [muat])

  const ubahIzin = async (mau) => {
    if (mau) {
      const r = await notifMintaIzin()
      if (!r?.granted) toast.error('Izinkan notifikasi Avara di pengaturan HP.')
    } else {
      await notifBukaIzin()
    }
    setStatus(await notifStatus())
  }

  const ubahPengingat = async (mau) => {
    try {
      if (!(await setPengingat(userId, mau))) return toast.error('Izinkan notifikasi Avara di pengaturan HP.')
      setIngat(mau)
      /* Jadwal disusun ulang oleh usePengingat. */
      window.dispatchEvent(new Event('avara:pengingat'))
      toast.success(mau ? 'Pengingat dinyalakan' : 'Pengingat dimatikan', { id: 'saved' })
    } catch { toast.error('Pengingat belum bisa diatur.') }
  }

  const ubahCocok = async (mau) => {
    try {
      if (!(await setCocokNotif(userId, mau))) return toast.error('Izinkan notifikasi Avara di pengaturan HP.')
      setCocok(mau)
      /* Jadwal disusun ulang oleh usePengingat. */
      window.dispatchEvent(new Event('avara:pengingat'))
      toast.success(mau ? 'Pengingat cocokkan saldo dinyalakan' : 'Pengingat cocokkan saldo dimatikan', { id: 'saved' })
    } catch { toast.error('Pengingat cocokkan saldo belum bisa diatur.') }
  }

  const ubahUpdate = async (mau) => {
    const r = await notifUpdate(mau)
    if (!r) return toast.error('Pembaruan aplikasi belum bisa diatur.')
    setStatus(await notifStatus())
    toast.success(mau ? 'Pembaruan aplikasi dinyalakan' : 'Pembaruan aplikasi dimatikan', { id: 'saved' })
  }

  const ubahCepat = async (mau) => {
    const r = await notifCatatCepat(mau)
    if (!r || (mau && (r.ditolak === true || r.aktif === false))) toast.error('Izinkan notifikasi Avara di pengaturan HP.')
    setStatus(await notifStatus())
  }

  if (status === undefined) return null
  if (status === null) {
    return (
      <Section>
        <Row icon="bell" tint="amber" title="Perlu APK terbaru" desc="Perbarui Avara dulu." />
      </Section>
    )
  }

  const izin = Boolean(status.izinNotif)
  const mati = !izin
  return (
    <>
      <Section>
        <Row icon="bell" tint="amber" title="Izin notifikasi"
             desc="Satu izin untuk pengingat, pembaruan, dan catat cepat."
             trailing={<Switch checked={izin} label="Izin notifikasi" onChange={ubahIzin} />} />
        {mati && (
          <Row icon="bell" tint="amber" title="Pengaturan notifikasi HP"
               desc="Nyalakan notifikasi Avara di sana."
               onClick={() => notifBukaIzin()} />
        )}
      </Section>

      <Section label="Fitur">
        <Row icon="bell" tint="pink" title="Pengingat jatuh tempo"
             desc="Tagihan, transaksi berulang, dan pajak aset yang jatuh tempo."
             trailing={<Switch checked={izin && ingat} label="Pengingat jatuh tempo" disabled={mati} onChange={ubahPengingat} />} />
        <Row icon="av-check-circle" tint="teal" title="Pengingat cocokkan saldo"
             desc="Seminggu sekali menanyakan saldo asli tiap wallet."
             trailing={<Switch checked={izin && cocok} label="Pengingat cocokkan saldo" disabled={mati} onChange={ubahCocok} />} />
        <Row icon="set-update" tint="blue" title="Pembaruan aplikasi"
             desc="Beri tahu bila ada versi APK baru."
             trailing={<Switch checked={izin && Boolean(status.update)} label="Pembaruan aplikasi" disabled={mati} onChange={ubahUpdate} />} />
        <Row icon="bell" tint="green" title="Catat cepat"
             desc="Ketik transaksi dari bilah notifikasi."
             trailing={<Switch checked={izin && Boolean(status.catatCepat)} label="Catat cepat" disabled={mati} onChange={ubahCepat} />} />
      </Section>
    </>
  )
}
