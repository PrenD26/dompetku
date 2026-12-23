import { useEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import { useDocCamera } from '../../lib/scan/camera'
import { aiOn } from '../../lib/view/avaraAi'

const poly = (quad) => quad.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ')

/* Sudut bingkai: hijau saat struk siap dijepret, putih redup selagi mencari. */
const CORNER = 'pointer-events-none absolute h-9 w-9 border-4 transition-colors duration-200 '

/* Tombol bulat kaca di atas gambar kamera (tutup, senter, galeri). Kamera selalu gelap, jadi warnanya
   tetap, tidak ikut tema. */
const GLASS = 'grid shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[rgba(30,35,46,0.6)] p-0 text-white backdrop-blur-md transition-opacity disabled:cursor-default disabled:opacity-40'

const ZOOMS = [{ key: 1, label: '1×' }, { key: 2, label: '2×' }]

/* Layar kamera Pindai Struk: kamera memenuhi seluruh layar (gambar di-`cover`, tanpa garis hitam di
   kiri-kanan), kontrol melayang di atasnya.
   Atas: tutup · judul · senter. Tengah: bingkai sudut dan pil status. Bawah: galeri · jepret · zoom.
   Ini layar pertama panel scan; tidak ada layar pilihan sebelumnya, jadi galeri ada di sini.
   Bagian gambar yang keluar layar (kiri-kanan) tetap ikut terfoto, karena hasil jepretan selalu bingkai utuh.
   Memakai `fixed inset-0` di dalam panel penuh (ScanReceipt tidak memasang ScanHead saat kamera terbuka). */
export default function DocCamera({ onCapture, onClose, onFallback, onGallery, notice = '' }) {
  const {
    video, status, message, quad, ready, hint,
    torch, zoom, focusAt, capture: takePhoto, retry,
  } = useDocCamera()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const live = status === 'live'

  /* Gambar kamera diperbesar sampai menutup layar (cover). Ukuran kotak gambar dihitung sendiri supaya
     polygon deteksi dan ketuk-untuk-fokus memakai kotak yang sama persis dengan videonya. */
  const stage = useRef(null)
  const view = useRef(null)
  const [ratio, setRatio] = useState(9 / 16)
  const [size, setSize] = useState(null)
  useEffect(() => {
    const el = stage.current
    if (!el) return undefined
    const fit = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (!w || !h) return
      const bw = Math.max(w, h * ratio)
      setSize({ w: bw, h: bw / ratio })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ratio])

  const shoot = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const blob = await takePhoto()
      await onCapture(blob)
    } catch (e) {
      setError(e?.message || 'Gagal mengambil foto. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const tap = (e) => {
    const r = view.current?.getBoundingClientRect()
    if (!r?.width || !r?.height) return
    focusAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }

  const corner = CORNER + (ready ? 'border-[#5EE0A0]' : 'border-white/70')
  const alert = error || notice

  return (
    <div data-no-swipe="" className="doc-camera fixed inset-0 z-10 overflow-hidden bg-black text-white">
      <div ref={stage} className="absolute inset-0" onClick={live ? tap : undefined}>
        <div ref={view} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
             style={size ? { width: size.w, height: size.h } : { width: '100%', height: '100%' }}>
          <video ref={video} playsInline muted autoPlay className="h-full w-full object-fill"
                 style={zoom.digital && zoom.value > 1 ? { transform: `scale(${zoom.value})` } : undefined}
                 onLoadedMetadata={(e) => {
                   const v = e.currentTarget
                   if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight)
                 }} />
          {live && quad && (
            <svg viewBox="0 0 1 1" preserveAspectRatio="none"
                 className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              <polygon
                points={poly(quad)}
                fill="none"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                className={ready ? 'stroke-pos' : 'stroke-white/70'}
              />
            </svg>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/65 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/85 to-transparent" />

      <div className="doc-camera-body relative mx-auto flex h-full w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="pointer-events-none relative grid grid-cols-[48px_1fr_48px] items-center">
          <button type="button" onClick={onClose} aria-label="Tutup kamera"
                  className={GLASS + ' pointer-events-auto h-12 w-12'}>
            <Icon name="x" size={22} />
          </button>
          <h1 className="m-0 text-center text-xl font-extrabold tracking-[-0.02em]">Pindai Struk</h1>
          <button type="button" onClick={torch.toggle} disabled={!live || !torch.supported}
                  aria-pressed={torch.on}
                  aria-label={torch.on ? 'Matikan senter' : 'Nyalakan senter'}
                  className={GLASS + ' pointer-events-auto h-12 w-12' + (torch.on ? ' !bg-brand-500' : '')}>
            <Icon name="bolt" size={22} ui />
          </button>
        </div>

        <div className="relative mb-4 mt-6 min-h-0 flex-1 px-6">
          {live && (
            <>
              <div className="pointer-events-none absolute inset-x-6 inset-y-0" aria-hidden="true">
                <span className={corner + ' left-0 top-0 rounded-tl-[20px] border-b-0 border-r-0'} />
                <span className={corner + ' right-0 top-0 rounded-tr-[20px] border-b-0 border-l-0'} />
                <span className={corner + ' bottom-0 left-0 rounded-bl-[20px] border-r-0 border-t-0'} />
                <span className={corner + ' bottom-0 right-0 rounded-br-[20px] border-l-0 border-t-0'} />
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
                <p role="status"
                   className={'m-0 inline-flex min-h-10 items-center gap-2 rounded-full bg-[rgba(20,24,32,0.72)] px-4 text-sm font-bold backdrop-blur-md '
                     + (ready ? 'text-[#8CF0BC]' : 'text-white/90')}>
                  {ready && <Icon name="check" size={15} />}
                  {hint}
                </p>
              </div>
            </>
          )}

          {!live && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              {status === 'starting' ? (
                <>
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <p className="m-0 text-sm font-semibold text-white">Menyalakan kamera…</p>
                </>
              ) : (
                <>
                  <Icon name="alert" size={22} className="text-white/80" />
                  <p className="m-0 text-sm text-white/90">{message || 'Kamera tidak bisa dipakai.'}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={retry}
                            className="min-h-11 cursor-pointer rounded-full border-0 bg-white px-5 text-sm font-extrabold text-[#0B0D12]">
                      Coba lagi
                    </button>
                    {onFallback && (
                      <button type="button" onClick={onFallback}
                              className="min-h-11 cursor-pointer rounded-full border-0 bg-white/[0.14] px-5 text-sm font-bold text-white">
                        Pakai kamera bawaan
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {alert && (
          <p role="alert" className="mb-3 mt-0 rounded-2xl bg-[var(--alert-bg)] px-3.5 py-2.5 text-sm text-neg">{alert}</p>
        )}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <button type="button" onClick={onGallery} disabled={busy} aria-label="Pilih dari galeri"
                  className={GLASS + ' h-14 w-14 justify-self-start !bg-white/[0.18]'}>
            <Icon name="image" size={24} />
          </button>

          <button type="button" onClick={shoot} disabled={!live || busy} aria-label="Jepret"
                  className="h-[84px] w-[84px] cursor-pointer rounded-full border-4 border-white bg-transparent p-1.5 transition-transform active:scale-95 disabled:cursor-default disabled:opacity-50">
            <span className="block h-full w-full rounded-full bg-brand-500" />
          </button>

          {live && zoom.supported ? (
            <SegTabs items={ZOOMS} value={zoom.value} onChange={zoom.set} label="Zoom"
                     className="h-14 w-[116px] items-stretch justify-self-end !rounded-full !border-transparent !bg-white/[0.18] [&>.dock-indicator-seg]:!rounded-full"
                     itemClass="!rounded-full text-sm [&[aria-pressed=false]]:!text-white" />
          ) : (
            <span aria-hidden="true" />
          )}
        </div>

        <p className="mb-0 mt-4 text-center text-[12.5px] font-semibold text-white/80">
          {busy ? 'Memproses…' : `Ketuk layar untuk fokus · ${aiOn() ? 'Dibaca Avara AI' : 'Dibaca di HP, tidak diunggah'}`}
        </p>
      </div>
    </div>
  )
}
