/* Transport Telegram — sengaja tipis.

   Semua aturan (tautan, rate limit, parser, audit, balasan) ada di
   `_shared/chat`. Berkas ini hanya: verifikasi rahasia webhook, ambil pesan,
   panggil `handleChat`, kirim balasan.

   Deploy:
     supabase functions deploy telegram-webhook --no-verify-jwt
   Rahasia (supabase secrets set):
     TELEGRAM_BOT_TOKEN=...
     TELEGRAM_WEBHOOK_SECRET=...   (string acak, juga dipakai saat setWebhook)
   SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis. */

import { handleChat } from '../_shared/chat/handle.js'
import { createDb } from '../_shared/chat/db.js'

const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const SECRET = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') ?? ''
const API = `https://api.telegram.org/bot${TOKEN}`

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

/* Perbandingan waktu-tetap sederhana; rahasia panjangnya tetap. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function send(chatId: string, text: string) {
  try {
    const res = await fetch(`${API}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4096),
        disable_web_page_preview: true,
      }),
    })
    if (!res.ok) console.error('telegram send', res.status, await res.text())
  } catch (e) {
    console.error('telegram send', e)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'GET') return json({ ok: true, channel: 'telegram' })
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405)
  if (!TOKEN || !SECRET) return json({ ok: false, error: 'not_configured' }, 503)

  if (!safeEqual(req.headers.get('x-telegram-bot-api-secret-token') ?? '', SECRET)) {
    return json({ ok: false }, 401)
  }

  let update: Record<string, unknown>
  try {
    update = await req.json()
  } catch {
    return json({ ok: true })
  }

  const message = (update.message ?? null) as {
    message_id?: number
    date?: number
    text?: string
    chat?: { id?: number | string; type?: string }
    from?: { id?: number | string; is_bot?: boolean }
  } | null

  /* Hanya pesan baru di chat pribadi. Pesan grup bisa ditulis siapa pun yang
     ada di grup itu, jadi tidak boleh menyentuh catatan pemilik akun. */
  if (!message || typeof message.text !== 'string') return json({ ok: true })
  if (message.from?.is_bot) return json({ ok: true })
  if (message.chat?.type !== 'private') return json({ ok: true })

  const chatId = String(message.chat?.id ?? '')
  if (!chatId) return json({ ok: true })

  try {
    const db = createDb(Deno.env)
    const out = await handleChat({
      channel: 'telegram',
      chatId,
      messageId: String(message.message_id ?? ''),
      fromId: message.from?.id != null ? String(message.from.id) : null,
      text: message.text,
      at: message.date ? new Date(message.date * 1000) : new Date(),
    }, { db })
    if (out?.reply) await send(chatId, out.reply)
  } catch (e) {
    /* Jangan biarkan Telegram mengirim ulang berulang kali: balas 200 dan
       catat. Pesan mentah sudah tersimpan di audit bila kegagalan terjadi
       setelah insert. */
    console.error('telegram webhook', e)
  }

  return json({ ok: true })
})
