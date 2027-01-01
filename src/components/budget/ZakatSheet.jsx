import { useMemo, useState } from 'react'
import { goldDayLabel, useGoldLatest } from '../../lib/pasar/gold'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { hariIni } from '../../lib/finance/ingin'
import { hartaZakat, infoHaul, ringkasSedekah, zakatMal, zakatPenghasilan, NISAB_GRAM } from '../../lib/finance/zakat'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { toast } from '../../lib/view/toast'
import { input, pillBtn } from '../../lib/view/ui'
import { KCARD } from '../layout/KelolaHead'
import MoneyInput from '../ui/MoneyInput'
import { Box, Head } from './FiturSheets'

/* Zakat dan sedekah: perkiraan zakat penghasilan dan zakat mal (kadar 2,5%, nisab 85 gram emas), pengingat haul,
   dan total zakat/sedekah yang sudah dicatat tahun ini. Hitungannya di `lib/finance/zakat.js`. Harga emas dari
   Antam (terbaru yang terbaca) dan boleh diisi sendiri. Haul disimpan di metadata akun `avara_zakat`. */

const PIL = 'min-h-10 cursor-pointer rounded-full px-3.5 text-[13px] font-bold disabled:opacity-60 '
const tgl = (s) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

function Hasil({ r, nisabLabel, nama, onCatat }) {
  if (!r.siap) return <p className="m-0 text-[13.5px] text-muted">Isi harga emas dulu supaya nisab bisa dihitung.</p>
  return (
    <div role="status">
      <div className={'text-[21px] font-extrabold tabular-nums ' + (r.wajib ? 'text-pos' : '')}>
        {r.wajib ? `Zakat ${maskedRupiah(r.zakat)}` : 'Belum wajib zakat'}
      </div>
      <p className="m-0 mt-1 text-[13.5px] text-muted">
        {r.wajib ? `2,5% dari ${maskedRupiah(r.nilai)}. ` : `${maskedRupiah(r.nilai)} masih di bawah nisab. `}
        {nisabLabel} {maskedRupiah(r.nisab)}.
      </p>
      {r.wajib && (
        <button type="button" onClick={() => onCatat({ amount: r.zakat, name: nama })} className={PIL + 'mt-2.5 bg-brand-100 text-brand-600'}>
          Catat pembayaran
        </button>
      )}
    </div>
  )
}

export default function ZakatSheet({ d, onClose, onCatat }) {
  useMasked()
  const emas = useGoldLatest('Antam')
  const todayKey = hariIni()
  const [harga, setHarga] = useState('')
  const [busy, setBusy] = useState(false)
  const rincian = useMemo(
    () => hartaZakat({ kas: d.total, holdings: d.holdings ?? [], debts: d.debts ?? [] }),
    [d.total, d.holdings, d.debts],
  )
  const [peng, setPeng] = useState(() => String(Math.round(Number(d.masukSiklus) || 0) || ''))
  const [harta, setHarta] = useState(() => String(Math.round(rincian.harta) || ''))
  const [haulIn, setHaulIn] = useState(d.zakat?.haul ?? '')

  const hargaGram = Number(harga) || emas?.buy || 0
  const penghasilan = zakatPenghasilan({ penghasilan: Number(peng) || 0, hargaGram })
  const mal = zakatMal({ harta: Number(harta) || 0, hargaGram })
  const haul = infoHaul(d.zakat?.haul, todayKey)
  const tahun = Number(todayKey.slice(0, 4))
  const sedekah = useMemo(() => ringkasSedekah(d.txs ?? [], d.base?.categories ?? [], tahun), [d.txs, d.base?.categories, tahun])
  const haulSah = /^\d{4}-\d{2}-\d{2}$/.test(haulIn) && haulIn <= todayKey

  const simpanHaul = async (nilai) => {
    setBusy(true)
    try {
      await simpanPrefAkun('avara_zakat', () => (nilai ? { haul: nilai } : null))
      if (!nilai) setHaulIn('')
      toast.success(nilai ? 'Haul disimpan' : 'Haul dihapus')
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-3">
      <Head title="Zakat dan sedekah" sub="Perkiraan saja. Pastikan lagi ke lembaga zakat atau ustaz." onClose={onClose} />

      <div className={KCARD + ' p-4'}>
        <p className="m-0 text-[13.5px] text-muted">Harga emas per gram</p>
        <MoneyInput bare large value={harga} onChange={setHarga} placeholder={emas?.buy ? new Intl.NumberFormat('id-ID').format(emas.buy) : '0'} />
        <p className="m-0 mt-1 text-[13px] text-muted">
          {harga ? 'Diisi sendiri.' : emas?.buy ? `Antam, ${goldDayLabel(emas.day)}. Isi kalau mau memakai harga lain.` : 'Harga emas belum terbaca. Isi sendiri.'}
          {' '}Nisab = {NISAB_GRAM} gram emas.
        </p>
      </div>

      <div className={KCARD + ' flex flex-col gap-3 p-4'}>
        <h3 className="m-0 text-[16px] font-extrabold">Zakat penghasilan</h3>
        <label className="block text-[13.5px] text-muted">
          Penghasilan sebulan
          <MoneyInput bare large value={peng} onChange={setPeng} />
          <span className="text-[13px]">Awalnya pemasukan siklus ini. Ubah kalau gajimu belum masuk.</span>
        </label>
        <Hasil r={penghasilan} nisabLabel="Nisab bulanan" nama="Zakat penghasilan" onCatat={onCatat} />
      </div>

      <div className={KCARD + ' flex flex-col gap-3 p-4'}>
        <h3 className="m-0 text-[16px] font-extrabold">Zakat mal</h3>
        <label className="block text-[13.5px] text-muted">
          Harta yang dihitung
          <MoneyInput bare large value={harta} onChange={setHarta} />
          <span className="text-[13px]">
            Kas {maskedRupiah(rincian.kas)} · investasi {maskedRupiah(rincian.investasi)} · piutang {maskedRupiah(rincian.piutang)} · hutang −{maskedRupiah(rincian.hutang)}.
            Rumah, kendaraan, barang, dan perhiasan pribadi tidak dihitung.
          </span>
        </label>
        <Hasil r={mal} nisabLabel="Nisab tahunan" nama="Zakat mal" onCatat={onCatat} />
        <p className="m-0 text-[13px] text-muted">Zakat mal wajib bila hartamu sudah mencapai nisab selama setahun (haul).</p>
      </div>

      <div className={KCARD + ' flex flex-col gap-2.5 p-4'}>
        <h3 className="m-0 text-[16px] font-extrabold">Pengingat haul</h3>
        {haul ? (
          <p role="status" className="m-0 text-[14.5px]">
            <b className={haul.hari <= 30 ? 'text-[var(--amber)]' : ''}>{haul.hari === 0 ? 'Haul jatuh hari ini' : `Haul ${haul.hari} hari lagi`}</b>
            <span className="text-muted"> · {tgl(haul.tanggal)}</span>
          </p>
        ) : (
          <p className="m-0 text-[13.5px] text-muted">Isi tanggal hartamu mulai mencapai nisab. Pengingatnya tampil di sini, dan berulang tiap tahun.</p>
        )}
        <input type="date" value={haulIn} max={todayKey} onChange={(e) => setHaulIn(e.target.value)} className={input} aria-label="Tanggal harta mulai mencapai nisab" />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !haulSah || haulIn === d.zakat?.haul} onClick={() => simpanHaul(haulIn)} className={PIL + 'bg-brand-100 text-brand-600'}>Simpan tanggal</button>
          {d.zakat?.haul && <button type="button" disabled={busy} onClick={() => simpanHaul('')} className={PIL + 'text-neg'}>Hapus</button>}
        </div>
      </div>

      <Box label={`Zakat dan sedekah ${sedekah.tahun}`} value={maskedRupiah(sedekah.total)}
           note={sedekah.jumlah ? `Zakat ${maskedRupiah(sedekah.zakat)} · sedekah lain ${maskedRupiah(sedekah.sedekah)} · ${sedekah.jumlah} catatan` : 'Belum ada catatan. Kategori atau catatan berisi zakat, sedekah, infaq, donasi, atau amal ikut dihitung.'} />
      <button type="button" className={pillBtn + ' w-full'} onClick={() => onCatat({ amount: 0, name: 'Sedekah' })}>Catat sedekah</button>
    </div>
  )
}
