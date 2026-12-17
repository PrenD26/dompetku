import { useCallback, useEffect, useState } from 'react'
import { App } from '@capacitor/app'
import { Row, Section } from '../ui/Controls'
import { rupiah } from '../../lib/util/format'
import { buatUsulan } from '../../lib/finance/notifTx'
import {
  notifAmbil, notifBukaAkses, notifBukaBaterai, notifBukaMulaiOtomatis, notifSegarkan, notifSelesai, notifStatus,
} from '../../lib/view/notifNative'

const TOMBOL = 'rounded-full px-3 py-1.5 text-[13px] font-semibold'

/* Halaman "Catat dari notifikasi" (khusus APK). Avara membaca notifikasi ShopeePay di HP ini, mengusulkan
   transaksinya, dan tidak menyimpan apa pun sebelum pengguna memeriksa di form Catat. `onCatat(prefill)` membuka
   form itu; `prefill.afterSave` menandai notifikasinya selesai hanya setelah transaksi benar-benar tersimpan. */
export default function NotifPage({ accounts = [], closing, onCatat }) {
  const [status, setStatus] = useState(undefined) // undefined = memeriksa, null = plugin tidak ada
  const [usulan, setUsulan] = useState([])

  const muat = useCallback(async () => {
    const st = await notifStatus()
    setStatus(st)
    if (!st?.akses) { setUsulan([]); return }
    await notifSegarkan()
    const { usulan: baru, buang } = buatUsulan(await notifAmbil(), { accounts })
    if (buang.length) notifSelesai(buang)
    setUsulan(baru)
  }, [accounts])

  /* Muat saat halaman dibuka dan setiap kembali dari layar pengaturan sistem. */
  useEffect(() => {
    muat()
    const h = App.addListener('resume', muat)
    return () => { h.then((x) => x.remove()).catch(() => {}) }
  }, [muat])

  const selesai = (u) => { notifSelesai(u.ids); setUsulan((l) => l.filter((x) => x.key !== u.key)) }
  const catat = (u) => {
    if (closing) return
    onCatat({
      ...u.prefill,
      afterSave: () => { notifSelesai(u.ids); setUsulan((l) => l.filter((x) => x.key !== u.key)) },
    })
  }

  if (status === undefined) return null
  if (status === null) {
    return (
      <Section>
        <Row icon="bell" tint="amber" title="Perlu APK terbaru" desc="Fitur ini belum ada di APK yang terpasang. Perbarui Avara dulu." />
      </Section>
    )
  }

  return (
    <>
      <Section>
        <Row icon="bell" tint="amber" title="Akses notifikasi"
             desc="Avara membaca notifikasi ShopeePay di HP ini saja dan hanya mengusulkan. Tidak ada yang tersimpan sebelum kamu periksa."
             value={status.akses ? (status.terhubung ? 'Aktif' : 'Menyambung…') : 'Mati'}
             onClick={() => notifBukaAkses()} />
        <Row icon="bolt" tint="purple" title="Mulai otomatis"
             desc={status.xiaomi ? 'Nyalakan Avara di daftar, agar tidak dimatikan sistem saat di latar belakang.' : 'Buka pengaturan aplikasi dan izinkan berjalan di latar belakang.'}
             onClick={() => notifBukaMulaiOtomatis()} />
        <Row icon="bolt" tint="green" title="Tanpa pembatasan baterai"
             desc="Pilih Izinkan, atau Tanpa pembatasan di pengaturan baterai aplikasi."
             value={status.baterai ? 'Aktif' : 'Dibatasi'}
             onClick={() => notifBukaBaterai()} />
      </Section>

      <Section label="Usulan transaksi">
        {!status.akses && (
          <Row title="Nyalakan akses notifikasi dulu" desc="Setelah menyala, transaksi ShopeePay yang muncul akan tampil di sini." />
        )}
        {status.akses && !usulan.length && (
          <Row title="Belum ada usulan" desc="Pembayaran ShopeePay yang berhasil akan muncul di sini beberapa detik setelah notifikasinya tampil." />
        )}
        {usulan.map((u) => (
          <Row key={u.key} title={rupiah(u.amount)}
               desc={`${u.kind === 'pengeluaran' ? 'Keluar' : 'Masuk'} · ${u.sumber} · ${u.date.slice(8)}/${u.date.slice(5, 7)} ${u.time}`}
               trailing={(
                 <span className="flex shrink-0 items-center gap-2">
                   <button type="button" className={TOMBOL + ' bg-[var(--inset)] text-muted'} onClick={() => selesai(u)}>Abaikan</button>
                   <button type="button" className={TOMBOL + ' bg-brand-600 text-white'} onClick={() => catat(u)}>Catat</button>
                 </span>
               )} />
        ))}
      </Section>
    </>
  )
}
