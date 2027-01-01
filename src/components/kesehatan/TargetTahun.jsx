import { useMemo, useState } from 'react'
import KelolaHead, { KCARD } from '../layout/KelolaHead'
import Modal from '../ui/Modal'
import MoneyInput from '../ui/MoneyInput'
import { kemajuanTarget, rataTahunLalu } from '../../lib/finance/kesehatan'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const STATUS = {
  awal: ['Baru mulai', 'text-muted'],
  sesuai: ['Sesuai jalur', 'text-pos'],
  tercapai: ['Tercapai', 'text-pos'],
  tertinggal: ['Tertinggal', 'text-neg'],
  boros: ['Lewat jalur', 'text-neg'],
  lewat: ['Lewat batas', 'text-neg'],
}
const tgl = (s) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })

/* Satu kartu target: angka, batang kemajuan, dan garis "seharusnya sampai sini hari ini". */
function Kartu({ judul, status, nilai, ekor, porsi, posisi, children }) {
  const [teks, warna] = STATUS[status]
  return (
    <div className={KCARD + ' p-5'}>
      <div className="flex justify-between gap-3">
        <span className="text-[15px] font-bold">{judul}</span>
        <span className={'text-[12.5px] font-bold ' + warna}>{teks}</span>
      </div>
      <div className="mt-1">
        <span className="text-[28px] font-extrabold tabular-nums">{maskedRingkas(nilai)}</span>{' '}
        <span className="text-[13px] text-muted">{ekor}</span>
      </div>
      <div className="relative mt-2.5 h-2.5 rounded-full bg-[var(--chip)]" role="img" aria-label={`${judul}: ${Math.round(porsi * 100)} persen`}>
        <div className={'h-full rounded-full ' + (warna === 'text-neg' ? 'bg-[var(--neg)]' : 'bg-brand-500')} style={{ width: `${porsi * 100}%` }} />
        {posisi > 0 && posisi < 1 && <span aria-hidden="true" className="absolute -top-[3px] h-4 w-0.5 bg-ink" style={{ left: `${posisi * 100}%` }} />}
      </div>
      {children}
    </div>
  )
}

function BatangBulan({ deret }) {
  const puncak = Math.max(1, ...deret)
  return (
    <div className="mt-3.5 flex items-end gap-1" role="img"
         aria-label={'Tabungan per bulan: ' + deret.map((v, i) => `${BULAN[i]} ${maskedRupiah(v)}`).join(', ')}>
      {deret.map((v, i) => (
        <span key={BULAN[i]} className="flex min-w-0 max-w-12 flex-1 flex-col items-center gap-1">
          <span className="flex h-11 w-full items-end">
            <span className={'w-full rounded-md ' + (v < 0 ? 'bg-[var(--neg)]' : i === deret.length - 1 ? 'bg-brand-500' : 'bg-brand-500/40')}
                  style={{ height: v < 0 ? 4 : Math.max(4, (v / puncak) * 44) }} />
          </span>
          <span className="text-[10.5px] text-muted">{BULAN[i]}</span>
        </span>
      ))}
    </div>
  )
}

function Isian({ label, note, value, onChange, id }) {
  return (
    <div className="flex flex-col gap-1.5 px-1">
      <label htmlFor={id} className="text-[13px] text-muted">{label}</label>
      <div className="rounded-2xl border border-line bg-[var(--surface)] px-4 py-3">
        <MoneyInput bare id={id} value={value} onChange={onChange} />
      </div>
      {note && <span className="text-[12.5px] text-muted">{note}</span>}
    </div>
  )
}

function AturSheet({ tahun, lama, rata, bersih, today, onClose }) {
  useMasked()
  const [tabungan, setTabungan] = useState(String(lama.tabungan || ''))
  const [batas, setBatas] = useState(String(lama.batas || ''))
  const [kekayaan, setKekayaan] = useState(String(lama.kekayaan || ''))
  const [busy, setBusy] = useState(false)

  const simpan = async () => {
    setBusy(true)
    try {
      /* Titik awal kekayaan bersih dicatat sekali, saat target kekayaan pertama kali dibuat. */
      const isi = {
        tabungan: Number(tabungan) || 0, batas: Number(batas) || 0, kekayaan: Number(kekayaan) || 0,
        ...(Number(kekayaan) ? { awal: lama.awal ?? bersih, sejak: lama.sejak ?? today } : {}),
      }
      await simpanPrefAkun('avara_target', (semua) => ({ ...semua, [tahun]: isi }))
      onClose()
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="m-0 px-1 text-[20px] font-extrabold">Atur target {tahun}</h2>
      <Isian id="t-tabungan" label="Tabungan setahun" value={tabungan} onChange={setTabungan}
             note={Number(tabungan) ? `Sekitar ${maskedRingkas(Number(tabungan) / 12)} per bulan` : null} />
      <Isian id="t-batas" label="Batas pengeluaran setahun" value={batas} onChange={setBatas}
             note={rata ? `Rata-rata ${tahun - 1} kamu ${maskedRingkas(rata)} per bulan` : null} />
      <Isian id="t-kekayaan" label={`Kekayaan bersih di akhir ${tahun}`} value={kekayaan} onChange={setKekayaan}
             note={`Sekarang ${maskedRingkas(bersih)}`} />
      <p className="m-0 px-1 text-[12.5px] text-muted">Kosongkan yang tidak ingin kamu pakai.</p>
      <button type="button" className={pillBtn + ' w-full'} disabled={busy} onClick={simpan}>Simpan target</button>
    </div>
  )
}

export default function TargetTahun({ tahun, today, targets, txs, categories, bersih, onClose }) {
  useMasked()
  const [atur, setAtur] = useState(false)
  const lembar = useHeldPanel(atur || null)
  useViewLayer(atur, () => setAtur(false), 'sheet')
  const lama = targets?.[tahun] ?? {}
  const p = useMemo(() => kemajuanTarget({ target: targets?.[tahun], txs, categories, bersih, today, tahun }),
    [targets, txs, categories, bersih, today, tahun])
  const kosong = !p.tabungan && !p.batas && !p.kekayaan

  return (
    <>
      <KelolaHead title={`Target ${tahun}`} onBack={onClose}
                  right={kosong ? null : (
                    <button type="button" onClick={() => setAtur(true)}
                            className="h-11 shrink-0 cursor-pointer rounded-full border border-line bg-[var(--surface)] px-5 text-[13px] font-bold text-ink">
                      Atur
                    </button>
                  )} />
      <div className="mt-4 flex flex-col gap-3">
        {kosong && (
          <div className={KCARD + ' p-6 text-center'}>
            <p className="m-0 text-sm text-muted">Pasang target tabungan, batas pengeluaran, atau kekayaan bersih untuk {tahun}.</p>
            <button type="button" className={pillBtn + ' mt-4'} onClick={() => setAtur(true)}>Atur target</button>
          </div>
        )}
        {p.tabungan && (
          <Kartu judul="Tabungan" status={p.tabungan.status} nilai={p.tabungan.nilai} porsi={p.tabungan.porsi} posisi={p.posisi}
                 ekor={`dari ${maskedRingkas(p.tabungan.target)}`}>
            {p.tabungan.deret.length > 0 && <BatangBulan deret={p.tabungan.deret} />}
          </Kartu>
        )}
        {p.batas && (
          <Kartu judul="Batas pengeluaran" status={p.batas.status} nilai={p.batas.nilai} porsi={p.batas.porsi} posisi={p.posisi}
                 ekor={`dari ${maskedRingkas(p.batas.target)}`}>
            <p className="m-0 mt-2.5 text-[13px] text-muted">
              {p.batas.status === 'lewat'
                ? `Sudah lewat ${maskedRingkas(p.batas.nilai - p.batas.target)} dari batas.`
                : `Sisa jatah ${maskedRingkas(p.batas.jatah)} per bulan sampai Desember.`}
            </p>
          </Kartu>
        )}
        {p.kekayaan && (
          <Kartu judul="Kekayaan bersih" status={p.kekayaan.status} nilai={p.kekayaan.nilai} porsi={p.kekayaan.porsi} posisi={0}
                 ekor={`menuju ${maskedRingkas(p.kekayaan.target)}`}>
            <p className="m-0 mt-2.5 text-[13px] text-muted">
              {!p.kekayaan.sejak || p.kekayaan.sejak <= `${tahun}-01-07` ? 'Awal tahun' : `Saat target dibuat (${tgl(p.kekayaan.sejak)})`} {maskedRingkas(p.kekayaan.awal)}.
              {' '}{p.kekayaan.naik >= 0 ? 'Sudah naik' : 'Turun'} {maskedRingkas(Math.abs(p.kekayaan.naik))}.
            </p>
          </Kartu>
        )}
      </div>
      {lembar.mounted && (
        <Modal closing={lembar.closing} label={`Atur target ${tahun}`} onClose={() => setAtur(false)} smooth>
          <AturSheet tahun={tahun} lama={lama} rata={rataTahunLalu(txs, categories, tahun)} bersih={bersih} today={today} onClose={() => setAtur(false)} />
        </Modal>
      )}
    </>
  )
}
