/* Perbarui `src/data/saham.json` dari daftar emiten Yahoo Finance.
   Jalankan manual saat ada IPO baru: `npm run saham:refresh`.

   Yahoo tidak punya endpoint daftar emiten resmi yang terbuka. Yang dipakai
   adalah screener (butuh cookie + crumb) dengan filter `region = id`. Hasilnya
   ±838 emiten beserta nama perusahaan, cukup untuk pencarian kode di form.

   Berkas hasil ikut di-commit supaya pencarian tetap jalan tanpa jaringan.
   Script menolak menulis kalau hasilnya mencurigakan (kurang dari 700 baris),
   jadi kegagalan sesaat dari Yahoo tidak menghapus daftar yang sudah baik. */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'saham.js')
const MIN_ROWS = 700
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'

const getCookie = async () => {
  const res = await fetch('https://fc.yahoo.com', { headers: { 'user-agent': UA }, redirect: 'manual' })
  const raw = res.headers.getSetCookie?.() ?? [res.headers.get('set-cookie')].filter(Boolean)
  return raw.map((s) => s.split(';')[0]).join('; ')
}

const getCrumb = async (cookie) => {
  const res = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', { headers: { 'user-agent': UA, cookie } })
  if (!res.ok) throw new Error(`crumb ${res.status}`)
  const crumb = (await res.text()).trim()
  if (!crumb || crumb.length > 20) throw new Error('crumb tidak valid')
  return crumb
}

async function page(cookie, crumb, offset) {
  const body = {
    size: 250,
    offset,
    sortField: 'intradaymarketcap',
    sortType: 'DESC',
    quoteType: 'EQUITY',
    query: { operator: 'AND', operands: [{ operator: 'eq', operands: ['region', 'id'] }] },
    userId: '',
    userIdType: 'guid',
  }
  const url = `https://query1.finance.yahoo.com/v1/finance/screener?crumb=${encodeURIComponent(crumb)}&lang=en-US&region=US`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'user-agent': UA, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`screener ${res.status}: ${JSON.stringify(json?.finance?.error ?? null)}`)
  const result = json?.finance?.result?.[0]
  if (!result) throw new Error('screener tidak mengembalikan hasil')
  return { total: result.total ?? 0, quotes: result.quotes ?? [] }
}

const clean = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 64)

async function main() {
  const cookie = await getCookie()
  const crumb = await getCrumb(cookie)

  const byCode = new Map()
  let total = 0
  for (let offset = 0; offset < 2000; offset += 250) {
    const { total: t, quotes } = await page(cookie, crumb, offset)
    total = t || total
    for (const q of quotes) {
      const code = String(q.symbol ?? '').replace(/\.JK$/, '')
      const name = clean(q.shortName || q.longName)
      if (!/^[A-Z0-9]{4}$/.test(code) || !name) continue
      if (!byCode.has(code)) byCode.set(code, name)
    }
    console.log(`halaman ${offset}: ${quotes.length} emiten (total ${total})`)
    if (!quotes.length || byCode.size >= total) break
  }

  const rows = [...byCode].sort((a, b) => a[0].localeCompare(b[0]))
  if (rows.length < MIN_ROWS) {
    throw new Error(`hanya ${rows.length} emiten, di bawah batas ${MIN_ROWS}; berkas lama tidak diubah`)
  }

  mkdirSync(dirname(OUT), { recursive: true })
  const body = JSON.stringify(rows)
  writeFileSync(OUT, `/* Dihasilkan oleh \`npm run saham:refresh\` — jangan diedit tangan.\n   ${rows.length} emiten IDX dari Yahoo Finance, urut abjad: [kode, nama]. */\nexport default ${body}\n`)
  console.log(`\n${rows.length} emiten ditulis ke ${OUT}`)
  console.log(`contoh: ${rows.slice(0, 5).map(([c, n]) => `${c} — ${n}`).join('; ')}`)
}

main().catch((err) => {
  console.error('GAGAL:', err.message)
  process.exit(1)
})
