/* Bagian murni transport WhatsApp — tanpa jaringan, tanpa Deno.

   Dipakai `whatsapp-webhook` dan `tests/test-chat-whatsapp.mjs` supaya
   bentuk payload Meta dan verifikasi tanda tangan bisa diuji di Node.
   Semua aturan transaksi tetap di `handle.js`; berkas ini hanya membaca
   amplop webhook dan memeriksa keasliannya. */

/* Meta mengirim `X-Hub-Signature-256: sha256=<hex>` dihitung dari badan
   permintaan mentah dengan App Secret. Badan harus dibaca sebagai teks lalu
   di-HMAC apa adanya — jangan JSON.parse dulu lalu stringify ulang. */
export async function verifySignature(rawBody, header, secret) {
  if (!secret || !header) return false
  const value = String(header).trim()
  const hex = value.toLowerCase().startsWith('sha256=') ? value.slice(7).toLowerCase() : ''
  if (!/^[0-9a-f]{64}$/.test(hex)) return false

  const subtle = globalThis.crypto?.subtle
  if (!subtle) return false
  const enc = new TextEncoder()
  const key = await subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const sig = new Uint8Array(await subtle.sign('HMAC', key, enc.encode(String(rawBody))))

  let out = ''
  for (const b of sig) out += b.toString(16).padStart(2, '0')
  /* Perbandingan waktu-tetap: panjang sudah pasti 64 karakter. */
  let diff = 0
  for (let i = 0; i < out.length; i++) diff |= out.charCodeAt(i) ^ hex.charCodeAt(i)
  return diff === 0
}

/* → { messages: [{ id, from, timestamp, text }], unsupported }
   `unsupported` menghitung pesan non-teks (gambar, tombol, reaksi) dan
   status pengiriman tidak ikut dihitung sama sekali. */
export function extractMessages(payload) {
  const messages = []
  let unsupported = 0

  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value ?? {}
      for (const m of value.messages ?? []) {
        if (m?.type !== 'text' || typeof m.text?.body !== 'string') { unsupported++; continue }
        const text = m.text.body.trim()
        const id = m.id != null ? String(m.id) : ''
        const from = m.from != null ? String(m.from) : ''
        if (!id || !from || !text) { unsupported++; continue }
        messages.push({
          id,
          from,
          timestamp: Number(m.timestamp) > 0 ? Number(m.timestamp) : null,
          text,
        })
      }
    }
  }

  return { messages, unsupported }
}

/* Nomor WhatsApp datang tanpa "+"; simpan apa adanya sebagai chat id. */
export const normalizePhone = (from) => String(from ?? '').replace(/[^0-9]/g, '')
