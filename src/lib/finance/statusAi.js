/* Narasi saran: AI hanya menulis kalimat, angka tetap milik `buildStatus`.

   Fakta yang dikirim sudah dihitung di HP dan sudah diformat. Balasan AI
   diperiksa lagi: setiap angka yang tidak ada di fakta membatalkan seluruh
   narasi, lalu panel memakai kalimat template. Jadi AI tidak bisa mengarang
   nominal, persentase, atau jumlah hari.

   Murni (tanpa React/DOM; jaringan lewat `invoke`): `node tests/test-status.mjs`. */

import { rupiah } from '../util/format.js'

export const SARAN_MS = 9000
const MAX_NARASI = 480
const MIN_NARASI = 40

/** Fakta satu baris per angka, dikirim apa adanya supaya AI tinggal menyalin. */
export function saranFacts(status) {
  const f = status?.facts
  if (!f) return []
  const lines = []
  if (f.pengeluaran) lines.push(`pengeluaran siklus ${rupiah(f.pengeluaran)}`)
  if (f.pemasukan) lines.push(`pemasukan siklus ${rupiah(f.pemasukan)}`)
  if (f.pemasukan) lines.push(`sisa setelah pengeluaran ${rupiah(f.sisa)}`)
  lines.push(`hari tersisa sampai gajian ${f.hariTersisa}`)
  if (f.kategoriUtama) {
    lines.push(`kategori terbesar ${f.kategoriUtama} ${rupiah(f.kategoriNominal)} (${f.kategoriPersen}% dari pengeluaran)`)
  }
  if (f.anggaranPersen != null) {
    lines.push(`anggaran terpakai ${f.anggaranPersen}%, siklus baru berjalan ${f.siklusPersen}%`)
  }
  if (f.danaDaruratBulan != null) {
    lines.push(`dana darurat ${String(f.danaDaruratBulan).replace('.', ',')} kali pengeluaran bulanan`)
  }
  return lines
}

/** Rentang angka yang boleh muncul di narasi. */
const allowedNumbers = (status) =>
  Object.values(status?.facts ?? {}).filter((v) => typeof v === 'number' && Number.isFinite(v))

function toNumber(raw, unit) {
  const s = String(raw).replace(/[.,]+$/, '')
  if (!s) return null
  let value
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) value = Number(s.replace(/\./g, ''))
  else if (/^\d{1,3}(,\d{3})+$/.test(s)) value = Number(s.replace(/,/g, ''))
  else if (/^\d+,\d+$/.test(s)) value = Number(s.replace(',', '.'))
  else value = Number(s.replace(/[.,]/g, ''))
  if (!Number.isFinite(value)) return null
  const u = String(unit ?? '').toLowerCase()
  if (u === 'juta' || u === 'jt') value *= 1e6
  else if (u === 'ribu' || u === 'rb' || u === 'k') value *= 1e3
  return value
}

/** Angka di teks yang tidak berasal dari fakta → narasi dibuang. */
export function numbersOk(text, status) {
  const allowed = allowedNumbers(status)
  if (!allowed.length) return false
  const re = /(\d[\d.,]*)\s*(juta|jt|ribu|rb|k)?/gi
  let m
  while ((m = re.exec(String(text ?? '')))) {
    const value = toNumber(m[1], m[2])
    if (value == null) continue
    if (!allowed.some((a) => Math.abs(a - value) < 0.6)) return false
  }
  return true
}

/** Balasan AI yang sah, atau null. Angka asing, terlalu pendek/panjang → null. */
export function checkSaran(data, status) {
  const narasi = String(data?.narasi ?? '').replace(/\s+/g, ' ').trim()
  if (narasi.length < MIN_NARASI || narasi.length > MAX_NARASI) return null
  if (!numbersOk(narasi, status)) return null
  return narasi
}

/** Gagal/timeout/offline/tak masuk akal → null (panel memakai kalimat template). */
export async function askSaran(status, invoke, ms = SARAN_MS) {
  if (!status) return null
  let timer
  try {
    const raw = await Promise.race([
      invoke({
        mode: 'saran',
        status: status.tone,
        fakta: saranFacts(status),
        periode: status.facts?.periode ?? null,
      }),
      new Promise((resolve) => { timer = setTimeout(resolve, ms, null) }),
    ])
    return checkSaran(raw, status)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
