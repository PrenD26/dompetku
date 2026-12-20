/* UI asisten suara di Dashboard: mikrofon, pil tahan, dikte, dan halaman percakapan Avara AI.

   Perintah yang dipahami (`onVoice` / parser) ada di `useVoiceFlow`. Hook ini hanya
   mengelola interaksi pengguna dengan tombol AI, pil, dan dikte ke kolom. `onVoiceRef`
   diisi induk setelah `useVoiceFlow` siap, supaya urutan deklarasi tidak saling menunggu. */
import { useEffect, useRef, useState } from 'react'
import { afterBack, useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { reduced } from '../../lib/view/smooth'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useVoice } from '../../lib/view/voice'
import { dismissAllowed, joinDraft, VOICE_TAP_GUARD_MS } from '../../lib/view/voicePill'
import { stopSpeak } from '../../lib/view/speak'

export function useVoiceUi({ desktopNow, onVoiceRef, niatSeq }) {
  const callOnVoice = (t) => {
    const fn = onVoiceRef.current
    if (typeof fn === 'function') fn(t)
  }

  const dictRef = useRef(null)
  const voice = useVoice((t) => {
    /* Dikte ke kolom ketik: hasilnya masuk ke kolom (setelah teks yang sudah diketik), tidak diproses. */
    if (dictRef.current) { finishDictation(t); return }
    /* Hasil akhir tiba selagi pil AI masih tampil. Pil ditutup dulu (entri riwayat `ai` dibuang lewat
       back) dan `onVoice` menunggu back itu tiba: kalau `onVoice` langsung membuka panel/form, entri
       panel itulah yang terbuang oleh back pil dan panelnya menutup sendiri. Di laptop tak ada pil. */
    voice.cancel()
    if (desktopNow.current) callOnVoice(t)
    else afterBack(() => callOnVoice(t))
  })
  /* Jawaban pertanyaan suara ("berapa saldo BCA") yang TERBARU; null = belum ada. Riwayat jawaban
     lama dikumpulkan `useAiThread`. */
  const [voiceAnswer, setVoiceAnswer] = useState(null)
  /* Halaman percakapan Avara AI (`AvaraAiPage`). Terbuka dengan mengetuk tombol AI, atau otomatis saat
     jawaban tiba (mis. dari tahan tombol AI). Entri riwayatnya berkunci `aipage`, terpisah dari pil
     (`ai`), jadi pil "Dengarkan lagi" yang muncul di atasnya tidak saling menimpa. */
  const [aiPage, setAiPage] = useState(false)
  /* Asal animasi pil: ukuran lingkaran tombol AI saat ditekan (lihat `startVoice`). */
  const pillOrigin = useRef(null)
  /* Penjaga klik penutup. Tombol AI hilang saat ditekan dan pil muncul tepat di bawah jari, jadi klik yang
     menyusul setelah jari diangkat jatuh ke gelombang pil atau latar gelap dan menutup pil seketika.
     Selama tombol masih ditekan nilainya Infinity; setelah dilepas, ketukan yang menyusul diabaikan sebentar. */
  const pillGuard = useRef(0)
  const canDismiss = () => dismissAllowed(performance.now(), pillGuard.current)
  /* Pil AI punya dua mode (lihat VoicePill). TAHAN tombol AI: mikrofon menyala dan lepas memproses
     ucapan (`startVoice` + `releaseVoice`). KETUK tombol AI: pil dengan kolom ketik (`openAsk`),
     dengan mik di kolomnya untuk mendikte. `asking` = pil ketik terbuka; `askText` = isi kolom, dipakai
     bersama kolom tanya lanjutan di kartu jawaban supaya satu draf mengikuti pengguna. */
  const [asking, setAsking] = useState(false)
  const [askText, setAskText] = useState('')
  /* `holding` = jari masih menahan tombol AI (petunjuk "Lepas untuk kirim"); false pada mode dengar
     terus ("Dengarkan lagi" di kartu hasil cari), yang diselesaikan dengan mengetuk batang suara. */
  const [holding, setHolding] = useState(true)
  /* Dikte ke kolom: 'pil' (pil ketik) atau 'lanjut' (kolom di kartu jawaban); null = bukan dikte.
     `dictRef` dibaca callback useVoice di atas, `dictTo` untuk menggambar. */
  const [dictTo, setDictTo] = useState(null)
  /* Ukuran lingkaran tombol AI jadi asal animasi pil (VoicePill); diukur SEBELUM pil tampil karena
     tombolnya langsung disembunyikan. */
  const markOrigin = (originEl) => {
    const b = originEl?.getBoundingClientRect?.()
    pillOrigin.current = b?.width && b?.height
      ? { left: b.left, top: b.top, width: b.width, height: b.height }
      : null
  }
  /* Tombol asisten suara di Dock: menutup jawaban lama dan menghentikan bacaan sebelum mikrofon menyala.
     Sesi dimulai dalam mode tahan: hasil akhir ditahan sampai tombol dilepas (`releaseVoice`). */
  const armVoice = (originEl) => {
    markOrigin(originEl)
    pillGuard.current = Infinity
    voice.start({ auto: false, keepAlive: true })
  }
  const startVoice = (originEl) => {
    niatSeq.current += 1
    stopSpeak(); setVoiceAnswer(null); setHolding(true); armVoice(originEl)
  }
  /* Mode dengar terus: pil tetap terbuka (batang suara, geser kembali, atau area gelap yang menutup);
     ucapan diproses sendiri setelah diam sebentar. */
  const tapVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    setHolding(false)
    voice.setAuto(true)
  }
  /* Ketuk tombol AI: buka halaman percakapan. Isi kolom dikosongkan; riwayatnya dipertahankan (atau
     dimulai ulang oleh Dashboard bila sudah lama didiamkan). Jawaban terakhir ikut tampil di riwayat,
     jadi `voiceAnswer` tidak dibuang: pilihan di jawaban terbaru tetap bisa diketuk. */
  const openAsk = () => {
    niatSeq.current += 1
    stopSpeak()
    setAskText('')
    setAiPage(true)
  }
  /* Tutup halaman: dikte dihentikan, bacaan berhenti, draf dan kartu jawaban terbaru dibuang. */
  const closeAiPage = () => {
    niatSeq.current += 1
    stopSpeak()
    if (dictRef.current) { dictRef.current = null; setDictTo(null); voice.cancel() }
    setAskText('')
    setVoiceAnswer(null)
    setAiPage(false)
  }
  /* Jawaban yang tiba selagi halaman tertutup (tahan tombol AI, "Dengarkan lagi") membukanya. */
  useEffect(() => { if (voiceAnswer) setAiPage(true) }, [voiceAnswer])
  /* Tutup pil ketik tanpa mengirim (latar gelap, swipe back): draf dibuang, dikte dihentikan. */
  const closeAsk = () => {
    voice.cancel()
    dictRef.current = null
    setDictTo(null)
    setAsking(false)
    setAskText('')
  }
  /* Dikte: kalimat yang terdengar tampil di kolom (VoicePill/AskBar membaca `voice.text`) dan menjadi
     isi kolom saat dikte selesai: ketuk batang suara, atau diam sebentar. Di pil hanya mengisi kolom;
     di halaman Avara AI diam sebentar, batang berhenti, atau tombol kirim langsung mengirimnya. */
  const startDictation = (to) => {
    stopSpeak()
    dictRef.current = to
    setDictTo(to)
    voice.start({ auto: true, keepAlive: true })
  }
  const endDictation = () => {
    voice.cancel()
    dictRef.current = null
    setDictTo(null)
  }
  const finishDictation = (t) => {
    const to = dictRef.current
    endDictation()
    if (to === 'lanjut') {
      const full = joinDraft(askText, t)
      if (full) sendAsk(full)
      return
    }
    if (t) setAskText((prev) => joinDraft(prev, t))
  }
  const stopDictation = () => finishDictation(voice.finish())
  /* Halaman Avara AI: batang berhenti = hentikan dikte lalu kirim ketikan + yang terdengar. */
  const stopDictationSend = () => finishDictation(voice.finish())
  const cancelDictation = () => endDictation()
  /* Kirim isi kolom (pil ketik atau tanya lanjutan). Dikte yang masih jalan dihentikan; yang dikirim
     adalah teks yang tampil di kolom. Dari pil, pil ditutup dulu lalu `onVoice` menunggu back riwayat
     `ai` tiba (sama dengan hasil suara). Dari kartu tak ada entri riwayat, jadi langsung. */
  const sendAsk = (t) => {
    const q = String(t ?? '').trim()
    if (!q) return
    if (voice.on) voice.cancel()
    dictRef.current = null
    setDictTo(null)
    setAskText('')
    if (asking) { setAsking(false); processVoice(q) } else callOnVoice(q)
  }
  /* Ucapan diproses lewat jalur yang sama dengan hasil otomatis (`onVoice`), setelah entri
     riwayat pil dibuang lewat back. */
  const processVoice = (t) => {
    if (desktopNow.current) callOnVoice(t)
    else afterBack(() => callOnVoice(t))
  }
  /* Lepas tombol AI: proses ucapan yang sudah tertangkap. Lepas tanpa bicara = pil langsung
     tertutup (petunjuk "Lepas untuk kirim"), bukan berpindah ke mode dengar terus. */
  const releaseVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    setHolding(false)
    voice.release((t) => { if (t) processVoice(t) })
  }
  /* Ketuk batang suara (mode dengar terus): proses ucapan; bila belum ada ucapan, tutup pil tanpa memproses. */
  const finishVoice = () => {
    if (!canDismiss()) return
    const t = voice.finish()
    if (t) processVoice(t)
    else voice.cancel()
  }

  /* Pil asisten AI (HP): halaman di belakangnya digelapkan (sama dengan menu tahan tombol Catat) dan
     dikunci supaya tidak bisa digulir. Ketuk bagian gelap, swipe/tombol back (entri riwayat `ai`),
     atau ketuk pil = berhenti mendengarkan. Pil dan latar ditahan 240 ms agar animasi susut ke tombol
     AI (220 ms + ekor) selesai sebelum keduanya dilepas. Berlaku untuk mode tahan dan mode ketik;
     dikte ke kolom tanya lanjutan di kartu jawaban tidak memunculkan pil. */
  const holdUp = voice.on && !dictTo
  const pillUp = holdUp || asking
  /* Mode pil yang terakhir tampil ditahan selama animasi tutup supaya isinya tidak berganti di tengah susutan. */
  const pillTyping = useRef(false)
  if (pillUp) pillTyping.current = asking
  const pill = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  const pillScrim = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  /* Mikrofon hanya berguna bila pengenal suara ada dan pil bisa tampil. */
  const canVoice = voice.supported
  useViewLayer(pillUp, closeAsk, 'ai')
  useViewLayer(aiPage, closeAiPage, 'aipage')
  /* Halaman ditahan selama animasi keluar (300 ms + ekor, sama dengan panel Catat). */
  const page = useHeldPanel(aiPage || null, () => (reduced() ? 0 : 320))
  useEffect(() => {
    if (!pillScrim.mounted) return undefined
    lockScroll()
    return unlockScroll
  }, [pillScrim.mounted])

  return {
    voice,
    voiceAnswer, setVoiceAnswer,
    asking, setAsking,
    askText, setAskText,
    holding, setHolding,
    dictTo, dictRef,
    pillOrigin, pillGuard, canDismiss,
    markOrigin, armVoice, startVoice, tapVoice,
    openAsk, closeAsk, startDictation, finishDictation, stopDictation, stopDictationSend, cancelDictation,
    sendAsk, processVoice, releaseVoice, finishVoice,
    holdUp, pillUp, pillTyping, pill, pillScrim, canVoice,
    aiPage, setAiPage, closeAiPage, page,
  }
}
