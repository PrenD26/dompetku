import { useState } from 'react'
import Icon from '../ui/Icon'
import { KCARD } from '../layout/KelolaHead'
import { pillBtn } from '../../lib/view/ui'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { rekap } from '../../lib/finance/rekap'
import { parseBelanja, simulasi } from '../../lib/finance/simulasi'
import { idSistem } from '../../lib/finance/kategoriSistem'
import { MAKS_INGIN, bersihkanIngin, hariIni } from '../../lib/finance/ingin'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { bagikanRekap } from '../../lib/view/rekapGambar'
import { toast } from '../../lib/view/toast'

const day = (s, opt = { day: 'numeric', month: 'short' }) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', opt)

export function Head({ title, sub, onClose }) {
  return (
    <div className="flex items-start justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 className="m-0 text-[22px] font-extrabold leading-tight">{title}</h2>
        {sub && <p className="m-0 mt-1 text-[13.5px] text-muted">{sub}</p>}
      </div>
      <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

export function Box({ label, value, note, tone = '' }) {
  return (
    <div className={KCARD + ' p-4'}>
      <p className="m-0 text-[13.5px] text-muted">{label}</p>
      <div className={'mt-0.5 text-[20px] font-extrabold tabular-nums ' + tone}>{value}</div>
      {note && <p className="m-0 mt-0.5 text-[13px] text-muted">{note}</p>}
    </div>
  )
}

export function RekapSheet({ d, onClose }) {
  useMasked()
  const [hide, setHide] = useState(true)
  const [busy, setBusy] = useState(false)
  const r = rekap({
    txs: d.txs, categories: d.base.categories, snapshots: d.base.snapshots,
    paydayDay: d.base.profile?.payday_day ?? null, skip: idSistem(d.base.categories),
  })
  const period = `${day(r.start)} – ${day(r.end, { day: 'numeric', month: 'short', year: 'numeric' })}`
  const boros = r.boros ? day(r.boros.date, { weekday: 'long', day: 'numeric', month: 'short' }) : 'Belum ada'

  const share = async () => {
    const hidden = hide
    const k = r.kekayaan
    setBusy(true)
    try {
      await bagikanRekap({
        period,
        hero: hidden ? (r.pctSisa == null ? '–' : `${r.pctSisa}%`) : maskedRupiah(r.sisa),
        heroLabel: hidden ? 'dari pemasukan tersisa' : 'sisa siklus ini',
        lines: [
          ['Naik paling tajam', r.naik ? `${r.naik.name}, +${r.naik.pct}%` : 'Tidak ada'],
          ['Hari paling boros', boros],
          ['Kekayaan', !k ? 'Belum ada data' : hidden ? (k.pct == null ? '–' : `${k.pct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(k.pct)}%`) : `${k.diff >= 0 ? '+' : '−'}${maskedRupiah(Math.abs(k.diff))}`],
        ],
      })
    } catch (e) {
      if (!/cancel|abort/i.test(`${e?.name} ${e?.message}`)) toast.error('Gambar belum bisa dibagikan.')
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-3">
      <Head title="Rekap siklus lalu" sub={period} onClose={onClose} />
      {r.empty ? <p className={KCARD + ' m-0 p-5 text-center text-muted'}>Belum ada catatan di siklus lalu.</p> : (
        <>
          <Box label="Sisa" value={maskedRupiah(r.sisa)} tone={r.sisa < 0 ? 'text-neg' : ''} note={`Masuk ${maskedRupiah(r.masuk)} · Keluar ${maskedRupiah(r.keluar)}`} />
          <Box label="Naik paling tajam" value={r.naik ? `${r.naik.name} +${r.naik.pct}%` : 'Tidak ada'}
               note={r.naik && `${maskedRupiah(r.naik.prev)} jadi ${maskedRupiah(r.naik.amount)}`} />
          <Box label="Hari paling boros" value={boros} note={r.boros && maskedRupiah(r.boros.amount)} />
          <Box label="Perubahan kekayaan" value={r.kekayaan ? `${r.kekayaan.diff >= 0 ? '+' : '−'}${maskedRupiah(Math.abs(r.kekayaan.diff))}` : 'Belum ada data'}
               note={r.kekayaan && `${maskedRupiah(r.kekayaan.before)} jadi ${maskedRupiah(r.kekayaan.after)}`} />
          <label className="flex min-h-11 items-center justify-between gap-3 px-2 text-[14px] font-semibold">
            Sembunyikan nominal di gambar
            <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-5 w-5" />
          </label>
          <button type="button" className={pillBtn + ' w-full'} disabled={busy} onClick={share}>Bagikan sebagai gambar</button>
        </>
      )}
    </div>
  )
}

const TONE = { aman: 'text-pos', ketat: 'text-[var(--amber)]', tunda: 'text-neg', kurang: 'text-neg' }

export function BeliSheet({ d, onClose, onCatat, awal = '', onSimpan }) {
  useMasked()
  const [text, setText] = useState(awal)
  const [busy, setBusy] = useState(false)
  const item = parseBelanja(text)
  const tersimpan = item && bersihkanIngin(d.ingin).some((x) => x.name.toLowerCase() === String(item.name).toLowerCase())

  const simpan = async () => {
    setBusy(true)
    try {
      if (bersihkanIngin(d.ingin).length >= MAKS_INGIN) throw new Error(`Daftar keinginan penuh (${MAKS_INGIN}).`)
      await simpanPrefAkun('avara_ingin', (lama) => [
        { id: Date.now().toString(36), name: String(item.name || 'Barang').slice(0, 60), price: item.amount, since: hariIni() },
        ...bersihkanIngin(lama),
      ])
      toast.success('Disimpan ke Daftar keinginan')
      onSimpan?.()
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
    }
    setBusy(false)
  }
  const s = item && simulasi({ amount: item.amount, total: d.total, safe: d.safe, cashflow: d.cashflow })
  return (
    <div className="flex flex-col gap-3">
      <Head title="Aman gak kalau beli ini?" onClose={onClose} />
      <label className={KCARD + ' block p-4 text-[13.5px] text-muted'}>
        Barang dan harganya
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="beli sepatu 600rb" enterKeyHint="done"
               className="mt-1 block min-h-11 w-full border-0 bg-transparent p-0 text-[18px] font-semibold text-ink outline-none" />
      </label>
      {s && (
        <>
          <div role="status" className={KCARD + ' p-4'}>
            <div className={'text-[21px] font-extrabold ' + TONE[s.verdict]}>{s.title}</div>
            <p className="m-0 mt-1 text-[14px] text-muted">{s.detail}</p>
          </div>
          {s.jatah && <Box label={`Jatah harian, ${s.jatah.days} hari lagi`} value={maskedRupiah(s.jatah.after)} note={`Sebelumnya ${maskedRupiah(s.jatah.before)}`} />}
          {s.akhir
            ? <Box label="Perkiraan saldo akhir siklus" value={maskedRupiah(s.akhir.after)} tone={s.akhir.after < 0 ? 'text-neg' : ''} note={`Sebelumnya ${maskedRupiah(s.akhir.before)}`} />
            : <Box label="Saldo setelah beli" value={maskedRupiah(s.sisaSaldo)} tone={s.sisaSaldo < 0 ? 'text-neg' : ''} />}
          <button type="button" className={pillBtn + ' w-full'} onClick={() => onCatat(item)}>Catat pembelian</button>
          <button type="button" disabled={busy || tersimpan} onClick={simpan}
                  className="min-h-11 w-full cursor-pointer rounded-full bg-brand-100 text-[14.5px] font-bold text-brand-600 disabled:opacity-60">
            {tersimpan ? 'Sudah ada di Daftar keinginan' : 'Simpan dulu ke Daftar keinginan'}
          </button>
        </>
      )}
    </div>
  )
}
