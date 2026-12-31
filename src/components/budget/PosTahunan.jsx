import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { simpanPrefAkun } from '../../lib/data/prefAkun'
import { daftarPos } from '../../lib/finance/posTahunan'
import { DEFAULT_LOOK } from '../../lib/finance/goalLook'
import { rupiah } from '../../lib/util/format'
import { ask } from '../../lib/view/confirm'
import { done } from '../../lib/view/toast'
import { card } from '../../lib/view/ui'
import ProgressBar from '../ui/ProgressBar'

/* Kartu "Pos tahunan" di halaman Tabungan: tiap jadwal pengeluaran tahunan bisa dicicil lewat satu tujuan.
   Dananya tetap alokasi tujuan biasa (tidak ada transaksi). */

const tanggal = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const PIL = 'min-h-10 shrink-0 cursor-pointer rounded-full bg-brand-100 px-4 text-[13px] font-bold text-brand-600 disabled:opacity-60'

export default function PosTahunan({ userId, recurring, goals, categories, links, onFund, onChanged, onAddSchedule }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rows = daftarPos({ recurring, goals, links, categories })
  const perBulan = rows.reduce((s, r) => s + r.perBulan, 0)

  const jalankan = async (kerja) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    setBusy(true)
    setError('')
    try {
      await kerja()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const buat = (r) => jalankan(async () => {
    const { data, error: err } = await supabase.from('savings_goals').insert({
      user_id: userId, account_id: null, name: r.label, target_amount: r.amount,
      target_date: r.item.next_due, note: 'Pos tahunan', ...DEFAULT_LOOK,
    }).select('id').single()
    if (err) throw err
    try {
      await simpanPrefAkun('avara_pos', (lama) => ({ ...lama, [r.item.id]: data.id }))
    } catch (e) {
      /* Kaitan gagal disimpan: tujuan yang baru dibuat dibuang supaya tidak dobel saat dicoba lagi. */
      await supabase.from('savings_goals').delete().eq('id', data.id)
      throw e
    }
    await onChanged?.()
    done('Pos tahunan dibuat')
  })

  const periodeBaru = async (r) => {
    const ok = await ask(
      `${r.label} sudah masuk periode baru. Dana ${rupiah(r.saved)} yang disisihkan dilepas jadi saldo bebas, lalu targetnya pindah ke ${tanggal(r.item.next_due)}.`,
      { title: 'Mulai periode baru', confirm: 'Mulai' },
    )
    if (!ok) return
    jalankan(async () => {
      const lepas = Object.entries(r.goal.byWallet ?? {}).map(([accountId, amount]) => ({
        user_id: userId, goal_id: r.goal.id, account_id: accountId || null, amount: -amount,
        entry_date: new Date().toLocaleDateString('en-CA'), note: 'Periode baru',
      }))
      if (lepas.length) {
        const { error: err } = await supabase.from('savings_goal_entries').insert(lepas)
        if (err) throw err
      }
      const { error: err } = await supabase.from('savings_goals')
        .update({ target_amount: r.amount, target_date: r.item.next_due }).eq('id', r.goal.id)
      if (err) throw err
      await onChanged?.()
      done('Periode baru dimulai')
    })
  }

  return (
    <section className="mx-auto mt-5 w-full max-w-md lg:mx-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 px-2">
        <h2 className="m-0 text-[15px] font-bold">Pos tahunan</h2>
        {perBulan > 0 && <span className="text-[12.5px] font-bold tabular-nums text-muted">{rupiah(perBulan)} per bulan</span>}
      </div>
      <div className={card + ' !px-4 !py-1'}>
        {rows.length === 0 && (
          <div className="py-3">
            <p className="m-0 text-[13px] leading-relaxed text-muted">
              Catat tagihan tahunan (pajak STNK, langganan setahun) sebagai transaksi berulang, lalu cicil di sini.
            </p>
            <button type="button" className={PIL + ' mt-3'} onClick={onAddSchedule}>Tambah jadwal tahunan</button>
          </div>
        )}
        {rows.map((r) => (
          <div key={r.item.id} className="border-t border-line py-3 first:border-t-0">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-bold">{r.label}</div>
                <div className="truncate text-[12px] tabular-nums text-muted">{tanggal(r.item.next_due)} · {rupiah(r.amount)}</div>
              </div>
              {r.status === 'belum' && <button type="button" className={PIL} disabled={busy} onClick={() => buat(r)}>Buat pos</button>}
              {r.status === 'nabung' && <button type="button" className={PIL} disabled={busy} onClick={() => onFund(r.goal)}>Tambah dana</button>}
              {r.status === 'lewat' && <button type="button" className={PIL} disabled={busy} onClick={() => periodeBaru(r)}>Periode baru</button>}
              {r.status === 'siap' && <span className="shrink-0 rounded-full bg-[var(--ok-bg)] px-3 py-1 text-[12.5px] font-bold text-pos">Dana siap</span>}
            </div>
            {r.status === 'nabung' && (
              <div className="mt-2"><ProgressBar thin value={Math.min(100, (r.saved / r.amount) * 100)} /></div>
            )}
            {r.perBulan > 0 && (
              <p className="mb-0 mt-1.5 text-[12px] text-muted">
                {r.status === 'nabung' && <>Terkumpul {rupiah(r.saved)}. </>}
                Sisihkan <b className="tabular-nums text-ink">{rupiah(r.perBulan)}</b> per bulan.
              </p>
            )}
            {r.status === 'lewat' && <p className="mb-0 mt-1.5 text-[12px] text-muted">Tagihan periode lalu sudah lewat.</p>}
          </div>
        ))}
      </div>
      {error && <p role="alert" className="mb-0 mt-2 px-2 text-[13px] text-neg">{error}</p>}
    </section>
  )
}
