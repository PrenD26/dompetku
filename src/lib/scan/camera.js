/* Kamera dokumen dalam app: preview, deteksi kertas, senter, zoom, jepret.
   Semua berjalan di perangkat. Frame video hanya dibaca untuk deteksi dan
   tidak disimpan; foto hasil jepret langsung diteruskan ke pemanggil. */

import { useCallback, useEffect, useRef, useState } from 'react'
import { SHARP_WARN, detectDocument, sharpness } from './scan'

const PROBE = 420      // lebar frame kecil untuk deteksi
const TICK = 320       // ms antar deteksi
/* Video sudah diperkecil ke 420 px, jadi detail frekuensi tinggi memang
   berkurang; ambangnya lebih longgar daripada untuk foto penuh. */
const LIVE_SHARP = SHARP_WARN * 0.7

const MESSAGES = {
  unsupported: 'Browser ini belum mendukung kamera di dalam app. Pakai kamera bawaan HP.',
  denied: 'Izin kamera ditolak. Buka pengaturan situs di browser → izin kamera → izinkan, lalu coba lagi.',
  notfound: 'Kamera tidak ditemukan di perangkat ini.',
  insecure: 'Kamera hanya bisa dipakai lewat HTTPS.',
  error: 'Kamera gagal dinyalakan.',
}

/* Potong bagian tengah foto sesuai pembesaran digital, supaya hasilnya sama dengan yang terlihat. */
async function cropCenter(blob, z) {
  if (z <= 1) return blob
  const img = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width / z)
  canvas.height = Math.round(img.height / z)
  canvas.getContext('2d').drawImage(img, (img.width - canvas.width) / 2, (img.height - canvas.height) / 2,
    canvas.width, canvas.height, 0, 0, canvas.width, canvas.height)
  img.close()
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b || blob), 'image/jpeg', 0.95))
}

export function useDocCamera() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(0)
  const canvasRef = useRef(null)
  const runRef = useRef(0)
  /* Pembesaran digital (bila kamera tidak menyediakan zoom sendiri, mis. di WebView APK). 1 = tidak dipakai. */
  const cropRef = useRef(1)

  const [status, setStatus] = useState('starting')
  const [message, setMessage] = useState('')
  const [quad, setQuad] = useState(null)
  const [sharp, setSharp] = useState(0)
  const [torch, setTorch] = useState({ supported: false, on: false })
  const [zoom, setZoom] = useState({ supported: false, value: 1, max: 1 })
  const [label, setLabel] = useState('')

  const stop = useCallback(() => {
    clearInterval(timerRef.current)
    timerRef.current = 0
    const stream = streamRef.current
    streamRef.current = null
    if (stream) for (const t of stream.getTracks()) t.stop()
    const video = videoRef.current
    if (video) video.srcObject = null
  }, [])

  const start = useCallback(async () => {
    const id = ++runRef.current
    stop()
    setStatus('starting')
    setMessage('')
    setQuad(null)
    setSharp(0)

    if (!window.isSecureContext) {
      setStatus('unsupported')
      setMessage(MESSAGES.insecure)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported')
      setMessage(MESSAGES.unsupported)
      return
    }

    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
    } catch (e) {
      if (id !== runRef.current) return
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError'
      const missing = e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError'
      setStatus(denied ? 'denied' : missing ? 'error' : 'error')
      setMessage(denied ? MESSAGES.denied : missing ? MESSAGES.notfound : (e?.message || MESSAGES.error))
      return
    }
    if (id !== runRef.current) {
      for (const t of stream.getTracks()) t.stop()
      return
    }

    streamRef.current = stream
    const video = videoRef.current
    if (!video) {
      stop()
      setStatus('error')
      setMessage(MESSAGES.error)
      return
    }
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      /* autoplay diblokir: dianggap gagal, pengguna bisa menekan "Coba lagi" */
      stop()
      setStatus('error')
      setMessage('Kamera tidak bisa diputar otomatis. Ketuk "Coba lagi".')
      return
    }
    if (id !== runRef.current) return

    const track = stream.getVideoTracks()[0]
    const caps = track?.getCapabilities?.() || {}
    if (Array.isArray(caps.focusMode) ? caps.focusMode.includes('continuous') : caps.focusMode === 'continuous') {
      try {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {})
      } catch { /* sebagian browser menolak advanced constraint */ }
    }
    const torchOk = !!caps.torch
    const maxZoom = Math.min(Number(caps.zoom?.max) || 1, 5)
    setTorch({ supported: torchOk, on: false })
    cropRef.current = 1
    const digital = !(maxZoom > 1)
    setZoom({ supported: true, digital, value: 1, max: digital ? 2 : maxZoom })
    const capsText = `${'ImageCapture' in window ? 'foto penuh' : 'canvas'}${maxZoom > 1 ? ' · zoom' : ''}${torchOk ? ' · senter' : ''}`
    let labelled = false
    setStatus('live')

    if (!canvasRef.current) canvasRef.current = document.createElement('canvas')
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    timerRef.current = setInterval(() => {
      if (id !== runRef.current) return
      const v = videoRef.current
      if (!v || v.readyState < 2 || !v.videoWidth) return
      /* Dimensi kadang baru terbaca setelah frame pertama. */
      if (!labelled) {
        labelled = true
        setLabel(`${v.videoWidth}×${v.videoHeight} · ${capsText}`)
      }
      /* Skala berdasarkan sisi panjang: frame portrait 1080×1920 dan landscape
         1920×1080 sama-sama jadi ±420 px sisi panjang. */
      const k = Math.min(1, PROBE / Math.max(v.videoWidth, v.videoHeight))
      const w = Math.max(1, Math.round(v.videoWidth * k))
      const h = Math.max(1, Math.round(v.videoHeight * k))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const z = cropRef.current
      ctx.drawImage(v, (v.videoWidth - v.videoWidth / z) / 2, (v.videoHeight - v.videoHeight / z) / 2,
        v.videoWidth / z, v.videoHeight / z, 0, 0, w, h)
      const frame = ctx.getImageData(0, 0, w, h)
      const found = detectDocument(frame)
      setQuad(found ? found.quad : null)
      /* Ketajaman diukur di area bingkai panduan saja; latar gelap di tepi
         akan menggelembungkan nilainya kalau seluruh frame dipakai. */
      const cw = Math.round(w * 0.6)
      const ch = Math.round(h * 0.78)
      const crop = ctx.getImageData(Math.round(w * 0.2), Math.round(h * 0.11), cw, ch)
      setSharp(sharpness(crop))
    }, TICK)
  }, [stop])

  useEffect(() => {
    /* Ditunda satu tick supaya <video> sudah terpasang saat stream diminta. */
    const id = setTimeout(() => { start() }, 0)
    return () => {
      clearTimeout(id)
      runRef.current++
      stop()
    }
  }, [start, stop])

  const retry = useCallback(() => { start() }, [start])

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torch.on
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] })
      setTorch((t) => ({ ...t, on: next }))
    } catch {
      setTorch((t) => ({ ...t, supported: false, on: false }))
    }
  }, [torch.on])

  const setZoomValue = useCallback((v) => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const value = Math.max(1, Math.min(Number(v) || 1, zoom.max))
    if (zoom.digital) {
      cropRef.current = value
      setZoom((z) => ({ ...z, value }))
      return
    }
    try {
      track.applyConstraints({ advanced: [{ zoom: value }] })
        .then(() => setZoom((z) => ({ ...z, value })))
        .catch(() => setZoom((z) => ({ ...z, supported: false })))
    } catch {
      setZoom((z) => ({ ...z, supported: false }))
    }
  }, [zoom.max, zoom.digital])

  /* Ketuk layar untuk fokus di titik itu (Chrome Android). */
  const focusAt = useCallback(async (nx, ny) => {
    const track = streamRef.current?.getVideoTracks()[0]
    const caps = track?.getCapabilities?.() || {}
    if (!Array.isArray(caps.focusMode) || !caps.focusMode.includes('single-shot')) return false
    const z = cropRef.current
    try {
      await track.applyConstraints({
        advanced: [{ focusMode: 'single-shot', points: [{ x: 0.5 + (nx - 0.5) / z, y: 0.5 + (ny - 0.5) / z }] }],
      })
      return true
    } catch {
      return false
    }
  }, [])

  const capture = useCallback(async () => {
    const video = videoRef.current
    const track = streamRef.current?.getVideoTracks()[0]
    if (!video || !track || !video.videoWidth) throw new Error('Kamera belum siap. Tunggu sebentar lalu coba lagi.')

    /* Android Chrome: resolusi penuh sensor. */
    if ('ImageCapture' in window) {
      try {
        const shot = await new window.ImageCapture(track).takePhoto()
        if (shot?.size) return await cropCenter(shot, cropRef.current)
      } catch { /* lanjut ke canvas */ }
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95))
    if (!blob) throw new Error('Foto gagal disimpan. Coba lagi.')
    return cropCenter(blob, cropRef.current)
  }, [])

  const ready = !!quad && sharp >= LIVE_SHARP
  const hint = !quad
    ? 'Arahkan kamera ke struk'
    : ready
      ? 'Siap — tahan diam'
      : sharp < LIVE_SHARP
        ? 'Kurang tajam — ketuk layar untuk fokus'
        : 'Dekatkan sampai struk memenuhi bingkai'

  return {
    video: videoRef,
    status,
    message,
    quad,
    ready,
    hint,
    sharp,
    torch: { ...torch, toggle: toggleTorch },
    zoom: { ...zoom, set: setZoomValue },
    focusAt,
    capture,
    retry,
    stats: { label },
  }
}
