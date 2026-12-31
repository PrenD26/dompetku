import { useMemo, useState } from 'react'
import KelolaHead, { KCARD } from '../layout/KelolaHead'
import SegTabs from '../ui/SegTabs'
import Modal from '../ui/Modal'
import RincianBarang from './RincianBarang'
import { arah, daftarBarang, gabungkan, kunciNama, pisahkan, urutMirip } from '../../lib/finance/hargaBarang'
import { useAliasBarang } from '../../lib/data/useAliasBarang'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'

const tgl = (s) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const SARING = [{ key: 'semua', label: 'Semua' }, { key: 'naik', label: 'Naik' }, { key: 'turun', label: 'Turun' }]
const WARNA = { naik: 'text-neg', turun: 'text-pos', tetap: 'text-muted', baru: 'text-muted' }

function Garis({ barang }) {
  const harga = barang.riwayat.slice(-6).map((r) => r.harga)
  if (harga.length < 2) return <span className="w-12 shrink-0" />
  const min = Math.min(...harga)
  const rentang = Math.max(...harga) - min
  const d = 'M' + harga.map((h, i) => `${(2 + (i * 44) / (harga.length - 1)).toFixed(1)} ${(rentang ? 18 - ((h - min) / rentang) * 14 : 11).toFixed(1)}`).join('L')
  return (
    <svg width="48" height="22" viewBox="0 0 48 22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
         className={'shrink-0 ' + WARNA[arah(barang)]}>
      <path d={d} />
    </svg>
  )
}

/* Lembar "Barang yang sama?": centang nama lain milik barang ini, lalu beri satu nama. */
function GabungSheet({ barang, daftar, onSimpan, onClose }) {
  const [pilih, setPilih] = useState(() => new Set())
  const [nama, setNama] = useState(barang.nama)
  const [cari, setCari] = useState('')
  const [busy, setBusy] = useState(false)
  const calon = urutMirip(daftar, barang).filter((x) => pilih.has(x.kunci) || x.kunci.includes(kunciNama(cari))).slice(0, 30)
  const toggle = (k) => setPilih((s) => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n })
  return (
    <div className="flex flex-col gap-3">
      <h2 className="m-0 px-1 text-[20px] font-extrabold">Barang yang sama?</h2>
      <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari barang" aria-label="Cari barang"
             className="h-12 rounded-full border border-line bg-[var(--surface)] px-5 text-[15px] text-ink outline-none" />
      <div className="flex max-h-[34vh] flex-col gap-2 overflow-y-auto">
        {calon.map((x) => (
          <label key={x.kunci} className="flex min-h-[52px] shrink-0 cursor-pointer items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-2">
            <input type="checkbox" checked={pilih.has(x.kunci)} onChange={() => toggle(x.kunci)} className="h-5 w-5 shrink-0 accent-[var(--a500)]" />
            <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{x.nama}</span>
            <span className="shrink-0 text-[12px] text-muted">{x.akhir.toko}</span>
          </label>
        ))}
        {!calon.length && <p className="m-0 p-4 text-center text-[13px] text-muted">Tidak ada barang lain.</p>}
      </div>
      <label className="flex flex-col gap-1.5 px-1 text-[13px] text-muted">
        Nama barang
        <input value={nama} maxLength={60} onChange={(e) => setNama(e.target.value)}
               className="h-12 rounded-2xl border border-line bg-[var(--surface)] px-4 text-[15px] text-ink outline-none" />
      </label>
      <button type="button" className={pillBtn + ' w-full'} disabled={busy || !kunciNama(nama) || (!pilih.size && nama.trim() === barang.nama)}
              onClick={async () => {
                setBusy(true)
                const ok = await onSimpan((lama) => gabungkan(lama, [barang, ...daftar.filter((x) => pilih.has(x.kunci))], nama))
                setBusy(false)
                if (ok) onClose()
              }}>
        {pilih.size ? 'Gabungkan' : 'Simpan nama'}
      </button>
    </div>
  )
}

/* Riwayat harga barang: daftar, rincian satu barang, dan gabung nama. */
export default function HargaBarang({ txs, onClose }) {
  useMasked()
  const alias = useAliasBarang()
  const daftar = useMemo(() => daftarBarang(txs, alias), [txs, alias])
  const [buka, setBuka] = useState(null)
  const [saring, setSaring] = useState('semua')
  const [cari, setCari] = useState('')
  const [gabung, setGabung] = useState(false)
  const lembar = useHeldPanel(gabung || null)
  /* `buka` = kunci nama struk asli: tidak berubah walau barangnya diganti nama atau digabung. */
  const barang = buka ? daftar.find((b) => b.asal.some((a) => a.kunci === buka)) ?? null : null
  useViewLayer(!!barang, () => setBuka(null), 'view')
  useViewLayer(gabung, () => setGabung(false), 'sheet')

  const simpan = async (ubah) => {
    try {
      await simpanPrefAkun('avara_barang', (lama) => ubah(lama ?? {}))
      return true
    } catch (e) {
      toast.error(e.message || 'Gagal menyimpan')
      return false
    }
  }

  if (barang) {
    const digabung = barang.asal.some((a) => alias[a.kunci])
    const tombol = 'h-11 cursor-pointer rounded-full border border-line bg-[var(--surface)] px-5 text-[13px] font-bold '
    return (
      <>
        <KelolaHead title={barang.nama} onBack={() => setBuka(null)} />
        <div className="mt-4 flex flex-col gap-3">
          <RincianBarang barang={barang} />
          <div className="flex justify-center gap-2">
            <button type="button" className={tombol + 'text-brand-600'} onClick={() => setGabung(true)}>Gabung nama</button>
            {digabung && (
              <button type="button" className={tombol + 'text-neg'}
                      onClick={async () => { if (await simpan((lama) => pisahkan(lama, barang))) setBuka(null) }}>
                Pisahkan
              </button>
            )}
          </div>
        </div>
        {lembar.mounted && (
          <Modal closing={lembar.closing} label="Gabung nama barang" onClose={() => setGabung(false)} smooth>
            <GabungSheet barang={barang} daftar={daftar} onSimpan={simpan} onClose={() => setGabung(false)} />
          </Modal>
        )}
      </>
    )
  }

  const naik = daftar.filter((b) => arah(b) === 'naik').length
  const turun = daftar.filter((b) => arah(b) === 'turun').length
  const kata = kunciNama(cari)
  const tampil = daftar.filter((b) => (saring === 'semua' || arah(b) === saring) && b.kunci.includes(kata))
  return (
    <>
      <KelolaHead title="Harga barang" onBack={onClose} />
      {!daftar.length ? (
        <p className={KCARD + ' mt-4 p-6 text-center text-sm text-muted'}>
          Belum ada barang. Pindai struk belanja, harga tiap barang akan tercatat di sini.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari barang" aria-label="Cari barang"
                 className="h-12 rounded-full border border-line bg-[var(--surface)] px-5 text-[15px] text-ink outline-none" />
          <SegTabs items={SARING} value={saring} onChange={setSaring} label="Saring harga" />
          <div className={KCARD + ' flex justify-between px-5 py-4'}>
            <div>
              <div className="text-[13px] text-muted">Harga naik</div>
              <div className="text-[26px] font-extrabold text-neg">{naik} barang</div>
            </div>
            <div className="text-right">
              <div className="text-[13px] text-muted">Turun</div>
              <div className="text-[26px] font-extrabold text-pos">{turun} barang</div>
            </div>
          </div>
          {!tampil.length ? <p className={KCARD + ' m-0 p-5 text-center text-sm text-muted'}>Tidak ada barang yang cocok.</p> : (
            <div className={KCARD}>
              {tampil.map((b) => (
                <button key={b.kunci} type="button" onClick={() => setBuka(b.asal[0].kunci)}
                        className="flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{b.nama}</span>
                    <span className="block truncate text-[12px] text-muted">{[b.akhir.toko, tgl(b.akhir.tanggal)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Garis barang={b} />
                  <span className="min-w-[84px] shrink-0 text-right">
                    <span className="block text-[15px] font-extrabold tabular-nums">{maskedRupiah(b.akhir.harga)}</span>
                    <span className={'block text-[12px] font-bold ' + WARNA[arah(b)]}>
                      {arah(b) === 'naik' ? `▲ ${b.persen}%` : arah(b) === 'turun' ? `▼ ${Math.abs(b.persen)}%` : arah(b) === 'tetap' ? 'Tetap' : 'Baru'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
