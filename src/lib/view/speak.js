/* Suara jawaban asisten (Web Speech API). Dipisah dari `useVoice` supaya TTS
   bisa dipakai tanpa mikrofon dan bisa dimatikan sendiri.

   Status bisu disimpan di localStorage (bawaan: nyala). Mematikan suara juga
   menghentikan kalimat yang sedang dibacakan, jadi tombolnya terasa langsung. */

import { Capacitor, registerPlugin } from '@capacitor/core'

const KEY = 'avara:tts'

/* APK: WebView tidak punya `speechSynthesis`, jadi suara lewat plugin lokal AvaraSuara (TextToSpeech Android,
   scripts/android-native/AvaraSuaraPlugin.java). Di web tidak dipakai. */
const Suara = registerPlugin('AvaraSuara')
const native = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' } catch { return false }
}

export const ttsOn = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function stopSpeak() {
  if (native()) { try { Suara.henti().catch(() => {}) } catch { /* plugin tidak ada */ } return }
  try { window.speechSynthesis?.cancel() } catch { /* perangkat tidak mendukung */ }
}

export function setTts(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* mode privat */ }
  if (!on) stopSpeak()
}

/** Bacakan `text` dengan voice Indonesia. Mengembalikan false bila tidak bisa. */
export function speak(text) {
  if (!text || !ttsOn()) return false
  if (native()) {
    try { Suara.bicara({ teks: String(text) }).catch(() => {}); return true } catch { return false }
  }
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return false
  try {
    window.speechSynthesis.cancel()
    const u = new window.SpeechSynthesisUtterance(String(text))
    u.lang = 'id-ID'
    window.speechSynthesis.speak(u)
    return true
  } catch {
    return false
  }
}
