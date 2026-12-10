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
        {tipsOpen && (
          <p className="m-0 px-2 text-center text-[12.5px] leading-relaxed text-muted">
            Letakkan struk di permukaan rata, cahaya cukup, dan penuhi bingkai. Huruf kecil yang buram
            membuat nominal tidak terbaca.
          </p>
        )}
      </div>
    </div>
  )
}

function ScanReading({ preview = '', status = '', pct = 0, onCancel }) {
  return (
    <>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
        {preview ? (
          <img src={preview} alt="Pratinjau struk"
               className="h-16 w-16 shrink-0 rounded-xl bg-brand-100 object-cover" />
        ) : (
          <span aria-hidden="true"
                className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-600">
            <Icon name="file" size={20} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-[13px] font-bold">{status}</span>
            <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-muted">
              {Math.round(pct)}%
            </span>
          </div>
          <div className="mt-2"><ProgressBar variant="wave" value={pct} /></div>
        </div>
      </div>

      <p className="mb-0 mt-3 text-[11.5px] text-muted">Jangan tutup layar ini sampai selesai.</p>
      <button type="button" className={btn2 + ' mt-4 w-full'} onClick={onCancel}>Batal</button>
    </>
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
  onPick, onDone, onReset,
}) {
  const catLabel = categories.find((c) => c.id === result.categoryId)?.name || ''
  const shown = result.items?.slice(0, 12) ?? []
  /* Status baca diwakili satu chip, bukan paragraf merah terpisah: nominal
     kosong = masalah, nominal ada tapi ragu = perlu dicek, sisanya yakin. */
  const tone = !amount
    ? 'bg-[var(--alert-bg)] text-neg'
    : result.confidence === 'high'
      ? 'bg-[var(--ok-bg)] text-pos'
      : 'bg-[var(--warn-bg)] text-[var(--amber)]'
  const label = !amount ? 'Tidak terbaca' : result.confidence === 'high' ? 'Yakin' : 'Perlu dicek'

  return (
    <>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">Nominal yang terbaca</span>
        <span className={'shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ' + tone}>{label}</span>
      </div>

      <div className="mt-1.5 divide-y divide-line rounded-2xl border border-line bg-white">
        <Row label="Nominal">
          <b className={'text-right tabular-nums ' + (amount ? 'text-[17px] font-extrabold' : 'text-[13px] font-bold text-neg')}>
            {amount ? rupiah(amount) : '—'}
          </b>
        </Row>
        <Row label="Tanggal">
          <b className="truncate text-right text-[13px] tabular-nums">{fmtDate(result.date)}</b>
        </Row>
        <Row label="Jam">
          <b className="truncate text-right text-[13px] tabular-nums">{result.time || '—'}</b>
        </Row>
        <Row label="Pedagang">
          <b className="truncate text-right text-[13px]">{result.merchant || '—'}</b>
        </Row>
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
        {catLabel && (
          <Row label="Kategori">
            <b className="truncate text-right text-[13px]">{catLabel}</b>
          </Row>
        )}
        {result.payment && (
          <Row label="Pembayaran">
            <b className="truncate text-right text-[13px]">{PAYMENT_LABEL[result.payment]}</b>
          </Row>
        )}
        {autoCrop != null && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5">
            {preview && (
              <img src={preview} alt=""
                   className="h-9 w-9 shrink-0 rounded-lg bg-brand-100 object-cover" />
            )}
            <span className="min-w-0 text-[11px] leading-snug text-muted">
              {autoCrop
                ? 'Kertas terdeteksi — foto dipotong otomatis.'
                : 'Kertas tidak terdeteksi — seluruh foto dibaca.'}
            </span>
          </div>
        )}
      </div>

      <AiNote status={result.ai?.status} mode={result.ai?.mode} detail={result.ai?.detail} />

      {shown.length > 0 && (
        <div className="mt-4">
          <div className={EYEBROW}>Rincian</div>
          <div className="mt-1.5 divide-y divide-line rounded-2xl border border-line bg-white">
            {shown.map((it, i) => (
              <div key={`${it.name}-${i}`} className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[13px]">{it.name}</span>
                  {it.qty > 1 && it.price != null && (
                    <span className="text-[11px] text-muted">{it.qty} pcs × {rupiah(it.price)}</span>
                  )}
                </span>
                <b className="shrink-0 text-[13px] tabular-nums">{rupiah(it.amount)}</b>
              </div>
            ))}
            {result.items.length > shown.length && (
              <p className="m-0 px-3.5 py-2 text-[11.5px] text-muted">+ {result.items.length - shown.length} item lainnya</p>
            )}
            {EXTRA_ROWS.filter(([k]) => result.extras?.[k]).map(([k, label]) => (
              <div key={k} className="flex min-h-10 items-center justify-between gap-3 px-3.5 py-2">
                <span className="text-[12.5px] text-muted">{label}</span>
                <span className="text-[13px] tabular-nums">{k === 'discount' ? '− ' : ''}{rupiah(result.extras[k])}</span>
              </div>
            ))}
          </div>
          {result.check?.status === 'match' && (
            <p className="mb-0 mt-2 rounded-xl bg-[var(--ok-bg)] px-3 py-2 text-[11.5px] font-semibold text-pos">
              Rincian cocok dengan total.
            </p>
          )}
          {result.check?.status === 'diff' && (
            <p className="mb-0 mt-2 rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-[11.5px] font-semibold text-[var(--amber)]">
              Rincian berselisih {rupiah(result.check.diff)} dengan total. Cek lagi sebelum menyimpan.
            </p>
          )}
        </div>
      )}

      {!amount && (
        <p className="mb-0 mt-2 text-[11.5px] text-neg">
          Pilih angka yang terbaca di bawah, atau isi manual di form berikutnya.
        </p>
      )}

      {result.candidates?.length > 0 && (
        <div className="mt-4">
          <div className={EYEBROW}>Angka lain yang terbaca</div>
          <p className="mb-0 mt-0.5 text-[11px] text-muted">Ketuk bila yang benar.</p>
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
      )}

      {result.text && (
        <details className="mt-3 border-t border-line pt-1 [&[open]_svg]:rotate-180">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-muted">
            Lihat teks terbaca
            <Icon name="chevron-down" size={12} className="shrink-0 transition-transform" />
          </summary>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-brand-100/60 p-3 text-[11px] text-muted">
            {result.text.slice(0, 1200)}
          </pre>
        </details>
      )}

      <div className="mt-4 flex gap-2">
        <button className={btn + ' flex-1'} onClick={onDone}>Isi transaksi</button>
        <button className={btn2} onClick={onReset}>Foto lain</button>
      </div>
    </>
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
  }

  /* Kamera adalah layar kedua di dalam sheet scan: gestur back menutup kamera
     dulu, bukan seluruh sheet. */
  /* Masuk/keluar kamera memakai geser horizontal yang sama dengan Kelola dan
     Profil (`navTransition`). Keluar lewat tombol tutup maupun gestur back. */
  const leaveCamera = () => { navTransition('back', reset) }
  useViewLayer(step === 'camera', leaveCamera)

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
        <ScanReading preview={preview} status={status} pct={pct}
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
          onPick={setPicked}
          onDone={() => onDone({ ...result, amount })}
          onReset={reset}
        />
      )}

      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
      <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
    </div>
  )
}
