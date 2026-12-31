/* Daftar pengingat jatuh tempo (H-3 dan hari H, pukul 08.00) dari tagihan berulang,
   hutang, paylater, dan pajak aset fisik (tahunan). Murni. */
import { addDays } from './recurring.js'
import { dueAmount, dueOf, installmentOn, isUncollectible } from './debts.js'
import { labelPajak, punyaPajak, tanggalPajakBerikutnya } from './asetFisik.js'

export const JAM = 8
const MAX = 60

export const waktu = (date, jam = JAM) => new Date(`${date}T${String(jam).padStart(2, '0')}:00:00`)

const localDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Id angka yang stabil (syarat notifikasi Android). */
export function idOf(s) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return (Math.abs(h) % 2000000000) + 1
}

export function jadwalPengingat({ recurring = [], debts = [], paylater = [], investments = [], catName = {}, fmt = (n) => String(n), snooze = [] } = {}, now = new Date()) {
  const items = []
  for (const r of recurring) {
    if (r.active === false || r.kind !== 'pengeluaran' || !r.next_due) continue
    items.push({ type: 'berulang', ref: r.id, date: r.next_due, name: r.note || catName[r.category_id] || 'Tagihan', amount: r.amount })
  }
  for (const d of debts) {
    const date = dueOf(d)
    if (d.type !== 'hutang' || d.status === 'paid' || isUncollectible(d) || !date) continue
    items.push({ type: 'hutang', ref: d.id, date, name: `${installmentOn(d) ? 'Cicilan' : 'Hutang'} ${d.contact_name || ''}`.trim(), amount: dueAmount(d, now) })
  }
  for (const p of paylater) {
    if (p.date) items.push({ type: 'paylater', ref: p.id, date: p.date, name: `Tagihan ${p.name}`, amount: p.amount })
  }
  const todayKey = localDay(now)
  for (const a of investments) {
    if (!punyaPajak(a) || !a.asset_tax_due) continue
    const date = tanggalPajakBerikutnya(a.asset_tax_due, todayKey)
    if (!date) continue
    items.push({ type: 'pajak', ref: a.id, date, name: `${labelPajak(a)} ${a.name || ''}`.trim(), amount: null })
  }
  const out = []
  for (const it of items) {
    const title = it.amount == null ? it.name : `${it.name} ${fmt(it.amount)}`.trim()
    for (const [tag, date, body] of [['h3', addDays(it.date, -3), 'Jatuh tempo 3 hari lagi.'], ['h0', it.date, 'Jatuh tempo hari ini.']]) {
      const at = waktu(date)
      if (at > now) out.push({ id: idOf(`${it.type}:${it.ref}:${it.date}:${tag}`), at, title, body, extra: { type: it.type, ref: it.ref } })
    }
  }
  /* "Ingatkan besok" bertahan walau jadwal disusun ulang, selama tagihannya masih ada. */
  for (const s of snooze) {
    const at = new Date(s.at)
    if (at > now && items.some((it) => it.type === s.extra.type && String(it.ref) === String(s.extra.ref))) out.push({ ...s, at })
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MAX)
}
