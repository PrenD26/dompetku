import { useState } from 'react'
import { Sheet } from '../ui/PanelParts'
import SegTabs from '../ui/SegTabs'
import Icon from '../ui/Icon'
import { supabase } from '../../lib/data/supabase'
import { rpcHilang } from '../../lib/data/rpc'
import { rupiah } from '../../lib/util/format'
import { useToastFrom } from '../../lib/view/toast'
import { ask } from '../../lib/view/confirm'
import { kirimWa } from '../../lib/view/wa'
import { bagiBarang, bagiRata, namaTeman, teksTagihan } from '../../lib/finance/patungan'

const MAKS_TEMAN = 20
const CARA = [{ key: 'rata', label: 'Bagi rata' }, { key: 'barang', label: 'Per barang' }]
const KARTU = 'm-0 mt-3 list-none overflow-hidden rounded-2xl bg-[var(--surface)] p-0'
const BARIS = 'flex items-center gap-2 px-4 py-2.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line'
const UTAMA = 'min-h-12 w-full cursor-pointer rounded-full bg-brand-500 text-sm font-extrabold text-white disabled:opacity-50'

/* Lembar Patungan di layar ubah transaksi. Transaksi yang sudah dipatungkan menampilkan ringkasan
   dan tombol kirim tagihan. `onDone` dipanggil setelah piutang tersimpan. */
export default function PatunganSheet({ tx, debts = [], onClose, onDone, exitRef }) {
  const [hasil, setHasil] = useState(tx.patungan ?? null)
  const [teman, setTeman] = useState([])
  const [nama, setNama] = useState('')
  const [cara, setCara] = useState('rata')
  const [pilih, setPilih] = useState([])
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const isi = tx.isi_struk ?? []
  const total = Number(tx.amount)
  const bagian = cara === 'barang' ? bagiBarang(total, isi, pilih, teman.length) : bagiRata(total, teman.length)
  const siap = teman.length > 0 && bagian.saya > 0 && bagian.teman.every((v) => v > 0)

  const tambah = (dipilih = nama) => {
    const n = dipilih.trim()
    if (!n || teman.length >= MAKS_TEMAN) return
    if (teman.some((t) => t.toLowerCase() === n.toLowerCase())) return setError('Nama itu sudah ada')
    setTeman([...teman, n])
    setNama('')
  }
  /* Indeks teman bergeser saat satu dihapus, jadi pilihan per barang ikut disesuaikan. */
  const hapus = (i) => {
    setTeman(teman.filter((_, j) => j !== i))
    setPilih(Array.from(pilih, (ikut = []) => ikut.filter((p) => p !== i + 1).map((p) => (p > i + 1 ? p - 1 : p))))
  }
  const toggle = (barang, orang) => {
    const next = Array.from({ length: isi.length }, (_, i) => pilih[i] ?? [])
    next[barang] = next[barang].includes(orang) ? next[barang].filter((p) => p !== orang) : [...next[barang], orang]
    setPilih(next)
  }

  /* Teman tersimpan = nama di catatan piutang; yang sudah dipilih disembunyikan, ketikan menyaring. */
  const saran = namaTeman(debts)
    .filter((n) => !teman.some((t) => t.toLowerCase() === n.toLowerCase()) && n.toLowerCase().includes(nama.trim().toLowerCase()))
    .slice(0, 8)

  const batalkan = async () => {
    if (busy) return false
    if (!navigator.onLine) { setError('Membatalkan butuh internet'); return false }
    const ya = await ask('Piutang dari patungan ini dihapus dan nominal transaksi kembali ke total.',
      { title: 'Batalkan patungan?', confirm: 'Batalkan patungan' })
    if (!ya) return false
    setBusy(true)
    const { error: err } = await supabase.rpc('patungan_batal', { p_tx: tx.id })
    setBusy(false)
    if (err) { setError(rpcHilang(err) ? 'Jalankan migrasi terbaru dulu' : err.message); return false }
    onDone()
    return true
  }

  const simpan = async () => {
    if (busy || !siap) return
    if (!navigator.onLine) return setError('Patungan butuh internet')
    setBusy(true)
    const daftar = teman.map((n, i) => ({ nama: n, jumlah: bagian.teman[i], debt_id: crypto.randomUUID(), cash_id: crypto.randomUUID() }))
    const { error: err } = await supabase.rpc('patungan_buat', { p_tx: tx.id, p_total: total, p_bagian: daftar })
    setBusy(false)
    if (err) return setError(rpcHilang(err) ? 'Jalankan migrasi terbaru dulu' : err.message)
    setHasil({ total, bagian: daftar })
    onDone()
  }

  const chip = (on) => 'min-h-9 cursor-pointer rounded-full px-3 text-[13px] font-bold '
    + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')

  return (
    <Sheet float title="Patungan" onClose={onClose} exitRef={exitRef}>
      {(close) => (hasil ? (
        <>
          <p className="m-0 mt-1 text-[13px] text-muted">
            Total {rupiah(hasil.total)} · bagianmu {rupiah(hasil.total - hasil.bagian.reduce((s, b) => s + Number(b.jumlah), 0))}
          </p>
          <ul className={KARTU + ' max-h-[46vh] overflow-y-auto'}>
            {hasil.bagian.map((b) => (
              <li key={b.debt_id} className={BARIS}>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold">{b.nama}</div>
                  <div className="text-xs tabular-nums text-muted">{rupiah(b.jumlah)}</div>
                </div>
                <button type="button" className={chip(false)}
                        onClick={() => kirimWa(teksTagihan({ ...b, total: hasil.total, judul: tx.note, tanggal: tx.occurred_on }))}>
                  Kirim tagihan
                </button>
              </li>
            ))}
          </ul>
          <p className="mb-0 mt-2 text-[11.5px] leading-snug text-muted">Status bayar ada di Hutang &amp; piutang.</p>
          <button type="button" onClick={() => close()} className={UTAMA + ' mt-4'}>Selesai</button>
          <button type="button" disabled={busy} onClick={async () => { if (await batalkan()) close() }}
                  className="mt-2 min-h-11 w-full cursor-pointer text-sm font-bold text-neg disabled:opacity-50">
            {busy ? 'Membatalkan…' : 'Batalkan patungan'}
          </button>
        </>
      ) : (
        <>
          <p className="m-0 mt-1 text-[13px] text-muted">Total {rupiah(total)}. Bagian teman menjadi piutang.</p>
          <div className="mt-3 flex gap-2">
            <input value={nama} maxLength={60} autoComplete="off" aria-label="Nama teman" placeholder="Nama teman"
                   onChange={(e) => setNama(e.target.value)}
                   onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); tambah() } }}
                   className="h-12 min-w-0 flex-1 rounded-full bg-[var(--inset)] px-4 text-base text-ink outline-none placeholder:text-muted" />
            <button type="button" onClick={() => tambah()} className={chip(false) + ' h-12 px-5'}>Tambah</button>
          </div>
          {saran.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Teman tersimpan">
              {saran.map((n) => <button key={n} type="button" onClick={() => tambah(n)} className={chip(false)}>{n}</button>)}
            </div>
          )}
          {isi.length > 0 && teman.length > 0 && (
            <SegTabs className="mt-3" label="Cara membagi" items={CARA} value={cara} onChange={setCara} itemClass="min-h-10 text-[14px]" />
          )}
          <div className="max-h-[42vh] overflow-y-auto">
            {cara === 'barang' && teman.length > 0 && (
              <ul className={KARTU}>
                {isi.map((it, i) => (
                  <li key={i} className="px-4 py-2.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                    <div className="flex justify-between gap-2 text-[14px]">
                      <span className="min-w-0 truncate">{it.nama}</span>
                      <b className="whitespace-nowrap tabular-nums">{rupiah(it.jumlah)}</b>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {['Saya', ...teman].map((n, p) => (
                        <button key={p} type="button" aria-pressed={(pilih[i] ?? []).includes(p)} onClick={() => toggle(i, p)}
                                className={chip((pilih[i] ?? []).includes(p))}>{n}</button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {teman.length > 0 && (
              <ul className={KARTU}>
                <li className={BARIS}>
                  <span className="min-w-0 flex-1 text-[15px]">Saya</span>
                  <b className="text-sm tabular-nums">{rupiah(bagian.saya)}</b>
                  <span aria-hidden="true" className="h-9 w-9 shrink-0" />
                </li>
                {teman.map((n, i) => (
                  <li key={n} className={BARIS}>
                    <span className="min-w-0 flex-1 truncate text-[15px]">{n}</span>
                    <b className="text-sm tabular-nums">{rupiah(bagian.teman[i])}</b>
                    <button type="button" aria-label={`Hapus ${n}`} onClick={() => hapus(i)}
                            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
                      <Icon name="x" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {cara === 'barang' && teman.length > 0 && (
            <p className="mb-0 mt-2 text-[11.5px] leading-snug text-muted">
              Barang tanpa pilihan jadi tanggunganmu. Pajak dan diskon dibagi sebanding.
            </p>
          )}
          <button type="button" onClick={simpan} disabled={!siap || busy} className={UTAMA + ' mt-4'}>
            {busy ? 'Menyimpan…' : 'Jadikan piutang'}
          </button>
        </>
      ))}
    </Sheet>
  )
}
