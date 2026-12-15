import { useEffect, useRef, useState } from 'react'
import { when } from '../../lib/data/groups'
import { toast } from '../../lib/view/toast'
import { backupNow, lastBackupAt, parseBackup, restoreBackup, saveBackupFile } from '../../lib/data/backup'
import { getToken, ensureFolder, listBackups, downloadBackup } from '../../lib/data/drive'
import { btn, btn2, input } from '../../lib/view/ui'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { BottomSheet } from '../wallet/WalletSheets'
import { Section, Row, Switch } from '../ui/Controls'

const kb = (n) => (n ? `${Math.max(1, Math.round(Number(n) / 1024))} KB` : '')
const dateLong = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const clock = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
const dayShort = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const note = 'px-2 text-[12px] leading-relaxed text-muted'
const mini = 'shrink-0 cursor-pointer rounded-full bg-brand-100 px-3.5 py-1.5 text-[13px] font-bold text-brand-600 disabled:opacity-50'
const chip = 'rounded-full bg-[var(--chip)] px-3 py-1.5 text-[13px] font-semibold'

/* Satu pembungkus untuk semua aksi cadangan: menandai sibuk dan menampilkan galat. */
function useRun() {
  const [busy, setBusy] = useState('')
  const run = async (kind, fn) => {
    setBusy(kind)
    try { await fn() } catch (e) { toast.error(e.message || 'Terjadi kesalahan') }
    setBusy('')
  }
  return [busy, run]
}

/* Konfirmasi pemulihan (lembar bawah): sengaja harus mengetik, karena menimpa seluruh
   data. Dipakai bersama oleh pemulihan dari Drive dan dari file. */
function RestoreSheet({ payload, busy, onConfirm, onCancel }) {
  const held = useHeldPanel(payload || null)
  const [text, setText] = useState('')
  useViewLayer(!!payload, onCancel, 'restore')
  useEffect(() => { if (!payload) setText('') }, [payload])
  if (!held.mounted) return null
  const d = held.data?.data ?? {}
  const n = (v) => (v?.length ?? 0).toLocaleString('id-ID')
  const wallets = Array.isArray(d.accounts) ? d.accounts : []
  const txs = Array.isArray(d.transactions) ? d.transactions : []
  const goals = Array.isArray(d.savings_goals) ? d.savings_goals : []
  const catName = new Map((Array.isArray(d.categories) ? d.categories : []).map((c) => [c.id, c.name]))
  const dates = txs.map((t) => t.occurred_on).filter(Boolean).sort()
  const recent = [...txs]
    .sort((a, b) => String(b.occurred_on || '').localeCompare(String(a.occurred_on || ''))
      || String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 5)
  return (
    <BottomSheet label="Pulihkan cadangan" onClose={onCancel} closing={held.closing}>
      <div className="text-[18px] font-bold">Pulihkan cadangan {when(held.data.createdAt)}?</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className={chip}>{n(d.transactions)} transaksi</span>
        <span className={chip}>{n(d.accounts)} wallet</span>
        <span className={chip}>{n(d.investments)} investasi</span>
        <span className={chip}>{n(d.budgets)} anggaran</span>
        <span className={chip}>{n(d.recurring)} jadwal berulang</span>
      </div>

      {(wallets.length > 0 || recent.length > 0 || goals.length > 0) && (
        <div className="mt-3 overflow-hidden rounded-box border border-line" data-restore-preview>
          {wallets.length > 0 && (
            <div className="px-3.5 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Wallet</div>
              <ul className="m-0 mt-1.5 list-none space-y-1 p-0">
                {wallets.slice(0, 5).map((a, i) => (
                  <li key={a.id || i} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="truncate font-semibold">{a.name || 'Tanpa nama'}</span>
                    <span className="shrink-0 text-[12px] text-muted">{WALLET_KIND[a.kind] || a.kind || ''}</span>
                  </li>
                ))}
              </ul>
              {wallets.length > 5 && <div className="mt-1 text-[12px] text-muted">+{(wallets.length - 5).toLocaleString('id-ID')} wallet lain</div>}
            </div>
          )}

          {recent.length > 0 && (
            <div className={'px-3.5 py-3' + (wallets.length > 0 ? ' border-t border-line' : '')}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Transaksi terbaru</span>
                {dates.length > 0 && (
                  <span className="text-[11.5px] text-muted">{dayShort(dates[0])} – {dayShort(dates[dates.length - 1])}</span>
                )}
              </div>
              <ul className="m-0 mt-1.5 list-none space-y-1.5 p-0">
                {recent.map((t, i) => {
                  const name = String(t.note || '').trim() || catName.get(t.category_id) || 'Tanpa keterangan'
                  const sign = t.kind === 'pemasukan' ? '+' : t.kind === 'pengeluaran' ? '−' : ''
                  return (
                    <li key={t.id || i} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{name}</span>
                        <span className="text-[11.5px] text-muted">{dayShort(t.occurred_on)}</span>
                      </span>
                      <span className={'shrink-0 font-bold tabular-nums '
                        + (t.kind === 'pemasukan' ? 'text-pos' : t.kind === 'pengeluaran' ? 'text-neg' : '')}>
                        {sign}{rupiah(Number(t.amount) || 0)}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {txs.length > recent.length && (
                <div className="mt-1.5 text-[12px] text-muted">+{(txs.length - recent.length).toLocaleString('id-ID')} transaksi lain</div>
              )}
            </div>
          )}

          {goals.length > 0 && (
            <div className={'px-3.5 py-3' + (wallets.length > 0 || recent.length > 0 ? ' border-t border-line' : '')}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Tujuan tabungan</div>
              <div className="mt-1 truncate text-[13px] font-semibold">
                {goals.slice(0, 3).map((g) => g.name).filter(Boolean).join(' · ')}
                {goals.length > 3 ? ` · +${goals.length - 3}` : ''}
              </div>
            </div>
          )}
        </div>
      )}
      <p className="mb-0 mt-3.5 rounded-box border border-[#E0A526] bg-[#FFFBEF] px-3.5 py-3 text-[13px] leading-relaxed text-neg">
        Semua data keuanganmu saat ini akan <b>diganti</b>. Tabungan bersama tidak ikut berubah, dan catatan offline yang
        belum terkirim dibuang.
      </p>
      <label className="mt-3.5 block text-[12px] text-muted">Ketik PULIHKAN untuk melanjutkan</label>
      <input className={input + ' mt-1.5'} value={text} placeholder="PULIHKAN" onChange={(e) => setText(e.target.value)} />
      <div className="mt-4 flex gap-2">
        <button className={btn + ' flex-1'} disabled={text !== 'PULIHKAN' || !!busy} onClick={onConfirm}>
          {busy === 'restore' ? 'Memulihkan...' : 'Pulihkan'}
        </button>
        <button className={btn2} onClick={onCancel}>Batal</button>
      </div>
    </BottomSheet>
  )
}

/* Kartu Google Drive di menu Data. Membuka menu TIDAK memanggil Google; daftar cadangan
   baru dimuat setelah pengguna membuka halamannya (`DriveList`). */
export function DriveBackup({ user, online, auto = true, onAuto, onOpenList }) {
  const [last, setLast] = useState(() => lastBackupAt(user.id))
  const [busy, run] = useRun()

  const doBackup = () => run('backup', async () => {
    const r = await backupNow(user, { interactive: true })
    setLast(r.at)
    toast.success(`Cadangan tersimpan di Google Drive (${r.counts.transaksi} transaksi).`)
  })

  const age = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null
  const lastTitle = last ? `${age === 0 ? 'Hari ini' : dateLong(last)}, ${clock(last)}` : 'Belum pernah'
  return (
    <div>
      <Section label="Google Drive">
        <Row icon="cloud" tint="blue" title="Terakhir dicadangkan" value={lastTitle} />
        <Row icon="rotate" tint="green" title="Cadangkan otomatis"
             trailing={<Switch checked={auto} label="Cadangkan otomatis" onChange={onAuto} />} />
        <Row center disabled={!online || !!busy} onClick={doBackup}
             title={<span className="font-bold text-brand-600">{busy === 'backup' ? 'Mencadangkan...' : 'Cadangkan sekarang'}</span>} />
        <Row icon="rotate" tint="teal" title="Lihat & pulihkan cadangan" disabled={!online || !!busy} onClick={onOpenList} />
      </Section>
      {!online && <p className={'mb-0 mt-2 ' + note}>Cadangan dan pemulihan butuh internet.</p>}
    </div>
  )
}

/* Halaman "Cadangan di Drive". Daftar dimuat saat halaman ini dibuka (ketukan
   pengguna), bukan saat menu Data dibuka. */
export function DriveList({ user, online, onRestored }) {
  const [busy, run] = useRun()
  const [files, setFiles] = useState(null)
  const [failed, setFailed] = useState(false)
  const [preview, setPreview] = useState(null)
  const started = useRef(false)

  const load = async () => {
    setFiles(null)
    setFailed(false)
    try {
      const tk = await getToken({ interactive: true, hint: user.email })
      const folder = await ensureFolder(tk)
      setFiles(await listBackups(tk, folder))
    } catch (e) {
      setFiles([])
      setFailed(true)
      toast.error(e.message || 'Gagal memuat daftar cadangan')
    }
  }

  useEffect(() => {
    if (started.current || !online) return
    started.current = true
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (f) => run('read', async () => {
    const tk = await getToken({ interactive: true, hint: user.email })
    setPreview(parseBackup(await downloadBackup(tk, f.id)))
  })

  const doRestore = () => run('restore', async () => {
    await restoreBackup(preview)
    setPreview(null)
    toast.success('Data berhasil dipulihkan.')
    onRestored()
  })

  const loading = files === null && online
  return (
    <div>
      <Section>
        <Row icon="cloud" tint="blue" title="Folder “AvaraId”" />
      </Section>
      <Section label="Pilih cadangan untuk dipulihkan">
        {loading && (
          <div className="flex items-center gap-2 px-4 py-4 text-[12px] text-muted">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
            Memuat daftar...
          </div>
        )}
        {files !== null && failed && (
          <Row icon="rotate" tint="teal" title="Coba lagi" disabled={!online || !!busy} onClick={load} />
        )}
        {files !== null && !failed && files.length === 0 && (
          <div className="px-4 py-4 text-[12px] text-muted">Belum ada cadangan di Drive.</div>
        )}
        {files !== null && !failed && files.map((f, i) => (
          <Row key={f.id}
               title={i === 0 ? `Hari ini, ${clock(f.createdTime)}` : `${dateLong(f.createdTime)}, ${clock(f.createdTime)}`}
               desc={`${kb(f.size) || 'Cadangan Avara'}${i === 0 ? ' · terbaru' : ''}`}
               trailing={<button type="button" className={mini} disabled={!!busy} onClick={() => pick(f)}>Pilih</button>} />
        ))}
      </Section>
      {!online && <p className={'mb-0 mt-2 ' + note}>Cadangan dan pemulihan butuh internet.</p>}
      <RestoreSheet payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />
    </div>
  )
}

/* Kelompok "Impor": transaksi (panel milik Dashboard) dan pemulihan dari file cadangan. */
export function ImportSection({ online, disabled, onImportCsv, onRestored }) {
  const [busy, run] = useRun()
  const [preview, setPreview] = useState(null)
  const fileRef = useRef(null)

  const pickFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    run('import', async () => setPreview(parseBackup(await f.text())))
  }

  const doRestore = () => run('restore', async () => {
    await restoreBackup(preview)
    setPreview(null)
    toast.success('Data berhasil dipulihkan.')
    onRestored()
  })

  return (
    <>
      <Section label="Impor">
        <Row icon="download" tint="amber" title="Impor transaksi" disabled={disabled} onClick={onImportCsv} />
        <Row icon="download" tint="purple" title="Pulihkan dari file cadangan"
             disabled={!online || !!busy} onClick={() => fileRef.current?.click()} />
      </Section>
      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={pickFile} />
      <RestoreSheet payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />
    </>
  )
}

/* Kelompok "Ekspor": CSV transaksi (dijalankan Dashboard) dan file cadangan lengkap. */
export function ExportSection({ user, online, disabled, onExportCsv }) {
  const [busy, run] = useRun()

  const saveFile = () => run('local', async () => {
    await saveBackupFile(user)
    toast.success('File cadangan diunduh.')
  })

  return (
    <Section label="Ekspor">
      <Row icon="upload" tint="blue" title="Ekspor semua transaksi (CSV)" disabled={disabled} onClick={onExportCsv} />
      <Row icon="upload" tint="blue" title={busy === 'local' ? 'Membuat...' : 'Simpan cadangan ke file'}
           disabled={!online || !!busy} onClick={saveFile} />
    </Section>
  )
}
