/* Pencatatan cepat dari notifikasi Android Chrome.

   Service worker (`public/sw-custom.js`) mengirim teks balasan notifikasi ke
   fungsi ini. Perangkat membuktikan dirinya dengan token 32 byte yang dibuat
   sendiri; server hanya menyimpan SHA-256-nya di `notification_devices`. Tidak
   ada JWT dan tidak ada kunci layanan di klien — karena itu fungsi ini harus
   di-deploy dengan `--no-verify-jwt`, dan keamanannya bergantung pada token.

   Semua aturan transaksi tetap di `_shared/chat/handle.js` lewat kanal `web`,
   dengan id perangkat sebagai `chatId`. Artinya rate limit 30 pesan/jam,
   idempotensi `(channel, chat_id, message_id)`, `batal`, dan audit bekerja
   sama seperti Telegram/WhatsApp.

   Deploy:
     supabase functions deploy catat-cepat --no-verify-jwt
   Rahasia tambahan: tidak ada (SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY
   disediakan otomatis). */

import { handleChat } from '../_shared/chat/handle.js'
import { createDb } from '../_shared/chat/db.js'

const TOKEN_RE = /^[0-9a-f]{64}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_TEXT = 500

/* Peramban boleh memanggil dari origin mana pun: yang menentukan izin adalah
   token, bukan header Origin. Jangan kirim kredensial (cookie) — fungsi ini
   tidak memakainya. */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  })

async function sha256Hex(text: string) {
  const bytes = new TextEncoder().encode(text)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  let out = ''
  for (const b of digest) out += b.toString(16).padStart(2, '0')
  return out
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400)
  }

  const token = typeof body.token === 'string' ? body.token.trim().toLowerCase() : ''
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  const messageId = typeof body.messageId === 'string' ? body.messageId.trim() : ''

  if (!TOKEN_RE.test(token)) return json({ ok: false, error: 'invalid_token' }, 401)
  if (!text) return json({ ok: false, error: 'empty' }, 400)
  if (text.length > MAX_TEXT) return json({ ok: false, error: 'too_long' }, 400)
  if (!UUID_RE.test(messageId)) return json({ ok: false, error: 'invalid_message_id' }, 400)

  const db = createDb(Deno.env)
  const device = await db.findDeviceByTokenHash(await sha256Hex(token))
  if (!device) return json({ ok: false, error: 'unknown_device' }, 401)

  const now = new Date()
  try {
    const out = await handleChat({
      channel: 'web',
      chatId: device.id,
      messageId,
      fromId: device.id,
      text,
      at: now,
    }, { db, now })

    /* `reply: null` berarti tidak ada balasan (mis. kena rate limit lanjutan).
       Duplikat tetap sukses: webhook/percobaan ulang tidak boleh dicatat dua
       kali, dan pengguna tidak perlu disuruh mengetik lagi. */
    const reply = out?.reply
      ?? (out?.duplicate ? 'Catatan ini sudah tersimpan.' : null)

    try { await db.touchDevice(device.id, now) } catch { /* bukan alasan gagal mencatat */ }

    return json({ ok: true, duplicate: Boolean(out?.duplicate), reply })
  } catch (e) {
    console.error('catat-cepat', e)
    return json({ ok: false, error: 'server' }, 500)
  }
})
