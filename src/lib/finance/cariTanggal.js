/* Memahami kata tanggal di kolom Cari ("tanggal 12", "12 desember", "kemarin", "bulan lalu",
   "tahun 2025", "12/11/2026"), supaya pencarian memakai ARTI-nya, bukan mencocokkan kata mentah
   terhadap teks transaksi. Dipakai SearchPanel; berlaku untuk ketikan maupun ucapan.

   `parseDateQuery(q, today)` → { tokens, test, date }
   - `tokens`: kata sisa (bukan bagian dari frasa tanggal) dalam bentuk aslinya, untuk dicocokkan
     seperti biasa (keterangan, kategori, wallet, nominal).
   - `test(ymd)`: apakah tanggal transaksi ('YYYY-MM-DD') cocok; null bila tak ada frasa tanggal.
   - `date`: { y, m, d } atau { from, to }; bagian yang tak disebut = bebas. "tanggal 12" saja berarti
     tanggal 12 di bulan apa pun (hasil terbaru di atas, dan pengguna bisa mempersempit dengan bulan).
   Hanya frasa yang jelas tanggal yang diambil; kata biasa ("mei" di catatan, "tahun" di kalimat)
   dibiarkan sebagai kata. Murni: hari ini dioper dari luar (`today`, 'YYYY-MM-DD').
   Diuji lewat `node tests/test-cari-tanggal.mjs`. */

const MONTHS = new Map(Object.entries({
  januari: 1, jan: 1, februari: 2, pebruari: 2, feb: 2, maret: 3, mar: 3, april: 4, apr: 4, mei: 5,
  juni: 6, jun: 6, juli: 7, jul: 7, agustus: 8, agu: 8, agt: 8, ags: 8, agus: 8, september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, november: 11, nov: 11, nopember: 11, desember: 12, des: 12,
}))
const DIGIT = new Map(Object.entries({ satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 }))

/** Nama/ singkatan bulan ("nov", "nopember") → 1–12, atau null. Dipakai juga oleh pembaca periode suara. */
export const monthNumber = (w) => MONTHS.get(String(w ?? '').toLowerCase()) ?? null
const MONTH_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const pad = (n) => String(n).padStart(2, '0')
const edge = (t) => t.replace(/^[("'“‘]+|[.,;:!?)"'”’]+$/g, '')
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''))

/* Hari dalam bulan ke-m tahun y (y bebas → tahun kabisat, supaya 29 Feb boleh). */
const maxDay = (m, y) => new Date(Date.UTC(y ?? 2024, m, 0)).getUTCDate()
const validDay = (d, m, y) => Number.isInteger(d) && d >= 1 && d <= (m ? maxDay(m, y) : 31)
const validYear = (y) => Number.isInteger(y) && y >= 1990 && y <= 2100

const shift = (ymd, n) => new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10) + n)).toISOString().slice(0, 10)
const monthStart = (ymd, n) => new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10)
const monthEnd = (y, m) => `${y}-${pad(m)}-${pad(maxDay(m, y))}`

/* Bilangan 1–31 dari kata ucapan: "dua belas", "dua puluh satu", "tiga puluh". → { n, len } atau null. */
function spokenDay(t, i) {
  const a = t[i]
  if (a == null) return null
  if (/^\d{1,2}$/.test(a)) return { n: Number(a), len: 1 }
  if (a === 'sepuluh') return { n: 10, len: 1 }
  if (a === 'sebelas') return { n: 11, len: 1 }
  if (a === 'seratus') return null
  if (DIGIT.has(a)) {
    const d = DIGIT.get(a)
    if (t[i + 1] === 'belas') return { n: 10 + d, len: 2 }
    if (t[i + 1] === 'puluh') {
      const u = DIGIT.get(t[i + 2])
      return u ? { n: d * 10 + u, len: 3 } : { n: d * 10, len: 2 }
    }
    return { n: d, len: 1 }
  }
  return null
}

/* Tahun empat angka di t[i] (atau "tahun YYYY"). → { y, len } atau null. */
function yearAt(t, i) {
  if (/^(19|20)\d{2}$/.test(t[i] ?? '') && validYear(Number(t[i]))) return { y: Number(t[i]), len: 1 }
  if (t[i] === 'tahun' && /^(19|20)\d{2}$/.test(t[i + 1] ?? '') && validYear(Number(t[i + 1]))) return { y: Number(t[i + 1]), len: 2 }
  return null
}

/* Bulan di t[i]: nama ("desember", "des"), atau "bulan <nama|angka>". → { m, len } atau null. */
function monthAt(t, i, { bare = true } = {}) {
  if (bare && MONTHS.has(t[i])) return { m: MONTHS.get(t[i]), len: 1 }
  if (t[i] === 'bulan') {
    if (MONTHS.has(t[i + 1])) return { m: MONTHS.get(t[i + 1]), len: 2 }
    if (/^\d{1,2}$/.test(t[i + 1] ?? '') && Number(t[i + 1]) >= 1 && Number(t[i + 1]) <= 12) return { m: Number(t[i + 1]), len: 2 }
  }
  return null
}

/* Frasa tanggal yang diawali t[i]. → { spec: {y?, m?, d?} | {from, to}, len } atau null. */
function phraseAt(t, i, today) {
  const a = t[i]
  const b = t[i + 1]
  const ty = +today.slice(0, 4)
  const tm = +today.slice(5, 7)

  /* Relatif. */
  if (a === 'hari' && b === 'ini') return { spec: { y: ty, m: tm, d: +today.slice(8, 10) }, len: 2 }
  if (a === 'kemarin' && b === 'lusa') { const s = shift(today, -2); return { spec: { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) }, len: 2 } }
  if (a === 'kemarin') { const s = shift(today, -1); return { spec: { y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) }, len: 1 } }
  if (a === 'bulan' && b === 'ini') return { spec: { y: ty, m: tm }, len: 2 }
  if (a === 'bulan' && (b === 'lalu' || b === 'kemarin')) return { spec: tm === 1 ? { y: ty - 1, m: 12 } : { y: ty, m: tm - 1 }, len: 2 }
  if (a === 'tahun' && b === 'ini') return { spec: { y: ty }, len: 2 }
  if (a === 'tahun' && (b === 'lalu' || b === 'kemarin')) return { spec: { y: ty - 1 }, len: 2 }
  if (a === 'minggu' || a === 'pekan') {
    if (b === 'ini' || b === 'lalu' || b === 'kemarin') {
      const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7 // Senin = 0
      const from = shift(today, -dow - (b === 'ini' ? 0 : 7))
      return { spec: { from, to: shift(from, 6) }, len: 2 }
    }
  }

  /* "3 bulan terakhir" / "3 bulan lalu". */
  const num = spokenDay(t, i)
  if (num && num.n >= 1 && num.n <= 24 && t[i + num.len] === 'bulan') {
    const tail = t[i + num.len + 1]
    if (tail === 'terakhir' || tail === 'belakangan') {
      return {
        spec: { from: monthStart(today, -(num.n - 1)), to: today, label: `${num.n} bulan terakhir` },
        len: num.len + 2,
      }
    }
    if (tail === 'lalu' || tail === 'kemarin') {
      const from = monthStart(today, -num.n)
      const [y, m] = from.split('-').map(Number)
      return { spec: { from, to: monthEnd(y, m), label: `${num.n} bulan lalu` }, len: num.len + 2 }
    }
  }

  /* "sejak Januari [2026]" → awal bulan itu sampai hari ini. */
  if (a === 'sejak') {
    const mo = monthAt(t, i + 1, { bare: true })
    if (mo) {
      let len = 1 + mo.len
      const yr = yearAt(t, i + len)
      if (yr) len += yr.len
      const yy = yr ? yr.y : (mo.m <= tm ? ty : ty - 1)
      return {
        spec: {
          from: `${yy}-${pad(mo.m)}-01`,
          to: today,
          label: `sejak ${MONTH_FULL[mo.m - 1]}${yy !== ty ? ` ${yy}` : ''}`,
        },
        len,
      }
    }
  }

  /* "Januari sampai Maret [2026]" → rentang bulan penuh. */
  const moFrom = monthAt(t, i, { bare: true })
  if (moFrom) {
    const sep = t[i + moFrom.len]
    if (sep === 'sampai' || sep === 'hingga' || sep === 'sd' || sep === 's/d') {
      const moTo = monthAt(t, i + moFrom.len + 1, { bare: true })
      if (moTo) {
        let len = moFrom.len + 1 + moTo.len
        const yr = yearAt(t, i + len)
        if (yr) len += yr.len
        let y1 = yr ? yr.y : ty
        if (!yr && `${y1}-${pad(moFrom.m)}-01` > today) y1 -= 1
        const y2 = moTo.m < moFrom.m ? y1 + 1 : y1
        const crossYear = y1 !== ty || y2 !== ty
        const label = `${MONTH_FULL[moFrom.m - 1]}${crossYear ? ` ${y1}` : ''} – ${MONTH_FULL[moTo.m - 1]}${crossYear ? ` ${y2}` : ''}`
        return { spec: { from: `${y1}-${pad(moFrom.m)}-01`, to: monthEnd(y2, moTo.m), label }, len }
      }
    }
  }

  /* "kuartal ini" / "kuartal lalu". */
  if ((a === 'kuartal' || a === 'triwulan') && (b === 'ini' || b === 'lalu' || b === 'kemarin')) {
    const q = Math.floor((tm - 1) / 3)
    if (b === 'ini') {
      return { spec: { from: `${ty}-${pad(q * 3 + 1)}-01`, to: today, label: 'kuartal ini' }, len: 2 }
    }
    let pq = q - 1
    let py = ty
    if (pq < 0) { pq = 3; py -= 1 }
    const sm = pq * 3 + 1
    return { spec: { from: `${py}-${pad(sm)}-01`, to: monthEnd(py, sm + 2), label: 'kuartal lalu' }, len: 2 }
  }

  /* Angka: 2026-12-12, 12/12/2026, 12-12, 2026-12. */
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(a)
  if (m && validYear(+m[1]) && +m[2] >= 1 && +m[2] <= 12 && validDay(+m[3], +m[2], +m[1])) return { spec: { y: +m[1], m: +m[2], d: +m[3] }, len: 1 }
  m = /^(\d{4})-(\d{1,2})$/.exec(a)
  if (m && validYear(+m[1]) && +m[2] >= 1 && +m[2] <= 12) return { spec: { y: +m[1], m: +m[2] }, len: 1 }
  m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?$/.exec(a)
  if (m && +m[2] >= 1 && +m[2] <= 12) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : undefined
    if (validDay(+m[1], +m[2], y) && (y === undefined || validYear(y))) return { spec: { ...(y ? { y } : {}), m: +m[2], d: +m[1] }, len: 1 }
  }

  /* "tanggal 12 [bulan desember | desember | bulan 12] [2026]" */
  if (a === 'tanggal' || a === 'tgl') {
    const d = spokenDay(t, i + 1)
    if (d && validDay(d.n)) {
      let len = 1 + d.len
      const spec = { d: d.n }
      const mo = monthAt(t, i + len)
      if (mo && validDay(d.n, mo.m)) { spec.m = mo.m; len += mo.len }
      const yr = spec.m ? yearAt(t, i + len) : null
      if (yr) { spec.y = yr.y; len += yr.len }
      if (spec.y && spec.m && !validDay(spec.d, spec.m, spec.y)) return null // mis. 29 Februari di tahun bukan kabisat
      return { spec, len }
    }
  }

  /* "12 desember [2026]" */
  const d = spokenDay(t, i)
  if (d && validDay(d.n)) {
    const mo = monthAt(t, i + d.len, { bare: true })
    if (mo && validDay(d.n, mo.m)) {
      const spec = { d: d.n, m: mo.m }
      let len = d.len + mo.len
      const yr = yearAt(t, i + len)
      if (yr) { spec.y = yr.y; len += yr.len }
      if (spec.y && !validDay(spec.d, spec.m, spec.y)) return null
      return { spec, len }
    }
  }

  /* "bulan desember [2026]" / "bulan 12 2026" */
  const mo = monthAt(t, i, { bare: false })
  if (mo) {
    const spec = { m: mo.m }
    let len = mo.len
    const yr = yearAt(t, i + len)
    if (yr) { spec.y = yr.y; len += yr.len }
    return { spec, len }
  }

  /* "tahun 2025" */
  if (a === 'tahun') { const yr = yearAt(t, i); if (yr) return { spec: { y: yr.y }, len: yr.len } }
  return null
}

const tester = (spec) => (ymd) => {
  if (!isYmd(ymd)) return false
  if (spec.from) return ymd >= spec.from && ymd <= spec.to
  return (spec.y == null || +ymd.slice(0, 4) === spec.y)
    && (spec.m == null || +ymd.slice(5, 7) === spec.m)
    && (spec.d == null || +ymd.slice(8, 10) === spec.d)
}

/** Frasa tanggal pertama di deretan kata (huruf kecil). → { i, len, spec } atau null.
 *  Dipakai mikrofon Catat; `parseDateQuery` memakai `phraseAt` langsung. */
export function findDatePhrase(tokens, today) {
  if (!isYmd(today)) return null
  const t = tokens.map(edge)
  for (let i = 0; i < t.length; i += 1) {
    const hit = phraseAt(t, i, today)
    if (hit) return { i, len: hit.len, spec: hit.spec }
  }
  return null
}

export function parseDateQuery(q, today) {
  const raw = String(q ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!isYmd(today)) return { tokens: raw.filter((t) => t !== 'rp'), test: null, date: null }
  const t = raw.map(edge)
  for (let i = 0; i < t.length; i++) {
    const hit = phraseAt(t, i, today)
    if (!hit) continue
    const tokens = [...raw.slice(0, i), ...raw.slice(i + hit.len)].filter((x) => x !== 'rp')
    return { tokens, test: tester(hit.spec), date: hit.spec }
  }
  return { tokens: raw.filter((x) => x !== 'rp'), test: null, date: null }
}

/* Kata perintah, tanya, dan pengisi percakapan: dibuang di mana pun letaknya, karena tidak pernah
   menjadi isi transaksi ("apa ada transaksi hari ini nggak" → "hari ini"). */
const FILLER = new Set([
  'tolong', 'coba', 'ayo', 'mau', 'saya', 'aku', 'bisa', 'dong', 'donk', 'deh', 'nih', 'sih', 'ya', 'yah', 'please',
  'cari', 'carikan', 'carikanlah', 'cariin', 'mencari', 'temukan', 'temukanlah', 'tampilkan', 'tampilin', 'tunjukkan',
  'tunjukin', 'lihat', 'lihatkan', 'lihatin', 'buka', 'bukakan', 'cek',
  'transaksi', 'transaksinya', 'riwayat',
  'apa', 'apakah', 'adakah', 'ada', 'kah', 'saja', 'aja', 'nggak', 'ngga', 'gak', 'enggak', 'tidak',
  'berapa', 'total', 'jumlah', 'semua', 'semuanya', 'seluruh',
])
/* Kata sambung yang hanya dibuang di awal/akhir ("pada tanggal 12", "tanggal 12 di"). */
const GLUE = new Set(['pada', 'di', 'untuk', 'yang', 'dari', 'tentang', 'soal', 'saat', 'waktu', 'pas'])

/** Ucapan pencarian → kata kunci bersih (tanpa kata perintah/tanya dan sambung di tepinya). */
export function cleanSearchSpeech(text) {
  const w = String(text ?? '').trim().split(/\s+/).filter(Boolean).filter((x) => !FILLER.has(edge(x.toLowerCase())))
  /* "di" di depan "atas/bawah" adalah bagian dari batas nominal ("di atas 1 juta"), bukan kata sambung. */
  const lim = (k) => edge(w[k + 1] ?? '').toLowerCase() === 'atas' || edge(w[k + 1] ?? '').toLowerCase() === 'bawah'
  while (w.length && GLUE.has(edge(w[0].toLowerCase())) && !(edge(w[0].toLowerCase()) === 'di' && lim(0))) w.shift()
  while (w.length && GLUE.has(edge(w[w.length - 1].toLowerCase()))) w.pop()
  return w.join(' ')
}
