/* Database tiruan untuk uji alur chat (lihat `test-chat-handle.mjs` dan
   `test-chat-whatsapp.mjs`).

   Meniru bentuk yang dijanjikan `supabase/functions/_shared/chat/db.js`
   (nama metode dan hasil), bukan Supabase sungguhan. Kalau kontrak `db`
   berubah, ubah di sini juga — dua tempat itu harus tetap sepakat. */

import { learnRules } from '../supabase/functions/_shared/chat/rules.js'

export const TUNAI = { id: 'a-tunai', name: 'Tunai', kind: 'tunai' }
export const BCA = { id: 'a-bca', name: 'BCA', kind: 'bank' }

export function makeDb(seed = {}) {
  let seq = 0
  const state = {
    links: seed.links ?? [],
    tokens: seed.tokens ?? [],
    messages: seed.messages ?? [],
    transactions: seed.transactions ?? [],
    accounts: seed.accounts ?? [TUNAI, BCA],
    categories: seed.categories ?? [],
    now: new Date('2026-11-11T03:00:00Z'),
  }
  const db = {
    state,
    setNow(d) { state.now = new Date(d) },
    async findLink(channel, chatId) {
      return state.links.find((l) => l.channel === channel && l.external_id === String(chatId)) ?? null
    },
    async createMessage(m) {
      if (state.messages.some((x) => x.channel === m.channel && x.chat_id === m.chatId && x.message_id === m.messageId)) {
        return { id: null, duplicate: true }
      }
      const row = {
        id: 'm' + (++seq), channel: m.channel, message_id: m.messageId, chat_id: m.chatId,
        from_id: m.fromId, user_id: m.userId, raw_text: m.text, parsed: null, tx_id: null,
        reply: null, status: 'received', created_at: state.now.toISOString(),
      }
      state.messages.push(row)
      return { id: row.id, duplicate: false }
    },
    async finishMessage(id, patch) { Object.assign(state.messages.find((x) => x.id === id), patch) },
    async countRecent(userId, since) {
      return state.messages.filter((m) => m.user_id === userId && new Date(m.created_at) >= since).length
    },
    async countRecentChat(channel, chatId, since) {
      return state.messages.filter((m) => m.channel === channel && m.chat_id === chatId
        && new Date(m.created_at) >= since).length
    },
    async consumeToken(token, channel, now) {
      const t = state.tokens.find((x) => x.token === token && x.channel === channel
        && !x.used_at && new Date(x.expires_at) > now)
      if (!t) return null
      t.used_at = now.toISOString()
      return { user_id: t.user_id }
    },
    async saveLink({ userId, channel, externalId, now }) {
      state.links = state.links.filter((l) => !(l.user_id === userId && l.channel === channel))
      state.links = state.links.filter((l) => !(l.channel === channel && l.external_id === String(externalId)))
      state.links.push({ id: 'l' + (++seq), user_id: userId, channel, external_id: String(externalId), verified_at: now.toISOString() })
    },
    async loadContext() {
      return {
        accounts: state.accounts,
        categories: state.categories,
        lastAccountId: null,
        rules: seed.rules ?? learnRules(state.transactions),
      }
    },
    async addTransaction(row) {
      const id = 't' + (++seq)
      state.transactions.push({ id, ...row })
      return id
    },
    async deleteTransaction(id) { state.transactions = state.transactions.filter((t) => t.id !== id) },
    async balances() { return { [TUNAI.id]: 148000, [BCA.id]: 900000 } },
    async lastBotTransaction(userId, since) {
      return [...state.messages].reverse().find((m) => m.user_id === userId && m.status === 'ok'
        && m.tx_id && new Date(m.created_at) >= since) ?? null
    },
    async markCancelled(id) {
      const m = state.messages.find((x) => x.id === id)
      if (m) m.status = 'cancelled'
    },
  }
  return db
}
