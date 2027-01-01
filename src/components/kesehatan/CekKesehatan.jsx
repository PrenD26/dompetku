import { useState } from 'react'
import KelolaHead, { KCARD } from '../layout/KelolaHead'
import { supabase } from '../../lib/data/supabase'
import { DEFAULT_LOOK } from '../../lib/finance/goalLook'
import { SEHAT } from '../../lib/finance/kesehatan'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'

const NAMA_TUJUAN = 'Dana darurat'
const angka = (v) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 })
const tgl = (s) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

/* Garis empat ruas (atau sebanyak yang bisa dihitung): hijau = sehat, merah = belum. */
export function RuasSehat({ sehat, jumlah }) {
  return (
    <span aria-hidden="true" className="flex gap-1.5">
      {Array.from({ length: jumlah }, (_, i) => (
        <span key={i} className={'h-2.5 flex-1 rounded-full ' + (i < sehat ? 'bg-[var(--pos)]' : 'bg-[var(--neg)]')} />
      ))}
    </span>
  )
}

function Baris({ judul, syarat, nilai, status, baik }) {
  return (
    <div className="flex items-center gap-3 py-4 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{judul}</span>
        <span className="block text-[12.5px] text-muted">{syarat}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[20px] font-extrabold tabular-nums">{nilai ?? '-'}</span>
        <span className={'block text-[12.5px] font-bold ' + (nilai == null ? 'text-muted' : baik ? 'text-pos' : 'text-neg')}>
          {nilai == null ? 'Belum cukup data' : status}
        </span>
      </span>
    </div>
  )
}

export default function CekKesehatan({ data, goals = [], userId, onChanged, onTujuan, onTarget, tahun, onClose }) {
  useMasked()
  const [busy, setBusy] = useState(false)
  const { darurat, menabung, cicilan, naik, sehat, jumlah } = data
  const sudahAda = goals.some((g) => String(g.name).trim().toLowerCase() === NAMA_TUJUAN.toLowerCase())

  const buatTujuan = async () => {
    setBusy(true)
    try {
      if (!navigator.onLine) throw new Error('Menyimpan butuh internet.')
      const { error } = await supabase.from('savings_goals').insert({
        user_id: userId, account_id: null, name: NAMA_TUJUAN, target_amount: darurat.target, ...DEFAULT_LOOK,
      })
      if (error) throw error
      await onChanged()
      toast.success('Tujuan Dana darurat dibuat')
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
    }
    setBusy(false)
  }

  return (
    <>
      <KelolaHead title="Cek kesehatan" onBack={onClose} />
      <div className="mt-4 flex flex-col gap-3">
        <div className={KCARD + ' p-5'}>
          <div className="text-[28px] font-extrabold leading-tight">{jumlah ? `${sehat} dari ${jumlah} sehat` : 'Belum cukup data'}</div>
          {jumlah > 0 && <div className="mt-3"><RuasSehat sehat={sehat} jumlah={jumlah} /></div>}
          <p className="m-0 mt-2.5 text-[12.5px] text-muted">
            {data.bulanData ? `Dari rata-rata ${data.bulanData} bulan terakhir` : 'Muncul setelah ada catatan satu bulan penuh.'}
          </p>
        </div>

        {darurat && (
          <div className={KCARD + ' p-5'}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-bold">Dana darurat</span>
              <span className={'rounded-full px-3 py-1 text-[12px] font-bold ' + (darurat.sehat ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg')}>
                {darurat.sehat ? 'Sehat' : 'Kurang'}
              </span>
            </div>
            <div className="mt-1 text-[26px] font-extrabold tabular-nums">{angka(darurat.bulan)} bulan</div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--chip)]">
              <div className={'h-full rounded-full ' + (darurat.sehat ? 'bg-[var(--pos)]' : 'bg-[var(--neg)]')}
                   style={{ width: `${Math.min(100, (darurat.bulan / SEHAT.darurat) * 100)}%` }} />
            </div>
            <p className="m-0 mt-2 text-[13px] text-muted">
              {darurat.sehat
                ? `Uangmu cukup untuk ${SEHAT.darurat} bulan pengeluaran atau lebih.`
                : `Sisihkan ${maskedRupiah(darurat.perBulan)} per bulan agar jadi ${SEHAT.darurat} bulan dalam ${darurat.lamanya} bulan.`}
            </p>
            {!darurat.sehat && (
              sudahAda
                ? <button type="button" className={pillBtn2 + ' mt-3'} onClick={onTujuan}>Lihat tujuan tabungan</button>
                : <button type="button" className={pillBtn2 + ' mt-3'} disabled={busy} onClick={buatTujuan}>Buat tujuan tabungan</button>
            )}
          </div>
        )}

        <div className={KCARD + ' px-5'}>
          <Baris judul="Rasio menabung" syarat={`Sehat bila ${SEHAT.menabung}% atau lebih`}
                 nilai={menabung && `${menabung.pct}%`} status={menabung?.sehat ? 'Sehat' : 'Kurang'} baik={menabung?.sehat} />
          <Baris judul="Porsi cicilan" syarat={`Sehat bila ${SEHAT.cicilan}% atau kurang`}
                 nilai={cicilan && `${cicilan.pct}%`} status={cicilan?.sehat ? 'Sehat' : 'Terlalu besar'} baik={cicilan?.sehat} />
          <Baris judul="Total kekayaan"
                 syarat={!naik ? 'Dibanding 3 bulan lalu' : naik.tigaBulan ? 'Dibanding 3 bulan lalu' : `Dibanding ${tgl(naik.sejak)}`}
                 nilai={naik && `${naik.pct > 0 ? '+' : ''}${naik.pct}%`} status={naik?.sehat ? (naik.pct ? 'Naik' : 'Tetap') : 'Turun'} baik={naik?.sehat} />
        </div>

        <button type="button" className={pillBtn + ' w-full'} onClick={onTarget}>Lihat target {tahun}</button>
      </div>
    </>
  )
}
