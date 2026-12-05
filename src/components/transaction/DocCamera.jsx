import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import { useDocCamera } from '../../lib/scan/camera'
import { haptic } from '../../lib/view/haptic'

const poly = (quad) => quad.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ')

/* Sudut bingkai: hijau saat struk siap dijepret, putih redup selagi mencari. */
const CORNER = 'pointer-events-none absolute h-9 w-9 border-4 transition-colors duration-200 '

/* Tombol bulat di atas latar halaman (tutup, senter, galeri). Warnanya token
   tema, jadi terang/gelap otomatis; hanya viewfinder yang selalu gelap. */
const ROUND = 'grid shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] p-0 text-ink transition-opacity disabled:cursor-default disabled:opacity-40'

const ZOOMS = [{ key: 1, label: '1×' }, { key: 2, label: '2×' }]

/* Layar kamera pindai struk, gaya One UI: halaman penuh mengikuti tema (latar
   `--base`), viewfinder gelap bersudut besar.
   Atas: tutup, lalu judul besar + petunjuk. Tengah: viewfinder dengan bingkai
   sudut dan pil status. Bawah: senter · jepret · zoom (SegTabs). Tidak ada
   pintasan galeri di sini; galeri ada di layar pilihan sebelum kamera.
   Memakai `fixed inset-0` di dalam panel penuh, jadi menutup judul panel
   (ScanReceipt tidak memasang ScanHead saat kamera terbuka). */
export default function DocCamera({ onCapture, onClose, onFallback }) {
  const {
    video, status, message, quad, ready, hint,
    torch, zoom, focusAt, capture: takePhoto, retry, stats,
  } = useDocCamera()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const live = status === 'live'

  /* Bingkai berubah hijau (struk siap dijepret): satu ketukan halus sebagai penanda. */
  useEffect(() => { if (ready) haptic('tick') }, [ready])

  const shoot = async () => {
    if (busy) return
    haptic('press')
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
    const r = e.currentTarget.getBoundingClientRect()
    focusAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }

  const corner = CORNER + (ready ? 'border-[#5EE0A0]' : 'border-white/70')

  return (
    <div data-no-swipe="" className="fixed inset-0 z-10 bg-[var(--base)] text-ink">
      <div className="mx-auto flex h-full w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">

        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label="Tutup kamera, kembali ke pilihan"
                  className={ROUND + ' h-12 w-12'}>
            <Icon name="x" size={20} />
          </button>
        </div>

        <h1 className="m-0 mt-3.5 px-2 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em]">Arahkan ke struk</h1>
        <p className="mb-0 mt-1.5 px-2 text-sm font-medium text-muted">Penuhi bingkai, lalu tahan diam.</p>

        <div
          className="relative mt-4 min-h-0 flex-1 overflow-hidden rounded-[32px] bg-black"
          onClick={live ? tap : undefined}
        >
          <video ref={video} playsInline muted autoPlay className="h-full w-full object-contain" />

          {live && (
            <>
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="xMidYMid meet"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {quad && (
                  <polygon
                    points={poly(quad)}
                    fill="none"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    className={ready ? 'stroke-pos' : 'stroke-white/70'}
                  />
                )}
              </svg>

              <div className="pointer-events-none absolute inset-x-9 inset-y-11" aria-hidden="true">
                <span className={corner + ' left-0 top-0 rounded-tl-[18px] border-b-0 border-r-0'} />
                <span className={corner + ' right-0 top-0 rounded-tr-[18px] border-b-0 border-l-0'} />
                <span className={corner + ' bottom-0 left-0 rounded-bl-[18px] border-r-0 border-t-0'} />
                <span className={corner + ' bottom-0 right-0 rounded-br-[18px] border-l-0 border-t-0'} />
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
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
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center">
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

        {error && (
          <p role="alert" className="mb-0 mt-3 rounded-2xl bg-[var(--alert-bg)] px-3.5 py-2.5 text-sm text-neg">{error}</p>
        )}

        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center">
          <button type="button" onClick={torch.toggle} disabled={!live || !torch.supported}
                  aria-pressed={torch.on}
                  aria-label={torch.on ? 'Matikan senter' : 'Nyalakan senter'}
                  className={ROUND + ' h-14 w-14 justify-self-start ' + (torch.on ? '!border-transparent !bg-brand-500 !text-white' : '')}>
            <Icon name="sun" size={22} />
          </button>

          <button type="button" onClick={shoot} disabled={!live || busy} aria-label="Jepret"
                  className="h-[84px] w-[84px] cursor-pointer rounded-full border-4 border-brand-500 bg-transparent p-1.5 transition-transform active:scale-95 disabled:cursor-default disabled:opacity-50">
            <span className="block h-full w-full rounded-full bg-brand-500" />
          </button>

          {live && zoom.supported ? (
            <SegTabs items={ZOOMS} value={zoom.value} onChange={zoom.set} label="Zoom"
                     className="h-14 w-[116px] items-stretch justify-self-end !rounded-full [&>.dock-indicator-seg]:!rounded-full"
                     itemClass="!rounded-full text-sm" />
          ) : (
            <span aria-hidden="true" />
          )}
        </div>

        <p className="mb-0 mt-4 text-center text-[12.5px] font-semibold text-muted">
          {busy ? 'Memproses…' : 'Ketuk layar untuk fokus · Dibaca di HP, tidak diunggah'}
        </p>
        {stats.label && <p className="m-0 mt-1 truncate text-center text-[11px] text-muted opacity-70">{stats.label}</p>}
      </div>
    </div>
  )
}
