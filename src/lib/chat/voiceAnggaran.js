/* Pertanyaan suara: sisa anggaran per kategori. */

import { fullMatches, nearCandidates, sameWord } from './voicePick.js'
import { clarify, rp, say, spendIn, words } from './voiceDasar.js'

function budgetFor(cat, { txs, budgets, cycle }) {
  const budget = budgets.find((b) => b.category_id === cat.id)
  if (!budget) {
    return {
      title: `Anggaran ${cat.name}`,
      value: 'Belum diatur',
      detail: 'Atur di menu Anggaran.',
      speak: `Belum ada anggaran untuk ${cat.name}`,
      follow: { type: 'budget' },
    }
  }
  const limit = Number(budget.amount) || 0
  const used = spendIn(txs, cycle, cat.id).total
  const left = limit - used
  if (left < 0) {
    return {
      title: `Anggaran ${cat.name}`,
      value: `Lewat ${rp(-left)}`,
      detail: `${rp(used)} dari ${rp(limit)} · ${cycle.label}`,
      speak: `Anggaran ${cat.name} lewat ${say(-left)}`,
      follow: { type: 'budget' },
    }
  }
  return {
    title: `Sisa anggaran ${cat.name}`,
    value: rp(left),
    detail: `${rp(used)} dari ${rp(limit)} · ${cycle.label}`,
    speak: `Sisa anggaran ${cat.name} ${say(left)}`,
    follow: { type: 'budget' },
  }
}
const categoryOption = (c, data) => ({ id: c.id, kind: 'category', label: c.name, answer: budgetFor(c, data) })
/* Kategori yang mungkin dimaksud: nama utuh, lalu sebagian nama, lalu kandidat
   salah dengar. Nama yang disebut utuh persis ("makanan") menang supaya tidak
   ikut ambigu dengan "Makan & Minuman". */
function categoryCandidates(text, pool) {
  const tw = words(text)
  const exact = pool.filter((c) => {
    const nw = words(c.name).join(' ')
    return nw && (` ${tw.join(' ')} `).includes(` ${nw} `)
  })
  if (exact.length) return exact
  const full = fullMatches(text, pool)
  const partial = pool.filter((c) => words(c.name).some((w) => w.length >= 4 && tw.some((t) => sameWord(w, t))))
  const union = [...new Map([...full, ...partial].map((c) => [c.id, c])).values()]
  return union.length ? union : nearCandidates(text, pool)
}
export function budgetAnswer(text, data) {
  const pool = data.categories.filter((c) => c.kind === 'pengeluaran' && !c.archived_at && !c.sistem)
  const cands = categoryCandidates(text, pool)
  if (!cands.length) return null
  if (cands.length === 1) return budgetFor(cands[0], data)
  const tw = words(text)
  const heard = tw.find((t) => cands.some((c) => words(c.name).some((w) => sameWord(w, t)))) ?? tw.join(' ')
  return clarify('Anggaran kategori', heard, cands.slice(0, 3).map((c) => categoryOption(c, data)))
}
