/* Uji transport WhatsApp tanpa jaringan: bentuk payload Meta, verifikasi
   tanda tangan, dan alur tautan lewat token telanjang (tautan wa.me).
   Jalankan `node tests/test-chat-whatsapp.mjs`. */

import { handleChat } from '../supabase/functions/_shared/chat/handle.js'
import { extractMessages, normalizePhone, verifySignature } from '../supabase/functions/_shared/chat/whatsapp.js'
import { makeDb } from './_chat-fake-db.mjs'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)
const has = (text, part, label) => check(String(text ?? '').includes(part), label, text)

const encoder = new TextEncoder()
async function hmacHex(body, secret) {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(body)))
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ---- tanda tangan ----
{
  const secret = 'rahasia-app-123'
  /* Sengaja non-ASCII: tanda tangan dihitung atas bytes UTF-8, bukan hasil
     parse lalu stringify ulang. */
  const body = JSON.stringify({ entry: [{ changes: [{ value: { pesan: 'kopi ☕' } }] }] })
  const hex = await hmacHex(body, secret)

  eq(await verifySignature(body, 'sha256=' + hex, secret), true, 'tanda tangan sah diterima')
  eq(await verifySignature(body, 'sha256=' + hex.toUpperCase(), secret), true, 'hex huruf besar diterima')
  eq(await verifySignature(body, '  sha256=' + hex + '  ', secret), true, 'spasi di tepi diabaikan')
  eq(await verifySignature(body + ' ', 'sha256=' + hex, secret), false, 'badan berubah ditolak')
  eq(await verifySignature(body, 'sha256=' + '0'.repeat(64), secret), false, 'tanda tangan lain ditolak')
  eq(await verifySignature(body, 'sha1=' + hex, secret), false, 'algoritma lain ditolak')
  eq(await verifySignature(body, 'sha256=' + hex.slice(0, 32), secret), false, 'hex pendek ditolak')
  eq(await verifySignature(body, '', secret), false, 'tanpa header ditolak')
  eq(await verifySignature(body, 'sha256=' + hex, ''), false, 'tanpa secret ditolak')
}

// ---- membaca payload ----
{
  const payload = {
    object: 'whatsapp_business_account',
    entry: [{
      id: '102290129340398',
      changes: [{
        field: 'messages',
        value: {
          messaging_product: 'whatsapp',
          metadata: { phone_number_id: '106540352242922' },
          contacts: [{ profile: { name: 'Rina' }, wa_id: '6281234567890' }],
          messages: [{
            from: '6281234567890',
            id: 'wamid.HBgM',
            timestamp: '1762819200',
            type: 'text',
            text: { body: '  -2000 makan tunai  ' },
          }],
        },
      }],
    }],
  }
  const out = extractMessages(payload)
  eq(out.messages.length, 1, 'satu pesan teks terbaca')
  eq(out.messages[0].id, 'wamid.HBgM', 'id pesan dipakai untuk idempotensi')
  eq(out.messages[0].from, '6281234567890', 'nomor pengirim jadi chat id')
  eq(out.messages[0].text, '-2000 makan tunai', 'teks dirapikan')
  eq(out.messages[0].timestamp, 1762819200, 'timestamp dipertahankan')
  eq(out.unsupported, 0, 'tidak ada yang terbuang')

  const statuses = {
    entry: [{ changes: [{ field: 'messages', value: {
      statuses: [{ id: 'wamid.A', status: 'delivered' }],
    } }] }],
  }
  eq(extractMessages(statuses).messages.length, 0, 'status pengiriman diabaikan')
  eq(extractMessages(statuses).unsupported, 0, 'status bukan pesan terbuang')

  const media = {
    entry: [{ changes: [{ field: 'messages', value: {
      messages: [{ from: '6281', id: 'wamid.B', type: 'image', image: { id: 'x' } }],
    } }] }],
  }
  eq(extractMessages(media).messages.length, 0, 'gambar tidak diproses')
  eq(extractMessages(media).unsupported, 1, 'gambar dihitung unsupported')

  const rusak = {
    entry: [{ changes: [{ value: { messages: [
      { from: '6281', id: 'wamid.C', type: 'text', text: {} },
      { from: '', id: 'wamid.D', type: 'text', text: { body: 'halo' } },
      { id: 'wamid.E', type: 'text', text: { body: 'halo' } },
    ] } }] }],
  }
  eq(extractMessages(rusak).messages.length, 0, 'pesan tanpa badan/nomor/id dilewati')

  eq(extractMessages({}).messages.length, 0, 'payload kosong aman')
  eq(extractMessages(null).messages.length, 0, 'payload null aman')

  const dua = {
    entry: [
      { changes: [{ value: { messages: [{ from: '6281', id: 'a', type: 'text', text: { body: 'saldo' } }] } }] },
      { changes: [{ value: { messages: [{ from: '6282', id: 'b', type: 'text', text: { body: 'bantuan' } }] } }] },
    ],
  }
  eq(extractMessages(dua).messages.map((m) => m.id), ['a', 'b'], 'beberapa entri sekaligus terbaca')
  eq(normalizePhone('+62 812-3456'), '628123456', 'nomor dinormalkan ke digit')
}

// ---- alur tautan & transaksi lewat WhatsApp ----
const AT = new Date('2026-11-11T03:00:00Z')
const PHONE = '6281234567890'
const wa = (text, over = {}) =>
  ({ channel: 'whatsapp', chatId: PHONE, messageId: 'wamid.1', fromId: PHONE, text, at: AT, ...over })

{
  const db = makeDb({
    tokens: [{ token: 'K7M2QP9X', user_id: 'u1', channel: 'whatsapp', expires_at: '2026-11-11T04:00:00Z', used_at: null }],
  })

  let out = await handleChat(wa('K7M2QP9X'), { db, now: AT })
  has(out.reply, 'Terhubung ke Avara', 'token telanjang menautkan chat WhatsApp')
  eq(db.state.links.length, 1, 'tautan WhatsApp tersimpan')
  eq(db.state.links[0].channel, 'whatsapp', 'kanal tercatat whatsapp')
  eq(db.state.links[0].external_id, PHONE, 'external_id = nomor pengirim')

  out = await handleChat(wa('-2000 makan tunai', { messageId: 'wamid.2' }), { db, now: AT })
  has(out.reply, 'Rp2.000', 'transaksi dari WhatsApp dicatat')
  eq(db.state.transactions.length, 1, 'satu transaksi tertulis')
  eq(db.state.transactions[0].occurred_on, '2026-11-11', 'tanggal memakai zona Jakarta')

  out = await handleChat(wa('-2000 makan tunai', { messageId: 'wamid.2' }), { db, now: AT })
  eq(out.duplicate, true, 'webhook WhatsApp yang diulang dikenali')
  eq(db.state.transactions.length, 1, 'tidak ada pencatatan ganda')

  out = await handleChat(wa('K7M2QP9X', { messageId: 'wamid.3' }), { db, now: AT })
  has(out.reply, 'sudah terhubung', 'token telanjang saat sudah tertaut tidak menautkan ulang')
  eq(db.state.links.filter((l) => l.channel === 'whatsapp').length, 1, 'tautan lama tidak berubah')
}

// ---- id pesan hanya unik per kanal ----
{
  const db = makeDb({
    links: [
      { id: 'l1', user_id: 'u1', channel: 'whatsapp', external_id: PHONE, verified_at: '2026-11-01T00:00:00Z' },
      { id: 'l2', user_id: 'u2', channel: 'telegram', external_id: '999', verified_at: '2026-11-01T00:00:00Z' },
    ],
  })
  await handleChat(wa('-1000 kopi tunai', { messageId: 'sama' }), { db, now: AT })
  const other = await handleChat({
    channel: 'telegram', chatId: '999', messageId: 'sama', fromId: '42',
    text: '-1000 kopi bca', at: AT,
  }, { db, now: AT })
  eq(other.duplicate, undefined, 'id pesan yang sama di kanal lain bukan duplikat')
  eq(db.state.transactions.length, 2, 'kedua kanal mencatat pesannya sendiri')
}

// ---- token milik kanal lain tidak boleh dipakai ----
{
  const db = makeDb({
    tokens: [{ token: 'ABCDEFGH', user_id: 'u1', channel: 'telegram', expires_at: '2026-11-11T04:00:00Z', used_at: null }],
  })
  const out = await handleChat(wa('ABCDEFGH'), { db, now: AT })
  has(out.reply, 'tidak valid', 'token Telegram ditolak di WhatsApp')
  eq(db.state.links.length, 0, 'tidak ada tautan lintas kanal')
}

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
