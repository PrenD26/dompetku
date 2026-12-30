/* Layar tahap impor: pilih berkas, membaca, menyimpan, selesai. */
import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { btn, input, pillBtn, pillBtn2 } from '../../lib/view/ui'
import { isMulti, remaining, summary as batchSummary, upcoming } from '../../lib/impor/antrean'
import { aiOn } from '../../lib/view/avaraAi'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { KLABEL, KCARD, KROW } from '../layout/KelolaHead'
import WalletMark from '../wallet/WalletMark'
import { shortDate, fileSize, fileType, READ_STEPS } from './importHelpers'
import { BatchChip, ImportSteps, SaldoAfter } from './ImportChrome'

const stepCard = 'rounded-card border border-line bg-white'

const waktuDraf = (at) => {
  const d = new Date(at)
  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  const hari = d.toDateString() === new Date().toDateString() ? 'hari ini' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  return `${hari} ${jam}`
}


export function ImportPickStage({
  online, fileRef, history, onClose, onPickFile, onTemplate, draft, onResume, onDiscard, onUndo,
}) {
  const [undoId, setUndoId] = useState(null)
  return (
    <div data-import-stage="pick" className="mx-auto w-full max-w-md">
      <KelolaHead title="Impor transaksi" onBack={onClose} />

      {draft && (
        <section className={stepCard + ' mt-4 p-[18px]'} aria-label="Draf impor" data-import-draft>
          <span className="inline-block rounded-full bg-[var(--warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--amber)]">Belum disimpan</span>
          <div className="mt-1 truncate text-[18px] font-extrabold">{draft.fileName}{draft.detected?.name ? ` · ${draft.detected.name}` : ''}</div>
          <div className="text-[13px] text-muted">{draft.count} transaksi · disimpan {waktuDraf(draft.at)}</div>
          <div className="mt-3.5 flex gap-2">
            <button type="button" className={pillBtn + ' flex-1 !min-h-12'} onClick={onResume}>Lanjutkan</button>
            <button type="button" className={pillBtn2 + ' !min-h-12'} onClick={onDiscard}>Buang</button>
          </div>
          <p className="mb-0 mt-3 text-[12px] leading-snug text-muted">
            Draf hanya ada di HP ini dan dihapus setelah 7 hari. Mengimpor berkas baru akan menggantinya.
          </p>
        </section>
      )}

      <div className="mt-4 rounded-card border-2 border-dashed border-[#B9C6E8] bg-white p-5 text-center">
        <IconTile icon="download" tint="accent" size={64} className="mx-auto" />
        <p className="mb-0 mt-4 text-[20px] font-extrabold">Pilih e-statement atau screenshot riwayat</p>
        <div className="mt-3 flex justify-center gap-2">
          {['CSV', 'XLSX', 'PDF', 'FOTO'].map((t) => (
            <span key={t} className="rounded-full bg-brand-100 px-3.5 py-1 text-[14px] font-bold text-brand-600">{t}</span>
          ))}
        </div>
        <button className={btn + ' mt-5 w-full !min-h-12 !rounded-full !text-[17px]'} onClick={() => fileRef.current?.click()} disabled={!online}>
          Pilih berkas
        </button>
        <p className="mb-0 mt-3 text-[12.5px] leading-snug text-muted">
          Tiap berkas dibaca dan disimpan sendiri. Beberapa screenshot (maks. 10) digabung jadi satu daftar,
          dikirim ke Avara AI untuk dibaca, dan tidak disimpan.
        </p>
        <input ref={fileRef} type="file" multiple
               accept=".csv,.pdf,.xlsx,image/*,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
               className="hidden" onChange={onPickFile} />
        {!online && <p className="mb-0 mt-2 text-xs text-neg">Impor butuh internet.</p>}
      </div>

      {history.length > 0 && (
        <section className="mt-5" aria-label="Riwayat impor terakhir" data-import-history>
          <div className={KLABEL + ' !mt-0'}>Impor terakhir</div>
          <div className={KCARD}>
            {history.map((h) => {
              const span = h.period_from && h.period_to
                ? (h.period_from === h.period_to ? shortDate(h.period_from) : `${shortDate(h.period_from)} – ${shortDate(h.period_to)}`)
                : ''
              return (
                <div key={h.id} className={KROW}>
                  <IconTile soft icon="file" tint="accent" size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold">{h.file_name || 'Statement'}</div>
                    <div className="truncate text-[12.5px] text-muted">
                      {span ? `${span} · ` : ''}{(h.matched_count || 0) + (h.imported_count || 0)} baris · {h.matched_count || 0} cocok
                    </div>
                  </div>
                  {h.imported_count > 0 && onUndo && online && (
                    <button type="button" disabled={undoId === h.id} data-import-undo
                            className="shrink-0 cursor-pointer rounded-full px-3 py-2 text-[13px] font-bold text-neg disabled:opacity-50"
                            onClick={async () => { setUndoId(h.id); try { await onUndo(h) } finally { setUndoId(null) } }}>
                      {undoId === h.id ? 'Membatalkan…' : 'Batalkan'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      <button className="mx-auto mt-5 block min-h-11 cursor-pointer text-[15px] font-bold text-brand-600 underline" onClick={onTemplate}>
        Unduh contoh CSV
      </button>
    </div>
  )
}

/* PDF berpassword (umum di e-statement bank). Password hanya dipakai membuka berkas ini dan tidak disimpan. */
export function ImportPasswordStage({ name, wrong, batch, onSubmit, onSkip }) {
  const [text, setText] = useState('')
  const [show, setShow] = useState(false)
  const go = () => { if (text) onSubmit(text) }
  return (
    <div data-import-stage="password" className="mx-auto w-full max-w-md">
      <KelolaHead title="PDF berpassword" onBack={onSkip} />
      {isMulti(batch) && <BatchChip i={batch.i} n={batch.files.length} />}
      <section className={stepCard + ' mt-4 p-4'} aria-label="Password PDF">
        <div className="flex items-center gap-3">
          <IconTile icon="lock" tint="accent" size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{name || 'berkas'}</div>
            <div className="text-[12.5px] text-muted">Berkas ini dikunci oleh bank.</div>
          </div>
        </div>
        <label className="mt-4 block text-[12px] text-muted" htmlFor="impor-pw">Password PDF</label>
        <input id="impor-pw" className={input + ' mt-1.5'} type={show ? 'text' : 'password'} value={text}
               autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus
               onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go() }} />
        {wrong && <p className="mb-0 mt-2 text-[13px] font-semibold text-neg">Password salah. Coba lagi.</p>}
        <p className="mb-0 mt-2 text-[12.5px] leading-snug text-muted">
          Biasanya tanggal lahir atau nomor tertentu, tergantung bank. Password tidak disimpan.
        </p>
        <button type="button" className="mt-1 min-h-11 cursor-pointer text-[13px] font-bold text-brand-600" onClick={() => setShow((v) => !v)}>
          {show ? 'Sembunyikan password' : 'Tampilkan password'}
        </button>
        <div className="mt-3 flex gap-2">
          <button className={btn + ' flex-1'} disabled={!text} onClick={go}>Buka berkas</button>
          <button className={pillBtn2} onClick={onSkip}>{isMulti(batch) ? 'Lewati' : 'Batal'}</button>
        </div>
      </section>
    </div>
  )
}

export function ImportBusyStage({
  reading, batch, online, askAi, onCancel,
}) {
  const step = reading?.step ?? 0
  const found = reading?.rows
  const details = [
    found != null ? `${found} baris transaksi ditemukan`
      : reading?.via === 'layar' ? `Avara AI membaca screenshot · ${reading.prog.done}/${reading.prog.all} selesai`
      : reading?.via === 'ai' ? `Susunan belum dikenal, Avara AI membaca tabelnya${reading.prog?.all > 1 ? ` (${reading.prog.done}/${reading.prog.all})` : ''}`
        : reading?.via === 'profil' ? 'Memakai susunan bank yang sudah dikenal'
          : 'Mengambil tanggal, nominal, dan keterangan',
    step < 2 ? 'Dicocokkan dengan wallet yang sudah ada' : (reading?.bank ? reading.bank : 'Tidak dikenali, pakai wallet tujuan'),
    step < 3 ? 'Supaya tidak ada transaksi yang tercatat dua kali'
      : [reading?.dup ? `${reading.dup} duplikat` : 'Tanpa duplikat', reading?.pair ? `${reading.pair} baris transfer` : null].filter(Boolean).join(' · '),
  ]
  const aiNote = aiOn() && online && typeof askAi === 'function'
  // batal lewat onCancel dari induk
  return (
    <div data-import-stage="busy" className="mx-auto w-full max-w-md">
      <KelolaHead title="Membaca berkas" onBack={onCancel} />
      {isMulti(batch) && <BatchChip i={batch.i} n={batch.files.length} />}
      <ImportSteps at={0} />

      <section className={stepCard + ' mt-4 p-4'} aria-label="Berkas yang dibaca">
        <div className="flex items-center gap-3">
          <IconTile icon="file" tint="accent" size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{reading?.name || 'berkas'}</div>
            <div className="mt-0.5 text-xs text-muted">
              {/screenshot$/.test(reading?.name || '') ? 'Gambar' : fileType(reading?.name)}{reading?.size ? ` · ${fileSize(reading.size)}` : ''}
            </div>
          </div>
          {found != null && (
            <span className="imp-pop shrink-0 rounded-full bg-brand-100 px-3 py-1 text-[13px] font-extrabold tabular-nums text-brand-600">
              {found} baris
            </span>
          )}
        </div>
        {/* Pratinjau kosong: baris-baris transaksi yang sedang dibaca dari berkas. */}
        <div className="mt-4 flex flex-col gap-3.5" aria-hidden="true">
          {['62%', '48%', '71%', '55%'].map((w, i) => (
            <div key={i} className="flex items-center gap-3" style={{ opacity: 1 - i * 0.18 }}>
              <span className="imp-skel h-9 w-9 shrink-0 !rounded-xl" style={{ '--d': `${i * 0.14}s` }} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="imp-skel block h-3" style={{ width: w, '--d': `${i * 0.14}s` }} />
                <span className="imp-skel block h-2.5 w-1/3" style={{ '--d': `${i * 0.14}s` }} />
              </div>
              <span className="imp-skel h-3 w-16 shrink-0" style={{ '--d': `${i * 0.14}s` }} />
            </div>
          ))}
        </div>
      </section>

      <ol className={stepCard + ' m-0 mt-3 list-none px-4 py-1'}>
        {READ_STEPS.map((t, i) => {
          const done = i < step
          const now = i === step
          return (
            <li key={t} className={'flex gap-3 py-3 ' + (i ? 'border-t border-line' : '')} aria-current={now ? 'step' : undefined}>
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
                {done && (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-white">
                    <Icon name="check" size={14} />
                  </span>
                )}
                {now && <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-brand-500 border-t-transparent motion-reduce:animate-none" />}
                {!done && !now && <span className="h-5 w-5 rounded-full border-2 border-line" />}
              </span>
              <span className="min-w-0">
                <span className={'block text-sm font-bold ' + (done || now ? '' : 'text-muted')}>{t}</span>
                <span className="mt-0.5 block text-xs text-muted">{details[i]}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <p className="mb-0 mt-3 flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[11.5px]">
        <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
        <span>
          {aiNote
            ? 'Berkas dibaca di perangkatmu. Hanya bagian atas dokumen dan keterangan yang dikirim ke Avara AI.'
            : 'Berkas dibaca di perangkatmu dan tidak diunggah.'}
        </span>
      </p>

      <button className={pillBtn2 + ' mt-4 w-full !min-h-12'} onClick={onCancel}>{isMulti(batch) ? 'Batalkan semua' : 'Batal'}</button>
    </div>
  )
}

export function ImportSavingStage({ progress, picked, wallet }) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(progress)
  const pct = m && Number(m[2]) > 0 ? Math.min(100, Math.round((Number(m[1]) / Number(m[2])) * 100)) : null
  return (
    <div data-import-stage="saving" className="mx-auto w-full max-w-md">
      <KelolaHead title="Menyimpan" />
      <ImportSteps at={2} />

      <section className={stepCard + ' mt-4 px-5 pb-6 pt-7 text-center'} role="status" aria-live="polite">
        <div className="relative mx-auto grid h-[76px] w-[76px] place-items-center">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-[var(--chip)] border-t-brand-500 motion-reduce:animate-none" />
          {wallet
            ? <WalletMark name={wallet.name} kind={wallet.kind} size={40} />
            : <IconTile icon="av-wallet" tint="slate" size={40} />}
        </div>
        <p className="mb-0 mt-4 text-[20px] font-extrabold tabular-nums">{progress || 'Menyimpan…'}</p>
        <p className="mb-0 mt-1 text-[13.5px] text-muted">{picked.length} transaksi ke {wallet?.name || 'wallet'}</p>
        <div className="mx-auto mt-5 h-1.5 max-w-[220px] overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Kemajuan menyimpan"
             {...(pct != null ? { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct } : {})}>
          {pct != null
            ? <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(4, pct)}%` }} />
            : <div className="imp-indet h-full w-2/5 rounded-full bg-brand-500" />}
        </div>
      </section>

      <p className="mb-0 mt-3 flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[11.5px]">
        <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
        <span>Jangan tutup panel ini sampai selesai.</span>
      </p>
    </div>
  )
}

export function ImportDoneStage({
  result, batch, syncing, onClose, onReset, onNextFile, onUndo,
}) {
  const r = result || {}
  const batal = !!r.dibatalkan
  const [undoing, setUndoing] = useState(false)
  const multi = isMulti(batch)
  const left = remaining(batch)
  const sum = batchSummary(batch.log)
  /* Berkas terakhir di antrean: layar selesai merangkum SEMUA berkas, bukan hanya berkas terakhir. */
  const totalMode = multi && left === 0
  const parts = [
    ['Pemasukan', r.inc, 'flow-in', 'green', '+', 'text-pos'],
    ['Pengeluaran', r.out, 'flow-out', 'red', '−', 'text-neg'],
    ['Transfer', r.tr, 'av-transfer', 'blue', '', ''],
  ].filter(([, v]) => v?.n > 0)
  const span = r.from && r.to
    ? (r.from === r.to ? shortDate(r.from) : `${shortDate(r.from)} – ${shortDate(r.to)}`)
    : ''
  const openingNote = r.opened
    ? 'Saldo awal wallet disesuaikan dengan berkas.'
    : r.mode === 'tetap' ? 'Saldo awal wallet tidak diubah.' : ''
  return (
    <div data-import-stage="done" className="mx-auto w-full max-w-md">
      <KelolaHead title={batal ? 'Impor dibatalkan' : multi && left > 0 ? `Berkas ${batch.i + 1} dari ${batch.files.length} selesai` : 'Impor selesai'} onBack={onClose} />
      <ImportSteps at={3} />

      <section className={stepCard + ' mt-4 px-5 pb-6 pt-7 text-center'} role="status">
        <svg className="imp-pop mx-auto block" width="76" height="76" viewBox="0 0 76 76" fill="none" aria-hidden="true">
          <circle cx="38" cy="38" r="37" style={{ fill: 'color-mix(in srgb, var(--pos) 16%, transparent)' }} />
          <circle className="imp-ring" cx="38" cy="38" r="35" stroke="var(--pos)" strokeWidth="3" strokeLinecap="round"
                  pathLength="1" transform="rotate(-90 38 38)" />
          <path className="imp-ring" style={{ animationDelay: '.5s' }} d="M24 39.5 L33.5 49 L52 28"
                stroke="var(--pos)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
        </svg>
        <h2 className="m-0 mt-4 text-[26px] font-extrabold leading-tight tracking-tight tabular-nums">
          {batal ? 'Impor dibatalkan' : totalMode
            ? `${sum.transaksi} transaksi diimpor`
            : r.count > 0 ? `${r.count} transaksi diimpor` : 'Rekonsiliasi tersimpan'}
        </h2>
        {batal ? (
          <p className="mb-0 mt-1.5 text-[14px] text-muted">Transaksi dari berkas ini sudah dihapus.</p>
        ) : totalMode ? (
          <p className="mb-0 mt-1.5 text-[14px] text-muted">
            dari <b className="text-ink">{sum.berkas} berkas</b>
            {sum.lewati > 0 && ` · ${sum.lewati} dilewati`}
            {sum.gagal > 0 && ` · ${sum.gagal} gagal dibaca`}
          </p>
        ) : (
          <p className="mb-0 mt-1.5 text-[14px] text-muted">
            ke wallet <b className="text-ink">{r.wallet}</b>
          </p>
        )}
        {!totalMode && !batal && span && <p className="mb-0 mt-0.5 text-[13px] text-muted">{span}</p>}
        {left > 0 && (
          <p className="mb-0 mt-3 text-[13px] text-muted">
            Berikutnya: <b className="text-ink">{upcoming(batch)?.name}</b>
          </p>
        )}
      </section>

      {totalMode && (
        <div className="imp-rise" style={{ animationDelay: '.45s' }}>
          <div className={KLABEL}>Semua berkas · saldo wallet sekarang</div>
          <div className={KCARD}>
            {batch.log.map((l) => (
              <div key={l.index} className={KROW}>
                <IconTile soft icon={l.status === 'ok' ? 'check' : 'alert'}
                          tint={l.status === 'ok' ? 'green' : l.status === 'gagal' ? 'red' : 'slate'} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold">{l.name}</div>
                  <div className="truncate text-[12.5px] text-muted">
                    {l.status === 'ok' ? `${l.count} transaksi · ${l.wallet}` : l.status === 'lewati' ? 'Dilewati' : 'Gagal dibaca'}
                  </div>
                </div>
                {l.status === 'ok' && (
                  <div className="shrink-0 text-[14px] font-extrabold tabular-nums">{rupiah(l.result?.after ?? 0)}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!totalMode && !batal && parts.length > 0 && (
        <div className="imp-rise" style={{ animationDelay: '.45s' }}>
          <div className={KLABEL}>Yang masuk ke catatan</div>
          <div className={KCARD}>
            {parts.map(([name, v, icon, tint, sign, tone]) => (
              <div key={name} className={KROW}>
                <IconTile soft icon={icon} tint={tint} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold">{name}</div>
                  <div className="text-[12.5px] text-muted">{v.n} transaksi</div>
                </div>
                <div className={'shrink-0 text-[15px] font-extrabold tabular-nums ' + tone}>{sign}{rupiah(v.sum)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!totalMode && !batal && ((r.matched ?? 0) > 0 || (r.ignored ?? 0) > 0) && (
        <div className="imp-rise" style={{ animationDelay: '.5s' }} data-import-recon-result>
          <div className={KLABEL}>Rekonsiliasi</div>
          <div className={KCARD}>
            {[
              ['Sudah cocok dengan catatan', Math.max(0, (r.matched ?? 0) - (r.trades ?? 0)), 'check', 'green'],
              ['Sudah tercatat sebagai investasi', r.trades ?? 0, 'av-invest', 'blue'],
              ['Diabaikan', r.ignored ?? 0, 'x', 'slate'],
            ].filter(([, n]) => n > 0).map(([name, n, icon, tint]) => (
              <div key={name} className={KROW}>
                <IconTile soft icon={icon} tint={tint} size={40} />
                <div className="min-w-0 flex-1 text-[15px] font-bold">{name}</div>
                <div className="shrink-0 text-[15px] font-extrabold tabular-nums">{n} baris</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!totalMode && !batal && (
      <div className="imp-rise" style={{ animationDelay: '.55s' }}>
        <div className={KLABEL}>Saldo setelah impor</div>
        <div className={KCARD + ' p-4'}>
          <div className="flex items-center gap-3">
            <WalletMark name={r.wallet || 'wallet'} kind={r.kind} size={40} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold">{r.wallet}</div>
              <div className="text-[12.5px] tabular-nums text-muted">Sebelumnya {rupiah(r.before ?? 0)}</div>
            </div>
          </div>
          <div className="mt-3 text-[30px] font-extrabold leading-none tracking-tight tabular-nums">
            <SaldoAfter before={Number(r.before) || 0} after={Number(r.after) || 0} />
          </div>
          {openingNote && <p className="mb-0 mt-2 text-[12.5px] text-muted">{openingNote}</p>}
        </div>

        {(r.created > 0 || r.updated > 0) && (
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {r.created > 0 && (
              <li className="flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[12.5px]" data-wallet-created>
                <Icon name="av-wallet" size={16} className="mt-px shrink-0 text-brand-600" />
                <span>{r.created === 1 ? 'Wallet baru' : `${r.created} wallet baru`} dibuat otomatis dari berkas.</span>
              </li>
            )}
            {r.updated > 0 && (
              <li className="flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[12.5px]">
                <Icon name="av-transfer" size={16} className="mt-px shrink-0 text-brand-600" />
                <span>{r.updated} transfer digabung dengan catatan yang sudah ada, tidak dihitung dua kali.</span>
              </li>
            )}
          </ul>
        )}
      </div>
      )}

      {!totalMode && !batal && r.importId && r.imported > 0 && onUndo && (
        <button type="button" disabled={undoing} data-import-undo
                className="mx-auto mt-5 block min-h-11 cursor-pointer text-[15px] font-bold text-neg underline disabled:opacity-50"
                onClick={async () => { setUndoing(true); try { await onUndo() } finally { setUndoing(false) } }}>
          {undoing ? 'Membatalkan…' : 'Salah impor? Batalkan impor ini'}
        </button>
      )}

      {/* Bilah tombol dipaku ke dasar layar (bukan sticky): isi layar ini pendek, jadi sticky ikut naik saat digulir. */}
      <div className="h-24" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white" data-import-bar>
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {left > 0 ? (
            <>
              <button className={pillBtn2 + ' !min-h-[52px] shrink-0 !px-5 !text-[16px]'} onClick={onClose}>Berhenti</button>
              <button className={pillBtn + ' !min-h-[52px] flex-1 !text-[16px]'} disabled={syncing} onClick={onNextFile}>
                {syncing ? 'Memuat data…' : `Lanjut ke berkas ${batch.i + 2} dari ${batch.files.length}`}
              </button>
            </>
          ) : (
            <>
              <button className={pillBtn2 + ' !min-h-[52px] shrink-0 !px-5 !text-[16px]'} onClick={onReset}>Impor lagi</button>
              <button className={pillBtn + ' !min-h-[52px] flex-1 !text-[16px]'} onClick={onClose}>Selesai</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
