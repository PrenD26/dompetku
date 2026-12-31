/* Data penting aset fisik: label dokumen, tanggal pajak tahunan, dan tautan cicilan.
   Murni (tanpa React/Supabase) supaya bisa diuji lewat Node. */
import { outstanding } from './networth.js'

export const labelDokumen = (h) => {
  if (h?.type === 'kendaraan') return 'Nomor BPKB/STNK'
  if (h?.type === 'properti' || (h?.type === 'emas' && h?.subtype === 'perhiasan')) return 'Nomor sertifikat'
  if (h?.type === 'barang') return 'Nomor seri / nota'
  return 'Nomor dokumen'
}

export const punyaPajak = (h) => h?.type === 'properti' || h?.type === 'kendaraan'

export const labelPajak = (h) => (h?.type === 'properti' ? 'PBB' : h?.type === 'kendaraan' ? 'Pajak kendaraan' : '')

const ymdValid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''))

export const hariKe = (due, todayKey = new Date().toLocaleDateString('en-CA')) => {
  if (!ymdValid(due) || !ymdValid(todayKey)) return null
  const a = new Date(todayKey + 'T00:00:00').getTime()
  const b = new Date(due + 'T00:00:00').getTime()
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return Math.round((b - a) / 86400000)
}

/* Tanggal pajak disimpan sebagai tanggal jatuh tempo tahunan. Bila tanggal itu
   sudah lewat, jadwal berikutnya memakai tahun depan (sampai bertemu tanggal
   yang belum lewat). */
export function tanggalPajakBerikutnya(due, todayKey) {
  if (!ymdValid(due) || !ymdValid(todayKey)) return ''
  if (due >= todayKey) return due
  const y = Number(due.slice(0, 4))
  const ny = Number(todayKey.slice(0, 4))
  for (let tahun = y + 1; tahun <= ny + 1; tahun += 1) {
    const d = `${String(tahun).padStart(4, '0')}${due.slice(4)}`
    if (d >= todayKey) return d
  }
  return ''
}

export const teksHari = (days) => {
  if (days == null) return ''
  if (days < 0) return `lewat ${-days} hari`
  if (days === 0) return 'hari ini'
  return `${days} hari lagi`
}

/* Info pajak untuk tampilan rincian: tanggal jatuh tempo tahunan berikutnya. */
export function infoPajak(h, todayKey = new Date().toLocaleDateString('en-CA')) {
  if (!punyaPajak(h) || !ymdValid(h.asset_tax_due)) return null
  const due = tanggalPajakBerikutnya(h.asset_tax_due, todayKey)
  if (!due) return null
  const days = hariKe(due, todayKey)
  if (days == null) return null
  return { label: labelPajak(h), due, days, lewat: days < 0, dekat: days >= 0 && days <= 30 }
}

export const hutangTerkait = (h, debts = []) =>
  h?.asset_debt_id ? (debts.find((d) => d.id === h.asset_debt_id) ?? null) : null

export const sisaHutang = (h, debts = [], now = new Date()) => {
  const d = hutangTerkait(h, debts)
  return d ? outstanding(d, now) : 0
}
