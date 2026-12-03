/* Akses database untuk Edge Function chat.

   Hanya berjalan di Deno (Supabase Edge Functions) dengan SERVICE ROLE.
   Kunci itu tidak pernah dikirim ke klien; RLS di klien tetap berlaku untuk
   halaman tautan. Semua fungsi di sini melempar galat apa adanya supaya
   `handleChat` bisa mencatatnya di audit dan membalas sekali.

   Bentuk objek ini adalah kontrak yang dipalsukan `tests/test-chat-handle.mjs`
   di Node, jadi jaga nama dan bentuk kembaliannya tetap sama. */

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { learnRules } from './rules.js'

const iso = (d) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString())

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function createDb(env) {
  const url = env.get('SUPABASE_URL')
  const key = env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib tersedia di Edge Function')
  }
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const fail = (error) => { throw new Error(error.message) }

  async function loadAccounts(userId) {
    const { data, error } = await sb.from('accounts')
      .select('id,name,kind,archived_at')
      .eq('user_id', userId)
      .is('archived_at', null)
    if (error) fail(error)
    return data ?? []
  }

  /* Cadangan bila view `account_balances` tidak bisa dibaca. Tidak memuat
     transaksi investasi — view tetap sumber utama; ini hanya jaring agar
     balasan tidak kosong saat view bermasalah. */
  async function computeBalances(userId) {
    const [acc, tx] = await Promise.all([
      sb.from('accounts').select('id,opening_balance').eq('user_id', userId),
      sb.from('transactions').select('kind,account_id,to_account_id,amount').eq('user_id', userId),
    ])
    if (acc.error) fail(acc.error)
    if (tx.error) fail(tx.error)
    const out = {}
    for (const a of acc.data ?? []) out[a.id] = Number(a.opening_balance) || 0
    for (const t of tx.data ?? []) {
      const amount = Number(t.amount) || 0
      if (t.kind === 'pemasukan') out[t.account_id] = (out[t.account_id] ?? 0) + amount
      else if (t.kind === 'pengeluaran') out[t.account_id] = (out[t.account_id] ?? 0) - amount
      else if (t.kind === 'transfer') {
        if (t.account_id) out[t.account_id] = (out[t.account_id] ?? 0) - amount
        if (t.to_account_id) out[t.to_account_id] = (out[t.to_account_id] ?? 0) + amount
      }
    }
    return out
  }

  return {
    async findLink(channel, chatId) {
      /* Kanal `web` tidak memakai chat_links: perangkat notifikasi sendiri
         adalah tautannya, dan id perangkat dipakai sebagai `chat_id`. */
      if (channel === 'web') {
        const id = String(chatId)
        if (!UUID_RE.test(id)) return null
        const { data, error } = await sb.from('notification_devices')
          .select('id,user_id')
          .eq('id', id)
          .is('revoked_at', null)
          .maybeSingle()
        if (error) fail(error)
        return data
      }
      const { data, error } = await sb.from('chat_links')
        .select('id,user_id')
        .eq('channel', channel)
        .eq('external_id', String(chatId))
        .maybeSingle()
      if (error) fail(error)
      return data
    },

    /* Dipakai `catat-cepat`: perangkat membuktikan dirinya dengan token, dan
       server hanya menyimpan hash-nya. */
    async findDeviceByTokenHash(hash) {
      const { data, error } = await sb.from('notification_devices')
        .select('id,user_id')
        .eq('token_hash', String(hash))
        .is('revoked_at', null)
        .maybeSingle()
      if (error) fail(error)
      return data
    },

    async touchDevice(id, now) {
      if (!id) return
      const { error } = await sb.from('notification_devices')
        .update({ last_used_at: iso(now) })
        .eq('id', id)
      if (error) fail(error)
    },

    /* Audit + idempotensi. `ignoreDuplicates` membuat pengiriman ulang webhook
       tidak menghasilkan baris baru; hasil kosong = duplikat. */
    async createMessage({ channel, messageId, chatId, fromId, userId, text }) {
      const { data, error } = await sb.from('chat_messages')
        .upsert({
          channel,
          message_id: String(messageId),
          chat_id: String(chatId),
          from_id: fromId,
          user_id: userId ?? null,
          raw_text: text,
          status: 'received',
        }, { onConflict: 'channel,chat_id,message_id', ignoreDuplicates: true })
        .select('id')
        .maybeSingle()
      if (error) fail(error)
      return data ? { id: data.id, duplicate: false } : { id: null, duplicate: true }
    },

    async finishMessage(id, patch) {
      if (!id) return
      const { error } = await sb.from('chat_messages').update(patch).eq('id', id)
      if (error) fail(error)
    },

    async countRecent(userId, since) {
      const { count, error } = await sb.from('chat_messages')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', iso(since))
      if (error) fail(error)
      return count ?? 0
    },

    async countRecentChat(channel, chatId, since) {
      const { count, error } = await sb.from('chat_messages')
        .select('id', { count: 'exact', head: true })
        .eq('channel', channel)
        .eq('chat_id', String(chatId))
        .gte('created_at', iso(since))
      if (error) fail(error)
      return count ?? 0
    },

    /* Token sekali pakai: update bersyarat (belum dipakai, belum kedaluwarsa).
       Kalau tidak ada baris kembali, token tidak berlaku. */
    async consumeToken(token, channel, now) {
      const { data, error } = await sb.from('chat_link_tokens')
        .update({ used_at: iso(now) })
        .eq('token', token)
        .eq('channel', channel)
        .is('used_at', null)
        .gt('expires_at', iso(now))
        .select('user_id')
        .maybeSingle()
      if (error) fail(error)
      return data
    },

    async saveLink({ userId, channel, externalId, now }) {
      /* Satu akun satu tautan per kanal: tautan lama user dicabut supaya chat
         lama berhenti bisa menulis. Chat ini sendiri ditimpa (upsert). */
      const { error: delErr } = await sb.from('chat_links')
        .delete().eq('user_id', userId).eq('channel', channel)
      if (delErr) fail(delErr)
      const { error } = await sb.from('chat_links').upsert({
        user_id: userId,
        channel,
        external_id: String(externalId),
        verified_at: iso(now),
      }, { onConflict: 'channel,external_id' })
      if (error) fail(error)
    },

    async loadContext(userId) {
      const [accounts, categories, last, recent] = await Promise.all([
        loadAccounts(userId),
        sb.from('categories').select('id,kind,name').or(`user_id.eq.${userId},user_id.is.null`),
        sb.from('transactions').select('account_id')
          .eq('user_id', userId)
          .not('account_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        /* Riwayat untuk aturan kategori otomatis. 300 baris terakhir cukup
           untuk mengenali merchant berulang tanpa memuat seluruh buku. */
        sb.from('transactions').select('kind,note,category_id')
          .eq('user_id', userId)
          .not('category_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(300),
      ])
      if (categories.error) fail(categories.error)
      if (last.error) fail(last.error)
      if (recent.error) fail(recent.error)
      return {
        accounts,
        categories: categories.data ?? [],
        lastAccountId: last.data?.account_id ?? null,
        rules: learnRules(recent.data ?? []),
      }
    },

    async addTransaction(row) {
      const { data, error } = await sb.from('transactions').insert(row).select('id').single()
      if (error) fail(error)
      return data.id
    },

    async deleteTransaction(id) {
      if (!id) return
      const { error } = await sb.from('transactions').delete().eq('id', id)
      if (error) fail(error)
    },

    async balances(userId, ids) {
      const unique = [...new Set(ids.filter(Boolean))]
      if (!unique.length) return {}
      const { data, error } = await sb.from('account_balances').select('id,balance').in('id', unique)
      if (!error && data && data.length === unique.length) {
        return Object.fromEntries(data.map((r) => [r.id, Number(r.balance) || 0]))
      }
      const all = await computeBalances(userId)
      return Object.fromEntries(unique.map((id) => [id, all[id] ?? 0]))
    },

    async lastBotTransaction(userId, since) {
      const { data, error } = await sb.from('chat_messages')
        .select('id,parsed,tx_id,created_at')
        .eq('user_id', userId)
        .eq('status', 'ok')
        .not('tx_id', 'is', null)
        .gte('created_at', iso(since))
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) fail(error)
      return data
    },

    async markCancelled(id) {
      if (!id) return
      const { error } = await sb.from('chat_messages').update({ status: 'cancelled' }).eq('id', id)
      if (error) fail(error)
    },
  }
}
