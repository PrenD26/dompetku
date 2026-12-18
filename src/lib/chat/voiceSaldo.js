/* Pertanyaan suara: saldo wallet, peringkat saldo, dan pilihan rekening. */

import { cashTotal } from '../finance/paylater.js'
import { fullMatches, nearCandidates } from './voicePick.js'
import { clarify, rp, say, words } from './voiceDasar.js'

/* Kata yang tidak menunjukkan nama wallet; sisanya dianggap nama yang tidak dikenal. */
const STOP = new Set([
  'berapa', 'saldo', 'sisa', 'dari', 'di', 'ke', 'punya', 'aku', 'saya', 'ku',
  'sekarang', 'total', 'semua', 'seluruh', 'keseluruhan', 'wallet', 'dompet',
  /* kata tanya dan peringkat, bukan nama wallet */
  'apa', 'yang', 'mana', 'dimana', 'dengan', 'paling', 'banyak', 'terbanyak',
  'besar', 'terbesar', 'kecil', 'terkecil', 'sedikit', 'tertinggi', 'terendah',
])
export const WALLET_KIND = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet' }
function accountOption(a) {
  return { id: a.id, kind: 'account', label: a.name, answer: balanceFor(a) }
}
function balanceFor(wallet) {
  const value = Number(wallet.balance) || 0
  return {
    title: `Saldo ${wallet.name}`,
    value: rp(value),
    detail: WALLET_KIND[wallet.kind] ?? '',
    speak: `Saldo ${wallet.name} ${say(value)}`,
    follow: { type: 'balance' },
  }
}
const RANK_TOP = /(paling banyak|terbanyak|paling besar|terbesar|paling tinggi|tertinggi|paling gede)/
const RANK_LOW = /(paling sedikit|tersedikit|paling kecil|terkecil|paling rendah|terendah)/
/* "wallet mana yang saldonya paling banyak" bukan nama wallet: urutkan saldo. */
export function balanceRank(n, accounts) {
  const top = RANK_TOP.test(n) ? 1 : RANK_LOW.test(n) ? -1 : 0
  if (!top || !accounts.length) return null
  const rows = [...accounts].sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0))
  if (top < 0) rows.reverse()
  const first = rows[0]
  const kind = WALLET_KIND[first.kind] ?? ''
  const next = rows.slice(1, 3)
  return {
    title: top > 0 ? 'Saldo terbesar' : 'Saldo terkecil',
    value: rp(first.balance),
    detail: `${first.name}${kind && kind !== first.name ? ` · ${kind}` : ''} · dari ${rows.length} wallet${next.length ? ` · disusul ${next.map((a) => `${a.name} ${rp(a.balance)}`).join(', ')}` : ''}`,
    speak: `Saldo ${top > 0 ? 'terbesar' : 'terkecil'} di ${first.name}, ${say(first.balance)}`,
    follow: { type: 'balance' },
  }
}
export function balanceAnswer(text, n, { accounts }) {
  const total = /(semua|total|seluruh|keseluruhan)/.test(n)
  const named = total ? [] : fullMatches(text, accounts)
  const rank = total ? null : balanceRank(n, named.length ? named : accounts)
  if (rank) return rank
  const rest = words(text).filter((w) => !STOP.has(w))
  if (named.length === 1) {
    /* "BCA" juga awalan dari "BCA Digital": tawarkan keduanya daripada menebak. */
    const key = words(named[0].name)
    const siblings = accounts.filter((a) => {
      const aw = words(a.name)
      return a.id !== named[0].id && aw.length > key.length && key.every((w, i) => aw[i] === w)
    })
    if (siblings.length) {
      return clarify('Saldo wallet', rest.join(' '), [named[0], ...siblings].slice(0, 3).map(accountOption))
    }
    return balanceFor(named[0])
  }
  if (named.length > 1) return clarify('Saldo wallet', rest.join(' '), named.slice(0, 3).map(accountOption))

  if (!total) {
    if (rest.length) {
      const cands = nearCandidates(rest.join(' '), accounts)
      if (cands.length) return clarify('Saldo wallet', rest.join(' '), cands.map(accountOption))
      const names = accounts.slice(0, 4).map((a) => a.name)
      return {
        title: 'Saldo wallet',
        value: 'Tidak ketemu',
        detail: `Tidak ada wallet "${rest.join(' ')}".${names.length ? ` Coba ${names.join(', ')}.` : ''}`,
        speak: `Wallet ${rest.join(' ')} tidak ada`,
        follow: { type: 'balance' },
      }
    }
  }

  const value = cashTotal(accounts)
  return {
    title: 'Total saldo',
    value: rp(value),
    detail: `${accounts.length} dompet`,
    speak: `Total saldo ${say(value)}`,
    follow: { type: 'balance' },
  }
}
