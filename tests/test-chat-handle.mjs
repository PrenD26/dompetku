/* Uji alur chat (tautan, idempotensi, rate limit, batal) dengan database
   tiruan: `node tests/test-chat-handle.mjs`.

   Tidak butuh Deno, Supabase, atau bot sungguhan. Yang dijaga adalah janji
   yang mahal kalau salah: webhook ganda tidak mencatat dua kali, pesan asing
   tidak bisa menulis ke akun orang, dan `batal` benar-benar menghapus. */

import { handleChat, jakartaDate } from '../supabase/functions/_shared/chat/handle.js'
import { makeDb } from './_chat-fake-db.mjs'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}
const eq = (a, b, label) => check(JSON.stringify(a) === JSON.stringify(b), label, a)
const has = (text, part, label) => check(String(text ?? '').includes(part), label, text)

const LINK = { id: 'l0', user_id: 'u1', channel: 'telegram', external_id: '999', verified_at: '2026-11-01T00:00:00Z' }
const AT = new Date('2026-11-11T03:00:00Z')
const msg = (text, over = {}) =>
  ({ channel: 'telegram', chatId: '999', messageId: '1', fromId: '42', text, at: AT, ...over })

// ---- belum tertaut ----
{
  const db = makeDb()
  let out = await handleChat(msg('halo'), { db, now: AT })
  has(out.reply, 'belum terhubung', 'chat asing diberi cara menautkan')
  eq(db.state.messages.at(-1).status, 'unlinked', 'audit menandai unlinked')

  out = await handleChat(msg('halo lagi', { messageId: '2' }), { db, now: AT })
  eq(out.reply, null, 'pesan asing kedua didiamkan (anti relay)')

  out = await handleChat(msg('-2000 makan'), { db, now: AT })
  eq(out.reply, null, 'chat asing tidak bisa mencatat transaksi')
  eq(db.state.transactions.length, 0, 'tidak ada transaksi dari chat asing')
}

// ---- tautan ----
{
  const db = makeDb({
    tokens: [
      { token: 'ABCDEFGH', user_id: 'u1', channel: 'telegram', expires_at: '2026-11-11T04:00:00Z', used_at: null },
      { token: '23456789', user_id: 'u2', channel: 'telegram', expires_at: '2026-11-11T02:00:00Z', used_at: null },
    ],
  })
  let out = await handleChat(msg('/start ABCDEFGH'), { db, now: AT })
  has(out.reply, 'Terhubung ke Avara', 'token sah menautkan akun')
  eq(db.state.links.length, 1, 'satu tautan tersimpan')
  eq(db.state.links[0].external_id, '999', 'external_id = chat id')
  eq(db.state.tokens[0].used_at != null, true, 'token ditandai terpakai')
  eq(db.state.messages.at(-1).status, 'linked', 'audit menandai linked')
  eq(db.state.messages.at(-1).user_id, 'u1', 'audit menyimpan pemilik')

  out = await handleChat(msg('/start ABCDEFGH', { messageId: '2' }), { db, now: AT })
  has(out.reply, 'tidak valid', 'token sekali pakai tidak bisa dipakai ulang')

  out = await handleChat(msg('/start 23456789', { messageId: '3', chatId: '888' }), { db, now: AT })
  has(out.reply, 'kedaluwarsa', 'token kedaluwarsa ditolak')
  eq(db.state.links.some((l) => l.external_id === '888'), false, 'tidak ada tautan dari token kedaluwarsa')
}

// ---- transaksi + idempotensi ----
{
  const db = makeDb({ links: [LINK] })
  const out = await handleChat(msg('-2000 makan tunai'), { db, now: AT })
  has(out.reply, 'Rp2.000', 'balasan menggemakan nominal')
  has(out.reply, 'Tunai', 'balasan menyebut wallet')
  has(out.reply, 'Sisa Tunai Rp148.000', 'balasan menyebut sisa saldo')
  eq(db.state.transactions.length, 1, 'satu transaksi tertulis')
  eq(db.state.transactions[0].user_id, 'u1', 'transaksi milik pemilik tautan')
  eq(db.state.transactions[0].kind, 'pengeluaran', 'jenis benar')
  eq(db.state.transactions[0].occurred_on, '2026-11-11', 'tanggal dari timestamp pesan (WIB)')
  const audit = db.state.messages.at(-1)
  eq(audit.status, 'ok', 'audit ok')
  check(audit.tx_id != null, 'audit menyimpan id transaksi', audit.tx_id)

  const again = await handleChat(msg('-2000 makan tunai'), { db, now: AT })
  eq(again.duplicate, true, 'pesan yang sama dikenali ganda')
  eq(again.reply, null, 'pesan ganda tidak dibalas')
  eq(db.state.transactions.length, 1, 'pesan ganda tidak mencatat dua kali')
}

// ---- tanggal WIB melewati tengah malam UTC ----
eq(jakartaDate(new Date('2026-11-10T17:30:00Z')), '2026-11-11', 'pesan 00.30 WIB masuk tanggal 11')

// ---- rate limit ----
{
  const seeded = Array.from({ length: 30 }, (_, i) => ({
    id: 'seed' + i, channel: 'telegram', message_id: 'old' + i, chat_id: '999',
    user_id: 'u1', status: 'ok', created_at: '2026-11-11T02:59:00Z',
  }))
  const db = makeDb({ links: [LINK], messages: seeded })
  let out = await handleChat(msg('saldo'), { db, now: AT })
  has(out.reply, 'terlalu sering', 'pesan ke-31 kena batas')
  out = await handleChat(msg('saldo', { messageId: '2' }), { db, now: AT })
  eq(out.reply, null, 'pesan ke-32 didiamkan')
}

// ---- perintah ----
{
  const db = makeDb({ links: [LINK] })
  let out = await handleChat(msg('saldo'), { db, now: AT })
  has(out.reply, 'BCA Rp900.000', 'saldo menampilkan wallet')
  has(out.reply, 'Total Rp1.048.000', 'saldo menjumlahkan semua wallet')

  out = await handleChat(msg('bantuan', { messageId: '2' }), { db, now: AT })
  has(out.reply, 'pindah 50rb tunai>dana', 'bantuan memuat contoh')

  out = await handleChat(msg('6000 makan', { messageId: '3' }), { db, now: AT })
  has(out.reply, 'diawali + atau -', 'tanpa tanda ditolak dengan contoh')
  eq(db.state.messages.at(-1).status, 'invalid', 'audit menandai invalid')
}

// ---- batal ----
{
  const db = makeDb({ links: [LINK] })
  await handleChat(msg('-2000 makan tunai'), { db, now: AT })
  eq(db.state.transactions.length, 1, 'transaksi ada sebelum batal')

  let out = await handleChat(msg('batal', { messageId: '2' }), { db, now: AT })
  has(out.reply, 'Dibatalkan', 'batal menghapus catatan terakhir')
  has(out.reply, 'Rp2.000', 'batal menyebut nominal')
  eq(db.state.transactions.length, 0, 'transaksi benar-benar dihapus')
  eq(db.state.messages.filter((m) => m.status === 'cancelled').length, 1, 'audit ditandai cancelled')

  out = await handleChat(msg('batal', { messageId: '3' }), { db, now: AT })
  has(out.reply, '10 menit terakhir', 'batal kedua tidak menghapus apa pun')

  await handleChat(msg('-3000 kopi tunai', { messageId: '4' }), { db, now: AT })
  const later = new Date(AT.getTime() + 11 * 60 * 1000)
  db.setNow(later)
  out = await handleChat(msg('batal', { messageId: '5' }), { db, now: later })
  has(out.reply, '10 menit terakhir', 'batal lewat 10 menit ditolak')
  eq(db.state.transactions.length, 1, 'transaksi lama tidak dihapus')
}

// ---- pemilik lain tidak bisa memakai tautan orang ----
{
  const db = makeDb({ links: [LINK] })
  const out = await handleChat(msg('-2000 makan tunai', { chatId: '777', messageId: '9' }), { db, now: AT })
  has(out.reply, 'belum terhubung', 'chat lain hanya diberi cara menautkan')
  eq(db.state.transactions.length, 0, 'chat lain tidak menulis transaksi')
}

// ---- kanal web (notifikasi): id perangkat jadi chat id ----
{
  const device = '11111111-1111-4111-8111-111111111111'
  const web = (text, over = {}) =>
    ({ channel: 'web', chatId: device, messageId: 'w1', fromId: device, text, at: AT, ...over })
  const db = makeDb({
    links: [
      LINK,
      { id: 'l-web', user_id: 'u1', channel: 'web', external_id: device, verified_at: AT.toISOString() },
    ],
  })

  let out = await handleChat(web('-5000 tunai makanan'), { db, now: AT })
  has(out.reply, 'Rp5.000', 'kanal web mencatat transaksi')
  has(out.reply, 'Tunai', 'wallet di awal pesan dipakai dari notifikasi')
  eq(db.state.transactions.length, 1, 'satu transaksi dari notifikasi')
  eq(db.state.transactions[0].occurred_on, '2026-11-11', 'tanggal memakai zona Jakarta')

  out = await handleChat(web('-5000 tunai makanan'), { db, now: AT })
  eq(out.duplicate, true, 'balasan notifikasi yang diulang dikenali')

  out = await handleChat(msg('-5000 tunai makanan', { messageId: 'w1' }), { db, now: AT })
  eq(out.duplicate, undefined, 'id pesan yang sama di kanal Telegram bukan duplikat')
  eq(db.state.transactions.length, 2, 'kanal berbeda mencatat pesannya sendiri')
}

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
