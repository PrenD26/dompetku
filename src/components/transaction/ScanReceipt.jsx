import { useEffect, useRef, useState } from 'react'
import { btn, btn2 } from '../../lib/view/ui'
import { rupiah } from '../../lib/util/format'
import Icon from '../ui/Icon'
import DocCamera from './DocCamera'
import ProgressBar from '../ui/ProgressBar'
import { Tint } from '../ui/PanelParts'
import { readText, stopOcr } from '../../lib/scan/ocr'
import { PAYMENT_LABEL, enrichReceipt, readReceiptImage } from '../../lib/scan/receiptAi'
import { aiOn } from '../../lib/view/avaraAi'
import { SHARP_WARN, prepare, toJpegDataUrl } from '../../lib/scan/scan'
import { useViewLayer } from '../../lib/view/history'
import { navTransition } from '../../lib/view/vt'
import { KelolaTitle } from '../layout/KelolaFrame'
import PhotoViewer from '../ui/PhotoViewer'
import Collapse from '../ui/Collapse'

const fmtDate = (iso) => (iso
  ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
  : '—')

const steps = {
  core: 'Menyiapkan mesin OCR…',
  language: 'Mengunduh bahasa Indonesia…',
  api: 'Menyiapkan pembaca…',
  text: 'Membaca teks struk…',
  retry: 'Membaca ulang dengan cara lain…',
  ai: 'Avara AI membaca struk…',
}

/* Persen HANYA ditampilkan di kanan kartu (satu angka). Label tidak lagi memuat
   persen sendiri: dulu label memakai progres per-lintasan (0–100% tiap
   lintasan) sedangkan angka di kanan memakai progres gabungan, jadi dua angka
   berbeda tampil bersamaan. */
const labelFor = (status = '', pass = 1) => {
  if (/language|traineddata/i.test(status)) return steps.language
  if (/core|initializing tesseract/i.test(status)) return steps.core
  if (/api/i.test(status)) return steps.api
  if (/recogniz/i.test(status)) return pass > 1 ? steps.retry : steps.text
  return 'Memproses…'
}

/* Judul layar per langkah. Panel ini halaman penuh (lihat KELOLA_FULL di
   Dashboard): tombol tutup bulat + judul besar, sama dengan halaman Kelola. */
const HEAD = {
  pick: 'Pindai struk',
  camera: 'Arahkan ke struk',
  read: 'Sedang membaca…',
  weak: 'Foto kurang tajam',
  done: 'Periksa hasilnya',
}
const EYEBROW = 'text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted'

function ScanHead({ step = 'pick', onClose }) {
  return <KelolaTitle title={HEAD[step] ?? HEAD.pick} onClose={onClose} closeIcon={<Icon name="x" size={18} />} />
}

function Pill({ icon, children }) {
  return (
    <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-[13px] font-semibold text-muted">
      <Icon name={icon} size={13} className="shrink-0" />
      {children}
    </span>
  )
}

/* Ilustrasi struk + bingkai pindai. Aksen memakai `currentColor` (text-brand-500)
   dan --a200, jadi ikut warna aksen yang dipilih pengguna. */
function ScanArt() {
  return (
    <svg viewBox="0 0 220 210" role="img" aria-label="Ilustrasi struk yang dipindai"
         className="h-[180px] w-auto text-brand-500">
      <path fill="#fff" d="M60 34a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v140l-12.5-9-12.5 9-12.5-9-12.5 9-12.5-9-12.5 9-12.5-9-12.5 9z" />
      {/* Kertas x 60–160: isi memakai bantalan 16 di kiri dan kanan (x 76–144),
          semua baris berakhir tepat di x 144 supaya tidak menempel tepi kertas. */}
      <rect x="84" y="46" width="52" height="8" rx="4" style={{ fill: 'var(--a200)' }} />
      <g fill="#E1E7F2">
        <rect x="76" y="72" width="36" height="6" rx="3" /><rect x="122" y="72" width="22" height="6" rx="3" />
        <rect x="76" y="90" width="44" height="6" rx="3" /><rect x="128" y="90" width="16" height="6" rx="3" />
        <rect x="76" y="108" width="32" height="6" rx="3" /><rect x="118" y="108" width="26" height="6" rx="3" />
      </g>
      <g fill="currentColor">
        <rect x="76" y="136" width="28" height="9" rx="4.5" /><rect x="112" y="136" width="32" height="9" rx="4.5" />
        <rect x="34" y="123" width="152" height="4" rx="2" opacity=".85" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M40 44V28a14 14 0 0 1 14-14h16" /><path d="M180 44V28a14 14 0 0 0-14-14h-16" />
        <path d="M40 166v16a14 14 0 0 0 14 14h16" /><path d="M180 166v16a14 14 0 0 1-14 14h-16" />
      </g>
    </svg>
  )
}

/* Layar pilihan: ilustrasi, dua tombol pil besar di dasar halaman (`mt-auto`),
   info jalur baca sebagai chip: Avara AI menyala = foto dibaca Avara AI (dikirim), mati = dibaca di HP. Tingginya diisi sampai dasar layar supaya
   tombol utama selalu dekat jempol. */
function ScanIntro({ error = '', ai = false, tipsOpen = false, onTips, onCamera, onGallery }) {
  return (
    <div className="flex min-h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col">
      <div className="mt-5 grid h-[220px] place-items-center rounded-[32px] bg-brand-100">
        <ScanArt />
      </div>
      <p className="mb-0 mt-5 px-2 text-[15px] leading-6 text-muted">
        Foto struk belanja, slip gaji, atau bukti transfer.{' '}
        {ai
          ? 'Fotonya dibaca Avara AI sepenuhnya, jadi rincian item dan nominalnya lebih akurat.'
          : 'Fotonya dibaca langsung di HP ini. Nyalakan Avara AI di Profil → Pengaturan untuk hasil yang lebih akurat.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2 px-0.5">
        {ai ? (
          <>
            <Pill icon="ai">Dibaca Avara AI</Pill>
            <Pill icon="cloud">Foto dikirim ke Avara AI</Pill>
          </>
        ) : (
          <>
            <Pill icon="lock">Foto tidak diunggah</Pill>
            <Pill icon="cloud">±4 MB pertama kali</Pill>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mb-0 mt-4 rounded-2xl bg-[var(--alert-bg)] px-3.5 py-2.5 text-sm text-neg">{error}</p>
      )}
      <div className="mt-auto flex flex-col gap-3 pt-8">
        <button type="button" onClick={onCamera}
                className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/30 bg-brand-500 text-base font-extrabold text-white hover:bg-brand-600">
          <Icon name="camera" size={18} />
          Ambil dari kamera
        </button>
        <button type="button" onClick={onGallery}
                className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-brand-100 text-base font-extrabold text-brand-600 hover:brightness-95">
          <Icon name="image" size={18} />
          Pilih dari galeri
        </button>
        <button type="button" onClick={onTips} aria-expanded={tipsOpen}
                className="mx-auto flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-muted">
          Tips memotret
          <Icon name="chevron-down" size={12} className={'transition-transform ' + (tipsOpen ? 'rotate-180' : '')} />
        </button>
        <Collapse open={tipsOpen}>
          <p className="m-0 px-2 text-center text-[12.5px] leading-relaxed text-muted">
            Letakkan struk di permukaan rata, cahaya cukup, dan penuhi bingkai. Huruf kecil yang buram
            membuat nominal tidak terbaca.
          </p>
        </Collapse>
      </div>
    </div>
  )
}

const FILL = 'flex min-h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col'
const BTN_MAIN = 'flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/30 bg-brand-500 text-base font-extrabold text-white hover:bg-brand-600'
const BTN_SOFT = 'flex min-h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-brand-100 text-base font-extrabold text-brand-600 hover:brightness-95'

const READ_STEPS = ['Foto disiapkan', 'Membaca teks dan nominal', 'Menyusun rincian dan mencocokkan total']

function StepDot({ state }) {
  if (state === 'done') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ok-bg)] text-pos">
        <Icon name="check" size={12} />
      </span>
    )
  }
  if (state === 'now') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100">
        <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />
      </span>
    )
  }
  return <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--a200)]" />
}

/* Ilustrasi struk dengan garis pindai yang menyapu naik-turun (`.scan-beam` di index.css).
   Aksen mengikuti warna pilihan pengguna lewat token. */
function ScanBeamArt() {
  const bar = 'h-2 rounded-full bg-[#E1E7F2]'
  return (
    <div aria-hidden="true" className="relative mt-3 h-[300px] overflow-hidden rounded-[32px] bg-brand-100">
      <div className="absolute left-1/2 top-7 h-[250px] w-[200px] -translate-x-1/2 rounded-xl bg-white px-5 py-[22px] shadow-[0_10px_30px_-12px_rgb(15_23_42_/_0.25)]">
        <div className="mx-auto mb-5 h-2.5 w-[90px] rounded-full" style={{ background: 'var(--a200)' }} />
        <div className="flex flex-col gap-[13px]">
          <div className="flex justify-between"><span className={bar + ' w-[84px]'} /><span className={bar + ' w-[38px]'} /></div>
          <div className="flex justify-between"><span className={bar + ' w-[104px]'} /><span className={bar + ' w-[30px]'} /></div>
          <div className="flex justify-between"><span className={bar + ' w-[70px]'} /><span className={bar + ' w-[44px]'} /></div>
          <div className="flex justify-between"><span className={bar + ' w-[96px]'} /><span className={bar + ' w-[34px]'} /></div>
          <div className="mt-2.5 flex justify-between"><span className="h-3 w-[52px] rounded-full bg-brand-500" /><span className="h-3 w-[66px] rounded-full bg-brand-500" /></div>
        </div>
      </div>
      <span className="scan-beam absolute inset-x-14 top-[14%] h-1 rounded-full bg-brand-500" />
    </div>
  )
}

/* Layar membaca: ilustrasi pindai, satu angka persen, dan tiga tahap sebagai penanda posisi.
   Tahap hanya turunan dari status dan persen yang sudah ada, tidak menambah pelacakan baru. */
function ScanReading({ status = '', pct = 0, ai = false, onCancel }) {
  const stage = status.startsWith('Menyiapkan foto') ? 0 : pct >= 85 ? 2 : 1
  return (
    <div className={FILL}>
      <ScanBeamArt />
      <div className="mt-4 rounded-3xl border border-line bg-white p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-bold">{status}</span>
          <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-muted">{Math.round(pct)}%</span>
        </div>
        <div className="mt-3"><ProgressBar value={pct} /></div>
        <ul className="m-0 mt-4 flex list-none flex-col gap-3.5 p-0">
          {READ_STEPS.map((label, i) => {
            const state = i < stage ? 'done' : i === stage ? 'now' : 'next'
            const tone = state === 'now' ? 'font-extrabold' : state === 'done' ? 'font-semibold text-pos' : 'font-semibold text-muted'
            return (
              <li key={label} className={'flex items-center gap-2.5 text-[13px] ' + tone}>
                <StepDot state={state} />
                {label}
              </li>
            )
          })}
        </ul>
      </div>
      <p className="mb-0 mt-4 px-1.5 text-[12.5px] leading-normal text-muted">
        Jangan tutup layar ini sampai selesai.
        {ai ? ' Foto hanya dikirim untuk satu permintaan ini dan tidak disimpan.' : ''}
      </p>
      <div className="mt-auto pt-6">
        <button type="button" className={BTN_SOFT} onClick={onCancel}>Batal</button>
      </div>
    </div>
  )
}

function ScanWeak({ preview = '', onRetry, onContinue }) {
  return (
    <>
      {preview && (
        <img src={preview} alt="Pratinjau struk"
             className="mt-3 max-h-[132px] w-full rounded-2xl bg-brand-100 object-contain" />
      )}
      <div className="mt-3 rounded-2xl bg-[var(--warn-bg)] p-3">
        <p className="m-0 flex items-start gap-2 text-[13px] font-bold text-[var(--amber)]">
          <Icon name="alert" size={14} className="mt-0.5 shrink-0" />
          <span>Huruf kecil kemungkinan besar tidak terbaca</span>
        </p>
        <p className="mb-0 mt-1.5 text-[11.5px] leading-relaxed text-muted">
          Angka yang salah lebih berbahaya daripada tidak terbaca. Foto ulang dengan cahaya cukup dan
          struk memenuhi bingkai.
        </p>
      </div>
      <div className="mt-4 flex gap-2">
        <button className={btn + ' flex-1'} onClick={onRetry}>Foto ulang</button>
        <button className={btn2} onClick={onContinue}>Tetap lanjut</button>
      </div>
    </>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2.5">
      <span className="shrink-0 text-[12.5px] text-muted">{label}</span>
      {children}
    </div>
  )
}

const EXTRA_ROWS = [['subtotal', 'Subtotal'], ['service', 'Layanan'], ['tax', 'Pajak'], ['discount', 'Diskon']]

/* Catatan kecil tentang jalur baca hasil ini, supaya pengguna tahu rincian itu dari mana:
   Avara AI (foto dibaca AI sepenuhnya) atau pembaca di HP (saklar mati, offline, atau AI gagal). */
function AiNote({ status, mode, detail = '' }) {
  const text = {
    ok: mode === 'vision'
      ? 'Struk dibaca Avara AI langsung dari foto. Periksa nominalnya sebelum menyimpan.'
      : 'Rincian disusun Avara AI dari teks struk. Angkanya dicocokkan dengan teks yang terbaca.',
    failed: 'Avara AI belum bisa membaca struk ini, jadi dipakai hasil baca di HP.',
    rejected: 'Avara AI belum bisa membaca struk ini, jadi dipakai hasil baca di HP.',
    skip: 'Avara AI belum bisa membaca struk ini, jadi dipakai hasil baca di HP.',
    offline: 'Tidak ada internet, jadi struk dibaca di HP tanpa Avara AI.',
    off: 'Struk dibaca di HP. Nyalakan Avara AI di Profil → Pengaturan untuk hasil yang lebih akurat.',
  }[status]
  if (!text) return null
  return (
    <p className="mb-0 mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-muted">
      <Icon name="ai" size={12} className="mt-0.5 shrink-0" />
      <span>{text}{detail ? <span className="opacity-70"> ({detail})</span> : null}</span>
    </p>
  )
}

function ScanResult({
  result, amount = null, picked = null, preview = '', autoCrop = null, categories = [],
  photoRef, onPhoto, onPick, onDone, onReset,
}) {
  const catLabel = categories.find((c) => c.id === result.categoryId)?.name || ''
  const shown = result.items?.slice(0, 12) ?? []
  /* Dua bagian lipat: angka lain (terbuka bila nominal belum terbaca) dan teks mentah. */
  const [others, setOthers] = useState(!result.amount)
  const [raw, setRaw] = useState(false)
  /* Status baca diwakili satu chip di kartu total: nominal kosong = masalah,
     nominal ada tapi ragu = perlu dicek, sisanya yakin. */
  const sure = !!amount && result.confidence === 'high'
  const tone = !amount ? 'text-neg' : sure ? 'text-pos' : 'text-[var(--amber)]'
  const label = !amount ? 'Tidak terbaca' : sure ? 'Yakin' : 'Perlu dicek'
  const when = result.date
    ? [fmtDate(result.date), result.time].filter(Boolean).join(' · ')
    : (result.time || '—')
  const chip = 'inline-flex min-h-[30px] items-center rounded-full bg-white/20 px-3.5 text-[12.5px] font-bold'

  return (
    <div className={FILL}>
      <div className="mt-3 flex flex-col gap-1.5 rounded-[32px] bg-brand-500 p-[22px] text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">Total terbaca</span>
          <span className={'inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 text-xs font-extrabold ' + tone}>
            {sure && <Icon name="check" size={12} />}
            {label}
          </span>
        </div>
        <div className={'font-extrabold leading-tight tracking-tight tabular-nums ' + (amount ? 'text-[42px]' : 'text-[26px]')}>
          {amount ? rupiah(amount) : 'Tidak terbaca'}
        </div>
        {result.merchant && <div className="mt-1 text-[15px] font-bold">{result.merchant}</div>}
        <div className="text-[13px] font-medium tabular-nums">{when}</div>
        {(catLabel || result.payment) && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {catLabel && <span className={chip}>{catLabel}</span>}
            {result.payment && <span className={chip}>{PAYMENT_LABEL[result.payment]}</span>}
          </div>
        )}
      </div>

      {!amount && (
        <p className="mb-0 mt-3 px-1 text-[12px] text-neg">
          Pilih angka yang terbaca di bawah, atau isi manual di form berikutnya.
        </p>
      )}

      {preview && (
        <div className="mt-4 flex items-center gap-3 px-1">
          <button type="button" ref={photoRef} onClick={onPhoto} aria-label="Perbesar foto struk"
                  className="h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-line bg-brand-100 p-0">
            <img src={preview} alt="" draggable={false} className="h-full w-full object-cover" />
          </button>
          <span className="min-w-0 text-[12px] leading-snug text-muted">
            Ketuk foto untuk memperbesar dan cocokkan dengan struk aslinya.
            {autoCrop != null && (
              <span className="mt-0.5 block text-[11px]">
                {autoCrop
                  ? 'Kertas terdeteksi — foto dipotong otomatis.'
                  : 'Kertas tidak terdeteksi — seluruh foto dibaca.'}
              </span>
            )}
          </span>
        </div>
      )}

      {(result.address || result.receiptNo) && (
        <div className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
          {result.address && (
            <Row label="Alamat">
              <span className="min-w-0 text-right text-[12.5px] leading-snug">{result.address}</span>
            </Row>
          )}
          {result.receiptNo && (
            <Row label="No. struk">
              <b className="truncate text-right text-[12.5px] tabular-nums">{result.receiptNo}</b>
            </Row>
          )}
        </div>
      )}

      <AiNote status={result.ai?.status} mode={result.ai?.mode} detail={result.ai?.detail} />

      {shown.length > 0 && (
        <div className="mt-4">
          <div className={EYEBROW}>Rincian</div>
          <div className="mt-1.5 divide-y divide-line rounded-2xl border border-line bg-white">
            {shown.map((it, i) => (
              <div key={`${it.name}-${i}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px]">{it.name}</span>
                  {it.qty > 1 && it.price != null && (
                    <span className="text-[11.5px] text-muted">{it.qty} pcs × {rupiah(it.price)}</span>
                  )}
                </span>
                <b className="shrink-0 text-[13.5px] tabular-nums">{rupiah(it.amount)}</b>
              </div>
            ))}
            {result.items.length > shown.length && (
              <p className="m-0 px-4 py-2 text-[11.5px] text-muted">+ {result.items.length - shown.length} item lainnya</p>
            )}
            {EXTRA_ROWS.filter(([k]) => result.extras?.[k]).map(([k, label]) => (
              <div key={k} className="flex min-h-10 items-center justify-between gap-3 px-4 py-2">
                <span className="text-[12.5px] text-muted">{label}</span>
                <span className="text-[13px] tabular-nums">{k === 'discount' ? '− ' : ''}{rupiah(result.extras[k])}</span>
              </div>
            ))}
          </div>
          {result.check?.status === 'match' && (
            <p className="mb-0 mt-3 flex min-h-10 items-center gap-2 rounded-[14px] bg-[var(--ok-bg)] px-3.5 text-[12.5px] font-bold text-pos">
              <Icon name="check" size={12} className="shrink-0" />
              Rincian cocok dengan total.
            </p>
          )}
          {result.check?.status === 'diff' && (
            <p className="mb-0 mt-3 flex min-h-10 items-center gap-2 rounded-[14px] bg-[var(--warn-bg)] px-3.5 py-2 text-[12.5px] font-bold text-[var(--amber)]">
              <Icon name="alert" size={13} className="shrink-0" />
              Rincian berselisih {rupiah(result.check.diff)} dengan total. Cek lagi sebelum menyimpan.
            </p>
          )}
        </div>
      )}

      {result.candidates?.length > 0 && (
        <div className="mt-3 rounded-[18px] border border-line bg-white">
          <button type="button" aria-expanded={others} onClick={() => setOthers((v) => !v)}
                  className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 px-4 text-[13px] font-bold">
            Angka lain yang terbaca ({result.candidates.length})
            <Icon name="chevron-down" size={14}
                  className={'shrink-0 text-muted transition-transform ' + (others ? 'rotate-180' : '')} />
          </button>
          <Collapse open={others}>
            <div className="px-4 pb-4">
              <p className="mb-0 mt-0.5 text-[11.5px] text-muted">Ketuk bila yang benar.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {result.candidates.map((c) => {
                  const on = picked === c.value
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => onPick(on ? null : c.value)}
                      aria-pressed={on}
                      className={'relative min-h-11 overflow-hidden rounded-xl border px-3 text-xs font-bold tabular-nums '
                        + (on ? 'border-brand-500 text-brand-600' : 'border-line text-muted')}
                    >
                      <Tint on={on} />
                      <span className="relative">{rupiah(c.value)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </Collapse>
        </div>
      )}

      {result.text && (
        <div className="mt-3 border-t border-line pt-1">
          <button type="button" aria-expanded={raw} onClick={() => setRaw((v) => !v)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-muted">
            Lihat teks terbaca
            <Icon name="chevron-down" size={12}
                  className={'shrink-0 transition-transform ' + (raw ? 'rotate-180' : '')} />
          </button>
          <Collapse open={raw}>
            <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-brand-100/60 p-3 text-[11px] text-muted">
              {result.text.slice(0, 1200)}
            </pre>
          </Collapse>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <button type="button" className={BTN_MAIN} onClick={onDone}>Isi transaksi</button>
        <button type="button" className={BTN_SOFT} onClick={onReset}>Foto lain</button>
      </div>
    </div>
  )
}

/* `askAi(body)` memanggil Edge Function `baca-struk` (lihat `lib/scan/receiptAi.js`); `categories` dan
   `accounts` dipakai untuk memvalidasi kategori/wallet hasil AI. Tanpa keduanya scan tetap berjalan lokal. */
export default function ScanReceipt({ onDone, onClose, askAi, categories = [], accounts = [], startCamera = false }) {
  const [step, setStep] = useState('pick') // pick | camera | read | weak | done
  const [preview, setPreview] = useState('')
  const [pct, setPct] = useState(0)
  const [status, setStatus] = useState('')
  const [result, setResult] = useState(null)
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState('')
  const [autoCrop, setAutoCrop] = useState(null)
  const [tips, setTips] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const photoRef = useRef(null)
  const camRef = useRef(null)
  const galRef = useRef(null)
  const job = useRef(0)
  const weakShot = useRef(null)

  useEffect(() => () => { job.current++; stopOcr() }, [])
  /* Dibuka dari tombol kamera di kolom cari: langsung ke kamera. Dilakukan di efek (bukan nilai awal
     state) supaya entri riwayat kamera didorong SESUDAH entri panel milik Dashboard. */
  useEffect(() => { if (startCamera) setStep('camera') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  const reset = () => {
    job.current++
    stopOcr()
    weakShot.current = null
    setStep('pick')
    setResult(null)
    setPicked(null)
    setPct(0)
    setError('')
    setPreview('')
    setAutoCrop(null)
    setPhotoOpen(false)
  }

  /* Kamera adalah layar kedua di dalam sheet scan: gestur back menutup kamera
     dulu, bukan seluruh sheet. */
  /* Masuk/keluar kamera memakai geser horizontal yang sama dengan Kelola dan
     Profil (`navTransition`). Keluar lewat tombol tutup maupun gestur back. */
  const leaveCamera = () => { navTransition('back', reset) }
  useViewLayer(step === 'camera', leaveCamera)
  /* Foto besar menutup lebih dulu lewat gestur back, bukan seluruh panel scan. */
  useViewLayer(photoOpen, () => setPhotoOpen(false), 'photo')

  /* Jalur lokal (Avara AI mati, atau cadangan bila Avara AI gagal): OCR + parser di HP. `fallback` berisi
     hasil jalur Avara AI yang gagal ({ status: 'offline' | 'failed' | 'rejected' | 'skip', detail }) untuk catatan di hasil. */
  const ocr = async (canvas, id, fallback = null) => {
    const alive = () => job.current === id
    setStep('read')
    setPct(0)
    setStatus(steps.core)
    try {
      const out = await readText(canvas, (m) => {
        if (!alive()) return
        setStatus(labelFor(m?.status, m?.index))
        if (m?.status !== 'recognizing text') return
        /* Lintasan kedua hanya jalan bila lintasan pertama gagal (lib/ocr.js),
           jadi kasus umum selesai di lintasan pertama. Lintasan pertama diberi
           0–85%, lintasan kedua 85–99%, dan 100% baru saat hasil siap. Dengan
           begitu angkanya tidak pernah mundur atau macet di 50%. */
        const frac = m.progress || 0
        setPct(Math.round((m.index || 1) > 1 ? 85 + frac * 14 : frac * 85))
      })
      if (!alive()) return
      /* Jalur lokal tidak memanggil AI sama sekali: Avara AI menyala berarti foto sudah dibaca lewat `aiRead`. */
      const rich = await enrichReceipt(out.parsed, {
        text: out.text,
        enabled: false,
        ctx: { categories, accounts },
        today: new Date().toLocaleDateString('en-CA'),
      })
      if (!alive()) return
      setResult(fallback ? { ...rich, ai: { status: fallback.status, detail: fallback.detail } } : rich)
      setPct(100)
      setStep('done')
    } catch (e) {
      if (!alive()) return
      setError(e?.message || 'Gagal membaca struk')
      setStep('pick')
      setPreview('')
    }
  }

  /* Jalur Avara AI (saklar menyala): foto yang sudah dipotong dan diratakan di HP dikirim dan dibaca Avara AI
     sepenuhnya, tanpa OCR lokal. Offline, gagal, lambat, atau keluarannya ditolak → jatuh ke `ocr`. */
  const aiRead = async (shot, id) => {
    const alive = () => job.current === id
    setStep('read')
    setPct(4)
    setStatus(steps.ai)
    /* Panggilan jaringan tak punya progres: bilah merayap pelan sampai jawaban datang (maks 92%). */
    const tick = setInterval(() => {
      if (!alive()) { clearInterval(tick); return }
      setPct((p) => (p < 92 ? p + Math.max(0.5, (92 - p) * 0.06) : p))
    }, 400)
    let got = { result: null, status: 'failed' }
    try {
      /* Avara AI menerima foto utuh berwarna: potongan otomatis bisa keliru dan membuang kolom nominal. */
      got = await readReceiptImage(toJpegDataUrl(shot.photo), {
        online: navigator.onLine,
        invoke: askAi,
        ctx: { categories, accounts },
        today: new Date().toLocaleDateString('en-CA'),
      })
    } catch { /* tetap jatuh ke jalur lokal */ } finally { clearInterval(tick) }
    if (!alive()) return
    if (got.result) {
      setResult(got.result)
      setPct(100)
      setStep('done')
      return
    }
    await ocr(shot.canvas, id, got)
  }

  /* Satu pintu: saklar Avara AI menentukan jalur baca. */
  const useAi = () => aiOn() && typeof askAi === 'function'
  const read = (shot, id) => (useAi() ? aiRead(shot, id) : ocr(shot.canvas, id))

  const run = async (file) => {
    if (!file) return
    const id = ++job.current
    const alive = () => job.current === id
    setError('')
    setResult(null)
    setPicked(null)
    setPct(0)
    setStatus('Menyiapkan foto…')
    setPreview(URL.createObjectURL(file))
    setStep('read')
    try {
      const shot = await prepare(file)
      if (!alive()) return
      /* Avara AI membaca foto utuh, jadi keterangan potong otomatis hanya untuk jalur lokal. */
      setAutoCrop(useAi() ? null : shot.cropped)
      /* Foto yang terlalu blur tidak akan jadi lebih baik setelah OCR —
         lebih jujur ditolak di sini daripada menghasilkan angka salah. */
      if (!useAi() && shot.sharp < SHARP_WARN) {
        weakShot.current = shot
        setStep('weak')
        return
      }
      await read(shot, id)
    } catch (e) {
      if (!alive()) return
      setError(e?.message || 'Foto tidak bisa dibaca')
      setStep('pick')
      setPreview('')
    }
  }

  const onFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    run(file)
  }

  const amount = picked ?? result?.amount ?? null

  return (
    <div>
      {/* Satu judul + satu tombol tutup untuk sheet ini, termasuk saat kamera terbuka.
          Layar kamera tidak memasang header sendiri supaya tidak muncul dua "Tutup". */}
      {step !== 'camera' && <ScanHead step={step} onClose={onClose} />}

      {step === 'pick' && (
        <ScanIntro
          error={error}
          ai={aiOn() && typeof askAi === 'function'}
          tipsOpen={tips}
          onTips={() => setTips((v) => !v)}
          onCamera={() => { setError(''); navTransition('push', () => setStep('camera')) }}
          onGallery={() => galRef.current?.click()}
        />
      )}

      {step === 'camera' && (
        <DocCamera
          onCapture={(blob) => run(blob)}
          onClose={leaveCamera}
          onFallback={() => { reset(); setTimeout(() => camRef.current?.click(), 60) }}
        />
      )}

      {step === 'read' && (
        <ScanReading status={status} pct={pct} ai={useAi()}
                     onCancel={() => { stopOcr(); reset() }} />
      )}

      {step === 'weak' && (
        <ScanWeak
          preview={preview}
          onRetry={reset}
          onContinue={() => {
            const shot = weakShot.current
            weakShot.current = null
            if (shot) read(shot, job.current)
          }}
        />
      )}

      {step === 'done' && result && (
        <ScanResult
          result={result}
          amount={amount}
          picked={picked}
          preview={preview}
          autoCrop={autoCrop}
          categories={categories}
          photoRef={photoRef}
          onPhoto={() => setPhotoOpen(true)}
          onPick={setPicked}
          onDone={() => onDone({ ...result, amount })}
          onReset={reset}
        />
      )}

      <PhotoViewer open={photoOpen} avatar={preview} fromRef={photoRef} label="Foto struk" contain
                   onClose={() => setPhotoOpen(false)} />

      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
      <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </div>
  )
}
