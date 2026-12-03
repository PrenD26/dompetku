import { supabase } from '../data/supabase'

// Cegah rumus berbahaya di Excel (sel yang diawali = + - @) dan amankan tanda kutip/titik koma
const esc = (v) => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

// Ambil semua transaksi per 1.000 baris (batas Supabase per permintaan)
export async function fetchAllTransactions({ from, to } = {}) {
  const rows = []
  const size = 1000
  for (let start = 0; ; start += size) {
    let q = supabase
      .from('transactions')
      .select('*')
      .order('occurred_on', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(start, start + size - 1)
    if (from) q = q.gte('occurred_on', from)
    if (to) q = q.lt('occurred_on', to)
    const { data, error } = await q
    if (error) throw error
    rows.push(...data)
    if (data.length < size) break
  }
  return rows
}

// Pemisah titik koma dan BOM supaya terbuka rapi di Excel versi Indonesia
export function downloadCsv(filename, header, rows) {
  const text = [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
  const blob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}