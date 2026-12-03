/* Transport WhatsApp Cloud API — sengaja tipis, seperti Telegram.

   Semua aturan (tautan, rate limit, parser, audit, balasan) ada di
   `_shared/chat`. Berkas ini hanya: menjawab verifikasi webhook, memeriksa
   tanda tangan Meta, mengambil pesan teks, memanggil `handleChat`, lalu
   mengirim balasan lewat Graph API.

   Deploy:
     supabase functions deploy whatsapp-webhook --no-verify-jwt
   Rahasia (supabase secrets set):
     WHATSAPP_TOKEN=...             token akses sistem/pengguna
     WHATSAPP_PHONE_NUMBER_ID=...   id nomor pengirim (bukan nomornya)
     WHATSAPP_VERIFY_TOKEN=...      string acak, juga diisi di dashboard Meta
     WHATSAPP_APP_SECRET=...        dipakai memeriksa X-Hub-Signature-256
     WHATSAPP_GRAPH_URL=...         opsional; bawaan https://graph.facebook.com/v26.0
   SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis.

   WhatsApp hanya bisa membalas dalam jendela layanan 24 jam sejak pesan
   terakhir pengguna — dan itu memang selalu terpenuhi di sini karena bot
   hanya menjawab pesan yang baru masuk. Jangan menambah pengiriman terjadwal
   tanpa templat yang disetujui Meta. */

import { handleChat } from '../_shared/chat/handle.js'
import { createDb } from '../_shared/chat/db.js'
import { extractMessages, verifySignature } from '../_shared/chat/whatsapp.js'

const TOKEN = Deno.env.get('WHATSAPP_TOKEN') ?? ''
const PHONE_ID = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') ?? ''
const VERIFY = Deno.env.get('WHATSAPP_VERIFY_TOKEN') ?? ''
const SECRET = Deno.env.get('WHATSAPP_APP_SECRET') ?? ''
const GRAPH = (Deno.env.get('WHATSAPP_GRAPH_URL') ?? 'https://graph.facebook.com/v26.0').replace(/\/+$/, '')

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

async function send(to: string, body: string) {
  try {
    const res = await fetch(`${GRAPH}/${PHONE_ID}/messages`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { body: body.slice(0, 4096), preview_url: false },
      }),
    })
    if (!res.ok) console.error('whatsapp send', res.status, await res.text())
  } catch (e) {
    console.error('whatsapp send', e)
  }
}

Deno.serve(async (req) => {
  /* Verifikasi langganan: Meta memanggil GET sekali saat webhook didaftarkan. */
  if (req.method === 'GET') {
    if (!VERIFY) return json({ ok: false, error: 'not_configured' }, 503)
    const url = new URL(req.url)
    const mode = url.searchParams.get('hub.mode')
    const token = url.searchParams.get('hub.verify_token')
    const challenge = url.searchParams.get('hub.challenge') ?? ''
    if (mode === 'subscribe' && token === VERIFY) return text(challenge)
    return text('forbidden', 403)
  }

  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405)
  if (!TOKEN || !PHONE_ID || !SECRET) return json({ ok: false, error: 'not_configured' }, 503)

  /* Badan mentah: tanda tangan dihitung Meta atas bytes ini, bukan hasil
     parse ulang. */
  const raw = await req.text()
  const signature = req.headers.get('x-hub-signature-256') ?? ''
  if (!(await verifySignature(raw, signature, SECRET))) return text('forbidden', 401)

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return json({ ok: true })
  }

  const { messages } = extractMessages(payload)
  /* Status pengiriman dan pesan non-teks berhenti di sini. */
  if (!messages.length) return json({ ok: true })

  const db = createDb(Deno.env)
  for (const m of messages) {
    try {
      const out = await handleChat({
        channel: 'whatsapp',
        chatId: m.from,
        messageId: m.id,
        fromId: m.from,
        text: m.text,
        at: m.timestamp ? new Date(m.timestamp * 1000) : new Date(),
      }, { db })
      if (out?.reply) await send(m.from, out.reply)
    } catch (e) {
      /* Meta mengirim ulang bila bukan 2xx. Audit sudah menyimpan pesan
         mentah, jadi kegagalan dicatat dan dibalas 200 agar tidak berulang. */
      console.error('whatsapp webhook', e)
    }
  }

  return json({ ok: true })
})
