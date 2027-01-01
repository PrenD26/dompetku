import { useMemo, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { DEFAULT_LOOK } from '../../lib/finance/goalLook'
import { TAHUN_MAKS, proyeksi, tabunganPerlu, tonggak } from '../../lib/finance/proyeksi'
import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import { toast } from '../../lib/view/toast'
import { pillBtn } from '../../lib/view/ui'
import { KCARD } from '../layout/KelolaHead'
import MoneyInput from '../ui/MoneyInput'
import { Box, Head } from './FiturSheets'

/* Simulasi tujuan jangka panjang: dua arah. "Nilai akhir" = kalau menabung sekian per bulan, jadi berapa dan
   berapa nilainya dalam uang hari ini. "Target" = agar punya sekian, berapa yang ditabung per bulan. Imbal hasil dan
   inflasi adalah asumsi yang bisa diubah. Hitungannya di `lib/finance/proyeksi.js`. */

const angka = (s) => {
  const v = Number(String(s).replace(',', '.'))
  return Number.isFinite(v) ? v : 0
}
const persen = (s) => s.replace(/[^\d.,-]/g, '').slice(0, 5)
const KOLOM = 'mt-1 block min-h-11 w-full border-0 bg-transparent p-0 text-[18px] font-semibold text-ink outline-none'
const TAB = 'min-h-10 flex-1 cursor-pointer rounded-full px-3 text-[13.5px] font-bold '

function Isian({ label, children, note }) {
  return (
    <label className={KCARD + ' block p-4 text-[13.5px] text-muted'}>
      {label}
      {children}
      {note && <span className="mt-0.5 block text-[13px]">{note}</span>}
    </label>
  )
}

export default function ProyeksiSheet({ d, onClose }) {
  useMasked()
  const [mode, setMode] = useState('nilai')
  const [awal, setAwal] = useState('')
  const [bulanan, setBulanan] = useState('')
  const [target, setTarget] = useState('')
  const [nama, setNama] = useState('')
  const [tahun, setTahun] = useState('10')
  const [imbal, setImbal] = useState('6')
  const [inflasi, setInflasi] = useState('4')
  const [sesuai, setSesuai] = useState(true)
  const [busy, setBusy] = useState(false)

  const lama = Math.min(TAHUN_MAKS, Math.max(0, Math.round(angka(tahun))))
  const asumsi = { awal: Number(awal) || 0, imbal: angka(imbal), inflasi: angka(inflasi), tahun: lama }
  const nilai = useMemo(
    () => (mode === 'nilai' && lama >= 1 && (Number(bulanan) > 0 || Number(awal) > 0) ? proyeksi({ ...asumsi, bulanan: Number(bulanan) || 0 }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, awal, bulanan, imbal, inflasi, lama],
  )
  const perlu = useMemo(
    () => (mode === 'target' && lama >= 1 && Number(target) > 0 ? tabunganPerlu({ ...asumsi, target: Number(target), sesuaiInflasi: sesuai }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, awal, target, imbal, inflasi, lama, sesuai],
  )

  const buatTujuan = async () => {
    setBusy(true)
    try {
      if (!navigator.onLine) throw new Error('Menyimpan butuh internet.')
      const { error } = await supabase.from('savings_goals').insert({
        user_id: d.userId, account_id: null, name: (nama.trim() || 'Tujuan jangka panjang').slice(0, 60), target_amount: perlu.targetNominal, ...DEFAULT_LOOK,
      })
      if (error) throw error
      await d.load()
      toast.success('Jadi tujuan tabungan')
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
    }
    setBusy(false)
  }

  const akhir = nilai?.akhir
  return (
    <div className="flex flex-col gap-3">
      <Head title="Simulasi jangka panjang" sub="Hasilnya perkiraan dari asumsimu, bukan janji hasil." onClose={onClose} />
      <div className="flex gap-2" role="group" aria-label="Jenis simulasi">
        <button type="button" aria-pressed={mode === 'nilai'} onClick={() => setMode('nilai')}
                className={TAB + (mode === 'nilai' ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>Nilai akhir</button>
        <button type="button" aria-pressed={mode === 'target'} onClick={() => setMode('target')}
                className={TAB + (mode === 'target' ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>Target</button>
      </div>

      {mode === 'target' && (
        <>
          <Isian label="Nama tujuan (untuk tujuan tabungan)">
            <input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={60} placeholder="Dana pendidikan" enterKeyHint="done" className={KOLOM} />
          </Isian>
          <Isian label="Target (uang hari ini)"><MoneyInput bare large value={target} onChange={setTarget} /></Isian>
        </>
      )}
      <Isian label="Tabungan sekarang"><MoneyInput bare large value={awal} onChange={setAwal} /></Isian>
      {mode === 'nilai' && <Isian label="Ditabung per bulan"><MoneyInput bare large value={bulanan} onChange={setBulanan} /></Isian>}
      <Isian label={`Lama, tahun (1 sampai ${TAHUN_MAKS})`}>
        <input value={tahun} inputMode="numeric" onChange={(e) => setTahun(e.target.value.replace(/\D/g, '').slice(0, 2))} className={KOLOM} />
      </Isian>
      <div className="grid grid-cols-2 gap-3">
        <Isian label="Imbal hasil per tahun (%)" note="Isi sesuai perkiraanmu.">
          <input value={imbal} inputMode="decimal" onChange={(e) => setImbal(persen(e.target.value))} className={KOLOM} />
        </Isian>
        <Isian label="Inflasi per tahun (%)" note="Bawaan 4%. Ubah bila perlu.">
          <input value={inflasi} inputMode="decimal" onChange={(e) => setInflasi(persen(e.target.value))} className={KOLOM} />
        </Isian>
      </div>
      {mode === 'target' && (
        <label className="flex min-h-11 items-center justify-between gap-3 px-2 text-[14px] font-semibold">
          Sesuaikan target dengan inflasi
          <input type="checkbox" checked={sesuai} onChange={(e) => setSesuai(e.target.checked)} className="h-5 w-5" />
        </label>
      )}

      {akhir && (
        <>
          <Box label={`Nilai setelah ${akhir.tahun} tahun`} value={maskedRupiah(akhir.nominal)} note={`Setoran ${maskedRupiah(akhir.setoran)} · hasil ${maskedRupiah(akhir.hasil)}`} />
          <Box label="Nilai dalam uang hari ini" value={maskedRupiah(akhir.riil)} note={asumsi.inflasi > 0 ? `Daya beli setelah inflasi ${asumsi.inflasi}% per tahun` : 'Tanpa inflasi, sama dengan nilai di atas'} />
          <div className={KCARD + ' p-4 text-[13.5px]'}>
            <div className="grid grid-cols-3 gap-2 font-bold text-muted"><span>Tahun</span><span className="text-right">Nominal</span><span className="text-right">Uang hari ini</span></div>
            {tonggak(nilai.baris, 6).map((b) => (
              <div key={b.tahun} className="mt-1.5 grid grid-cols-3 gap-2 tabular-nums">
                <span>{b.tahun}</span><span className="text-right">{maskedRingkas(b.nominal)}</span><span className="text-right">{maskedRingkas(b.riil)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {perlu && (
        <>
          {perlu.tercapai
            ? <Box label="Ditabung per bulan" value={maskedRupiah(0)} note="Tabungan sekarang sudah cukup untuk mencapai target." />
            : <Box label="Perlu ditabung per bulan" value={maskedRupiah(perlu.bulanan)} note={`Selama ${lama} tahun`} />}
          {sesuai && asumsi.inflasi > 0 && (
            <Box label={`Target jadi ${maskedRupiah(perlu.targetNominal)}`} value={maskedRupiah(Number(target))} note={`Karena inflasi, uang sebanyak ini hari ini setara ${maskedRupiah(perlu.targetNominal)} di tahun ke-${lama}.`} tone="text-muted" />
          )}
          <button type="button" className={pillBtn + ' w-full'} disabled={busy} onClick={buatTujuan}>Buat tujuan tabungan</button>
        </>
      )}
      {!akhir && !perlu && <p className={KCARD + ' m-0 p-5 text-center text-[14px] text-muted'}>{mode === 'nilai' ? 'Isi tabungan per bulan dan lamanya.' : 'Isi target dan lamanya.'}</p>}
    </div>
  )
}
