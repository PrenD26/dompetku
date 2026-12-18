/* Isi "Kebiasaan suara" dalam bentuk yang bisa dibaca pengguna.

   Avara menyimpan tiga hal di perangkat: kalimat yang pernah kamu simpan (voiceLearn),
   peran kata (voiceWords: kata → jenis dan kategori), dan koreksi nama (voiceAlias).
   Modul ini hanya mengubah ketiganya jadi baris tampilan, dengan nama wallet dan kategori
   dari data sekarang. Yang wallet/kategorinya sudah dihapus ditandai `stale` (tidak
   berlaku lagi; Avara melewatinya). Murni, diuji lewat `node tests/test-voice-memory.mjs`. */

import { learnedKind } from './voiceWords.js'

export const KIND_LABEL = { pengeluaran: 'Pengeluaran', pemasukan: 'Pemasukan', transfer: 'Transfer' }

const find = (list, id) => (list ?? []).find((x) => x.id === id && !x.archived_at && !x.sistem) ?? null

/** Kalimat yang diingat → baris, terbaru di atas. */
export function lessonRows(store, ctx = {}) {
  return Object.entries(store?.items ?? {})
    .map(([key, l]) => {
      const wallet = find(ctx.accounts, l.accountId)
      const to = l.kind === 'transfer' ? find(ctx.accounts, l.toId) : null
      const cat = l.kind === 'transfer' ? null : find(ctx.categories, l.categoryId)
      const stale = !wallet || (l.kind === 'transfer' && !to)
      const where = l.kind === 'transfer'
        ? `${wallet?.name ?? 'wallet dihapus'} → ${to?.name ?? 'wallet dihapus'}`
        : (wallet?.name ?? 'wallet dihapus')
      return {
        key,
        title: l.note || key,
        words: key,
        meta: [KIND_LABEL[l.kind] ?? l.kind, where, cat?.name].filter(Boolean).join(' · '),
        n: l.n ?? 1,
        at: l.at ?? 0,
        stale,
      }
    })
    .sort((a, b) => b.at - a.at)
}

/** Peran kata → baris, yang paling sering dilihat di atas. */
export function wordRows(store, ctx = {}) {
  const cats = (ctx.categories ?? []).filter((c) => !c.archived_at && !c.sistem)
  return Object.entries(store?.kind ?? {})
    .map(([word, e]) => {
      const total = (e?.pengeluaran ?? 0) + (e?.pemasukan ?? 0)
      const kind = learnedKind(e) ?? ''
      const ranked = Object.entries(store?.cat?.[word] ?? {})
        .filter(([id]) => cats.some((c) => c.id === id))
        .sort((a, b) => b[1] - a[1])
      const top = ranked.length && (ranked.length === 1 || ranked[0][1] > ranked[1][1])
        ? cats.find((c) => c.id === ranked[0][0])
        : null
      const parts = [kind ? KIND_LABEL[kind] : '', top?.name ?? ''].filter(Boolean)
      return { word, total, meta: parts.length ? parts.join(' · ') : 'Belum cukup untuk dipakai' }
    })
    .sort((a, b) => b.total - a.total || a.word.localeCompare(b.word))
}

/** Koreksi nama → baris. */
export function aliasRows(map, ctx = {}) {
  return Object.entries(map ?? {}).map(([heard, ref]) => {
    if (ref?.kind === 'term') return { heard, name: String(ref.id ?? ''), type: 'Kata', stale: !ref.id }
    const item = find(ref?.kind === 'account' ? ctx.accounts : ctx.categories, ref?.id)
    return {
      heard,
      name: item?.name ?? '',
      type: ref?.kind === 'account' ? 'Wallet' : 'Kategori',
      stale: !item,
    }
  })
}
