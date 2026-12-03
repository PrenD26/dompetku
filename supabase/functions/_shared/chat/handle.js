/* Otak bersama semua kanal chat.

   Transport (Telegram/WhatsApp) hanya bertugas memverifikasi permintaan,
   mengambil `chatId`/`messageId`/`text`, lalu mengirim balasan yang
   dikembalikan fungsi ini. Semua aturan main ada di sini supaya kedua kanal
   berperilaku sama.

   `db` di-inject (lihat `db.js` untuk versi Supabase). Itu membuat alur ini
   bisa diuji di Node dengan database tiruan tanpa Deno dan tanpa kredensial. */

import { parseChat, helpText } from './parse.js'
import {
  alreadyLinkedReply, cancelEmptyReply, cancelReply, errorReply, genericErrorReply, invalidTokenReply,
  linkSuccessReply, notLinkedReply, rateLimitReply, saldoReply, transactionReply,
} from './reply.js'

export const RATE_LIMIT = 30
export const RATE_WINDOW_MS = 60 * 60 * 1000
export const CANCEL_WINDOW_MS = 10 * 60 * 1000
export const UNLINKED_REPLY_WINDOW_MS = 10 * 60 * 1000

/* Tanggal transaksi mengikuti zona pengguna, bukan jam server. Pesan pukul
   23.59 WIB tidak boleh jatuh ke tanggal besok karena server memakai UTC. */
export function jakartaDate(at) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(at)
}

/* `msg`: { channel, chatId, messageId, fromId, text, at }
   Selalu mengembalikan `{ reply }` — `reply` null berarti jangan dibalas
   (pesan ganda, kena rate limit, atau pengirim tak dikenal yang sudah
   dibalas belum lama ini). */
export async function handleChat(msg, { db, now = new Date() } = {}) {
  const channel = msg.channel
  const chatId = String(msg.chatId)
  const link = await db.findLink(channel, chatId)

  const audit = await db.createMessage({
    channel,
    messageId: String(msg.messageId),
    chatId,
    fromId: msg.fromId ? String(msg.fromId) : null,
    userId: link?.user_id ?? null,
    text: msg.text,
  })
  /* Idempotensi: webhook yang dikirim ulang berhenti di sini. */
  if (audit.duplicate) return { duplicate: true, reply: null }

  try {
    const out = await route(msg, { db, now, link })
    await db.finishMessage(audit.id, {
      user_id: out.userId ?? link?.user_id ?? null,
      parsed: out.parsed ?? null,
      tx_id: out.txId ?? null,
      reply: out.reply,
      status: out.status ?? 'ok',
    })
    return { reply: out.reply }
  } catch (e) {
    /* Galat tak terduga: catat di audit, balas sekali dengan jujur. Pesan
       mentah sudah tersimpan, jadi bisa diputar ulang setelah diperbaiki. */
    console.error('chat handle', e)
    const fallback = link ? genericErrorReply() : null
    try { await db.finishMessage(audit.id, { reply: fallback, status: 'error' }) } catch { /* audit sudah gagal */ }
    return { reply: fallback }
  }
}

async function route(msg, { db, now, link }) {
  const channel = msg.channel
  const chatId = String(msg.chatId)
  const at = msg.at instanceof Date && !Number.isNaN(msg.at.getTime()) ? msg.at : now

  /* Perintah tautan harus jalan justru saat chat belum terhubung. Token
     telanjang (dari tautan wa.me berisi teks) hanya dipakai saat belum ada
     tautan; kalau sudah tertaut, pesan itu tidak boleh menautkan ulang
     diam-diam. */
  const head = parseChat(msg.text, {})
  if (head.type === 'link' && (!link || !head.bare)) {
    const token = await db.consumeToken(head.token, channel, now)
    if (!token) return { reply: invalidTokenReply(), status: 'invalid_token' }
    await db.saveLink({ userId: token.user_id, channel, externalId: chatId, now })
    return { reply: linkSuccessReply(), userId: token.user_id, status: 'linked' }
  }

  if (!link) {
    /* Pengirim tak dikenal dibalas satu kali per 10 menit, supaya bot tidak
       bisa dipakai sebagai relay spam. */
    const seen = await db.countRecentChat(channel, chatId, new Date(now.getTime() - UNLINKED_REPLY_WINDOW_MS))
    return { reply: seen <= 1 ? notLinkedReply() : null, status: 'unlinked' }
  }

  const userId = link.user_id
  const recent = await db.countRecent(userId, new Date(now.getTime() - RATE_WINDOW_MS))
  if (recent > RATE_LIMIT) {
    return {
      reply: recent === RATE_LIMIT + 1 ? rateLimitReply() : null,
      status: 'rate_limited',
    }
  }

  if (head.type === 'command' && head.command === 'bantuan') {
    return { reply: helpText, parsed: head }
  }

  const ctx = await db.loadContext(userId)
  const parsed = parseChat(msg.text, ctx)

  if (parsed.type === 'command') {
    if (parsed.command === 'saldo') return { reply: await saldo(userId, db), parsed }
    if (parsed.command === 'batal') return { reply: await cancel(userId, db, now), parsed }
    return { reply: helpText, parsed }
  }

  if (parsed.type === 'link') {
    return { reply: alreadyLinkedReply(), parsed, status: 'linked' }
  }

  if (parsed.type === 'error') return { reply: errorReply(parsed), parsed, status: 'invalid' }

  const txId = await db.addTransaction({
    user_id: userId,
    kind: parsed.kind,
    account_id: parsed.accountId,
    to_account_id: parsed.toAccountId,
    category_id: parsed.categoryId,
    amount: parsed.amount,
    note: parsed.note,
    occurred_on: jakartaDate(at),
  })

  const ids = parsed.toAccountId ? [parsed.accountId, parsed.toAccountId] : [parsed.accountId]
  const balances = await db.balances(userId, ids)
  const nameOf = (id) => ctx.accounts.find((a) => a.id === id)?.name ?? 'Wallet'

  return {
    reply: transactionReply(parsed, {
      accountName: nameOf(parsed.accountId),
      toName: parsed.toAccountId ? nameOf(parsed.toAccountId) : undefined,
      balance: balances[parsed.accountId],
      toBalance: parsed.toAccountId ? balances[parsed.toAccountId] : undefined,
    }),
    parsed,
    txId,
  }
}

async function saldo(userId, db) {
  const ctx = await db.loadContext(userId)
  const accounts = ctx.accounts.filter((a) => !a.archived_at)
  if (!accounts.length) return 'Belum ada wallet di akun ini.'
  const balances = await db.balances(userId, accounts.map((a) => a.id))
  const rows = accounts.map((a) => ({ name: a.name, balance: balances[a.id] ?? 0 }))
  return saldoReply(rows, rows.reduce((s, r) => s + r.balance, 0))
}

async function cancel(userId, db, now) {
  const last = await db.lastBotTransaction(userId, new Date(now.getTime() - CANCEL_WINDOW_MS))
  if (!last) return cancelEmptyReply()
  await db.deleteTransaction(last.tx_id)
  await db.markCancelled(last.id)
  const tx = last.parsed ?? {}
  const ctx = await db.loadContext(userId)
  const name = ctx.accounts.find((a) => a.id === tx.accountId)?.name ?? ''
  return cancelReply(tx, name)
}
