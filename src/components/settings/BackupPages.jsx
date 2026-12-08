import { useEffect, useRef, useState } from 'react'
import { when } from '../../lib/data/groups'
import { toast } from '../../lib/view/toast'
import { backupNow, lastBackupAt, parseBackup, restoreBackup, saveBackupFile } from '../../lib/data/backup'
import { getToken, peekToken, ensureFolder, listBackups, downloadBackup } from '../../lib/data/drive'
import { btn, btn2, input } from '../../lib/view/ui'
import { Section, Row, Switch } from '../ui/Controls'

const kb = (n) => (n ? `${Math.max(1, Math.round(Number(n) / 1024))} KB` : '')
const dateLong = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const clock = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
const note = 'px-2 text-[12px] leading-relaxed text-muted'
const mini = 'shrink-0 cursor-pointer rounded-full bg-brand-100 px-3.5 py-1.5 text-[13px] font-bold text-brand-600 disabled:opacity-50'

/* Konfirmasi pemulihan: sengaja harus mengetik, karena menimpa seluruh data. */
function RestoreConfirm({ payload, busy, onConfirm, onCancel }) {
  const [text, setText] = useState('')
  const d = payload?.data ?? {}
  return (
    <div className="anim-drop mt-3 rounded-box border border-[#E0A526] bg-[#FFFBEF] p-4">
      <div className="text-[13.5px] font-bold">Pulihkan cadangan {when(payload.createdAt)}?</div>
      <p className="mb-0 mt-1 text-[11.5px] leading-relaxed">
        Isi: {d.transactions?.length ?? 0} transaksi, {d.accounts?.length ?? 0} wallet, {d.investments?.length ?? 0} investasi,{' '}
        {d.budgets?.length ?? 0} anggaran, {d.recurring?.length ?? 0} jadwal berulang.
      </p>
      <p className="mb-0 mt-2 text-[11.5px] leading-relaxed text-neg">
        Semua data keuanganmu saat ini akan <b>diganti</b>. Tabungan bersama tidak ikut berubah, dan catatan offline yang
        belum terkirim dibuang.
      </p>
      <label className="mt-2 block text-[11.5px] text-muted">Ketik PULIHKAN untuk melanjutkan</label>
      <input className={input + ' mt-1'} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 flex gap-2">
        <button className={btn + ' flex-1'} disabled={text !== 'PULIHKAN' || !!busy} onClick={onConfirm}>
          {busy === 'restore' ? 'Memulihkan...' : 'Pulihkan'}
        </button>
        <button className={btn2} onClick={onCancel}>Batal</button>
      </div>
    </div>
  )
}

export function DriveBackup({ user, online, onRestored, auto = true, onAuto }) {
  const [last, setLast] = useState(() => lastBackupAt(user.id))
  const [busy, setBusy] = useState('')
  const [files, setFiles] = useState(null)
  const [listErr, setListErr] = useState(false)
  const [preview, setPreview] = useState(null)
  // Spinner hanya kalau memang ada pemuatan berjalan (token masih berlaku)
  const [loading, setLoading] = useState(() => !!online && !!peekToken())

  const run = async (kind, fn) => {
    setBusy(kind)
    try { await fn() } catch (e) { toast.error(e.message || 'Terjadi kesalahan') }
    setBusy('')
  }

  const loadList = (interactive) => run(interactive ? 'list' : '', async () => {
    setLoading(true)
    try {
      const tk = await getToken({ interactive, hint: user.email })
      const folder = await ensureFolder(tk)
      setFiles(await listBackups(tk, folder))
      setListErr(false)
    } catch (e) {
      if (interactive) throw e
      setFiles([])
      setListErr(true)
    } finally {
      setLoading(false)
    }
  })

  /* Membuka menu TIDAK memanggil Google. Daftar dimuat otomatis hanya kalau token masih
     berlaku (tanpa popup, tanpa kedipan); selain itu menunggu pengguna menekan
     "Tampilkan daftar cadangan". */
  useEffect(() => {
    if (online && peekToken()) loadList(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const doBackup = () => run('backup', async () => {
    const r = await backupNow(user, { interactive: true })
    setLast(r.at)
    setFiles(null)
    loadList(false)
    toast.success(`Cadangan tersimpan di Google Drive (${r.counts.transaksi} transaksi).`)
  })

  const pick = (f) => run('read', async () => {
    const tk = await getToken({ interactive: true, hint: user.email })
    setPreview(parseBackup(await downloadBackup(tk, f.id)))
  })

  const doRestore = () => run('restore', async () => {
    await restoreBackup(preview)
    setPreview(null)
    setFiles(null)
    toast.success('Data berhasil dipulihkan.')
    onRestored()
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
      </Section>
      <p className={'mb-0 mt-2 ' + note}>
        {last
          ? 'Tersimpan di folder “AvaraId”.'
          : 'Belum ada cadangan di akun Google-mu.'}
      </p>

      {preview ? (
        <RestoreConfirm payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />
      ) : (
        <Section label="Pulihkan dari Drive">
          {files === null && loading && (
            <div className="flex items-center gap-2 px-4 py-4 text-[12px] text-muted">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
              Memuat daftar...
            </div>
          )}
          {files === null && !loading && (
            <Row icon="rotate" tint="teal" title="Tampilkan daftar cadangan" desc="Terhubung ke Google Drive saat dibuka"
                 disabled={!online || !!busy} onClick={() => loadList(true)} />
          )}
          {files !== null && listErr && (
            <Row icon="rotate" tint="teal" title="Tampilkan daftar cadangan" desc="Butuh izin Google Drive sekali lagi"
                 disabled={!online || !!busy} onClick={() => loadList(true)} />
          )}
          {files !== null && !listErr && files.length === 0 && (
            <div className="px-4 py-4 text-[12px] text-muted">Belum ada cadangan di Drive.</div>
          )}
          {files !== null && !listErr && files.map((f, i) => (
            <Row key={f.id}
                 title={i === 0 ? `Hari ini, ${clock(f.createdTime)}` : `${dateLong(f.createdTime)}, ${clock(f.createdTime)}`}
                 desc={`${kb(f.size) || 'Cadangan Avara'}${i === 0 ? ' · terbaru' : ''}`}
                 trailing={<button type="button" className={mini} disabled={!!busy} onClick={() => pick(f)}>Pilih</button>} />
          ))}
        </Section>
      )}
      {!online && <p className={'mb-0 mt-2 ' + note}>Cadangan dan pemulihan butuh internet.</p>}
    </div>
  )
}

export function FileBackup({ user, online, onRestored }) {
  const [busy, setBusy] = useState('')
  const [preview, setPreview] = useState(null)
  const fileRef = useRef(null)

  const run = async (kind, fn) => {
    setBusy(kind)
    try { await fn() } catch (e) { toast.error(e.message || 'Terjadi kesalahan') }
    setBusy('')
  }

  const localBackup = () => run('local', async () => {
    await saveBackupFile(user)
    toast.success('File cadangan diunduh.')
  })

  const importFile = (e) => {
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
    <div>
      <Section label="File cadangan">
        <Row icon="download" tint="blue" title={busy === 'local' ? 'Membuat...' : 'Simpan ke file'}
             disabled={!online || !!busy} onClick={localBackup} />
        <Row icon="upload" tint="purple" title="Impor dari file"
             disabled={!online || !!busy} onClick={() => fileRef.current?.click()} />
      </Section>
  
      <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={importFile} />

      {preview && <RestoreConfirm payload={preview} busy={busy} onConfirm={doRestore} onCancel={() => setPreview(null)} />}
    </div>
  )
}
