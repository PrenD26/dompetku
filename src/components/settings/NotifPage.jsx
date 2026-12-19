import { useCallback, useEffect, useRef, useState } from 'react'
import { App } from '@capacitor/app'
import { Row, Section, Switch } from '../ui/Controls'
import { rupiah } from '../../lib/util/format'
import { buatUsulan } from '../../lib/finance/notifTx'
import { bacaCache } from '../../lib/finance/notifBalasAi'
import { jalankanAiBalasan } from '../../lib/view/notifBalasRun'
import {
  notifAmbil, notifBukaAkses, notifBukaBaterai, notifBukaIzin, notifBukaMulaiOtomatis, notifCatatCepat, notifSegarkan,
  notifSelesai, notifStatus,
} from '../../lib/view/notifNative'

const TOMBOL = 'rounded-full px-3 py-1.5 text-[13px] font-semibold'

/* Halaman "Catat dari notifikasi" (khusus APK). Avara membaca notifikasi ShopeePay di HP ini, mengusulkan
   transaksinya, dan tidak menyimpan apa pun sebelum pengguna memeriksa di form Catat. `onCatat(prefill)` membuka
   form itu; `prefill.afterSave` menandai notifikasinya selesai hanya setelah transaksi benar-benar tersimpan.
   Halaman ini juga memuat saklar "Catat cepat" (notifikasi tetap dengan kolom balas): teks yang diketik di sana
   muncul di daftar usulan yang sama dan diperiksa dulu sebelum tersimpan. */
const LABEL_JENIS = { pengeluaran: 'Keluar', pemasukan: 'Masuk', transfer: 'Pindah' }

export default function NotifPage({ accounts = [], categories = [], rules, lastAccountId, userId, closing, onCatat }) {
  const [status, setStatus] = useState(undefined) // undefined = memeriksa, null = plugin tidak ada
  const [usulan, setUsulan] = useState([])
  const [ditolak, setDitolak] = useState(false)
  const putaran = useRef(0)

  const muat = useCallback(async () => {
    const st = await notifStatus()
    setStatus(st)
    if (!st) { setUsulan([]); return }
    if (st.akses) await notifSegarkan()
    /* Antrean juga berisi balasan "Catat cepat", yang tidak butuh akses notifikasi. */
    const items = await notifAmbil()
    const ctx = { accounts, categories, rules, lastAccountId }
    const buat = () => buatUsulan(items, { ...ctx, aiCache: bacaCache(userId) })
    const ini = ++putaran.current
    const { usulan: baru, buang } = buat()
    if (buang.length) notifSelesai(buang)
    setUsulan(baru)
    /* Ketikan bebas ("kemarin beli kopi 2rb tunai") yang tidak terbaca parser dipahami Avara AI; daftarnya diperbarui bila ada hasil. */
    if (await jalankanAiBalasan(items, { ...ctx, userId }) && ini === putaran.current) setUsulan(buat().usulan)
  }, [accounts, categories, rules, lastAccountId, userId])

  const ubahCepat = async () => {
    const mau = !status?.catatCepat
    const r = await notifCatatCepat(mau)
    setDitolak(mau && (!r || r.ditolak === true || r.aktif === false))
    setStatus(await notifStatus())
  }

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

  const izinMati = status.catatCepat && status.izinNotif === false
  return (
    <>
      <Section label="Catat cepat">
        <Row icon="bell" tint="green" title="Balas dari notifikasi"
             desc={'Notifikasi tetap untuk mencatat cepat. Ketik bebas, misalnya kemarin beli kopi 2rb tunai. Hasilnya diperiksa dulu.'}
             trailing={<Switch checked={Boolean(status.catatCepat)} label="Catat cepat lewat notifikasi" onChange={ubahCepat} />} />
        {(ditolak || izinMati) && (
          <Row icon="bell" tint="amber" title="Izin notifikasi mati"
               desc="Nyalakan izin notifikasi Avara di pengaturan HP agar notifikasinya muncul."
               onClick={() => notifBukaIzin()} />
        )}
      </Section>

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
        {!status.akses && !usulan.length && (
          <Row title="Belum ada usulan" desc="Nyalakan akses notifikasi untuk transaksi ShopeePay, atau ketik lewat Catat cepat di atas." />
        )}
        {status.akses && !usulan.length && (
          <Row title="Belum ada usulan" desc="Pembayaran ShopeePay yang berhasil dan balasan Catat cepat akan muncul di sini." />
        )}
        {usulan.map((u) => (
          <Row key={u.key} title={u.gagal ? 'Tidak terbaca' : rupiah(u.amount)}
               desc={u.gagal
                 ? `${u.gagal} · "${u.catatan}"`
                 : `${LABEL_JENIS[u.kind] ?? 'Masuk'} · ${u.sumber} · ${u.date.slice(8)}/${u.date.slice(5, 7)}${u.bedaHari ? ' (beda hari)' : ` ${u.time}`}${u.catatan ? ` · ${u.catatan}` : ''}`}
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
