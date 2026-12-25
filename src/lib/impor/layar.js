/* Impor dari screenshot riwayat transaksi (mis. ShopeePay, yang tidak menyediakan unduhan statement).
   Tiap gambar dibaca Avara AI (`baca-statement`, mode `layar`), lalu digabung di sini menjadi satu daftar.
   Murni (tanpa React/DOM): pemanggil AI dan pengubah gambar di-inject. Uji: `node tests/test-layar.mjs`.

   - Transaksi Gagal / Dibatalkan / belum selesai TIDAK dicatat.
   - Baris di sambungan dua screenshot hanya dihitung sekali. Yang dibuang hanya DERETAN yang sama di ujung,
     jadi dua pembelian kembar di satu gambar tetap dua.
   - Tanggal atau nominal yang terpotong tidak ditebak. */

import { matchName } from './duplikat.js'

export const MAX_GAMBAR = 10
export const isGambar = (f) => /^image\//.test(f?.type || '') || /\.(jpe?g|png|webp)$/i.test(f?.name || '')

const BELUM_JADI = /gagal|batal|menunggu|diproses|pending|kedaluwarsa/i
const teks = (s, max = 80) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const kunci = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

function tanggal(value, today) {
  const v = String(value ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(`${v}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null
  return !today || v <= today ? v : null
}

/* Keluaran AI untuk satu gambar → baris yang bentuknya pasti. Baris tanpa nominal atau arah (potongan di
   tepi layar) dibuang; baris utuhnya ada di screenshot sebelah. */
export function bersihkan(out, today = '') {
  return (Array.isArray(out?.rows) ? out.rows : []).slice(0, 60).flatMap((r) => {
    const amount = Math.round(Number(r?.amount))
    if (!(amount > 0 && amount <= 1e10) || (r.sign !== '+' && r.sign !== '-')) return []
    return [{ amount, sign: r.sign, date: tanggal(r.date, today), title: teks(r.title), detail: teks(r.detail), status: teks(r.status, 30) }]
  })
}

const sama = (a, b) => a.amount === b.amount && a.sign === b.sign
  && (!a.date || !b.date || a.date === b.date)
  && (!a.title || !b.title || kunci(a.title) === kunci(b.title))
  && (!a.date || !b.date || BELUM_JADI.test(a.status) === BELUM_JADI.test(b.status))

/* Panjang deretan terbesar di ujung `a` yang sama dengan awal `b`. */
function sambungan(a, b) {
  for (let k = Math.min(a.length, b.length); k > 0; k -= 1) {
    if (a.slice(a.length - k).every((r, i) => sama(r, b[i]))) return k
  }
  return 0
}
const termuat = (a, b) => a.some((_, i) => i + b.length <= a.length && b.every((r, j) => sama(a[i + j], r)))
const lengkap = (a, b) => ({
  ...a, date: a.date || b.date, title: a.title || b.title, detail: a.detail.length >= b.detail.length ? a.detail : b.detail,
  status: a.status || b.status,
})

/* Banyak gambar (urutan pilih bebas) → satu daftar terbaru-dulu. `celah` = pasangan tanggal tempat dua
   gambar tidak punya baris yang sama, jadi mungkin ada transaksi yang belum ter-screenshot. */
export function gabung(screens) {
  const awal = (s) => s.find((r) => r.date)?.date || ''
  const akhir = (s) => [...s].reverse().find((r) => r.date)?.date || ''
  const sisa = screens.filter((s) => s.length)
    .sort((a, b) => awal(b).localeCompare(awal(a)) || akhir(b).localeCompare(akhir(a)))
  let rows = sisa.shift() || []
  let ganda = 0
  const celah = []
  while (sisa.length) {
    let pick = null
    sisa.forEach((s, i) => {
      const inside = termuat(rows, s)
      const after = sambungan(rows, s)
      const before = sambungan(s, rows)
      const k = inside ? s.length : Math.max(after, before)
      if (k > (pick?.k || 0)) pick = { i, k, inside, after: after >= before }
    })
    const s = sisa.splice(pick ? pick.i : 0, 1)[0]
    if (!pick) {
      celah.push([akhir(rows), awal(s)])
      rows = [...rows, ...s]
      continue
    }
    ganda += pick.k
    if (pick.inside) continue
    const { k } = pick
    rows = pick.after
      ? [...rows.slice(0, -k), ...rows.slice(-k).map((r, i) => lengkap(r, s[i])), ...s.slice(k)]
      : [...s.slice(0, -k), ...s.slice(-k).map((r, i) => lengkap(r, rows[i])), ...rows.slice(k)]
  }
  return { rows, ganda, celah }
}

/* Nama sumber dana isi saldo: "Dari Bank Transfer - SeaBank" / "Dari SeaBank Bayar Instan" → "SeaBank". */
export const sumberIsiSaldo = (r) => (/isi saldo|top ?up/i.test(r.title)
  ? r.detail.replace(/^dari\s+/i, '').replace(/^bank transfer\s*-\s*/i, '').replace(/\s*bayar instan$/i, '').trim()
  : '')

function catatan(r) {
  const dari = sumberIsiSaldo(r)
  if (dari) return `Isi saldo dari ${dari}`
  if (/^pembayaran$/i.test(r.title)) return r.detail || r.title
  if (r.detail && kunci(r.detail).includes(kunci(r.title))) return r.detail
  return [r.title, r.detail].filter(Boolean).join(' · ')
}

const tgl = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '?')
const rp = (n) => `Rp${n.toLocaleString('id-ID')}`

/* Daftar gabungan → bentuk hasil yang sama dengan pembaca statement ({ rows, meta, warnings, head }). */
export function keHasil({ rows, ganda, celah }, app = '') {
  const gagal = rows.filter((r) => BELUM_JADI.test(r.status))
  const jadi = rows.filter((r) => !BELUM_JADI.test(r.status))
  const buta = jadi.filter((r) => !r.date)
  const out = jadi.filter((r) => r.date).map((r) => ({
    date: r.date, time: null, amount: r.amount, kind: r.sign === '+' ? 'pemasukan' : 'pengeluaran', note: catatan(r),
    category_name: null, wallet_name: '', dari: r.sign === '+' ? sumberIsiSaldo(r) : '',
  }))
  const warnings = []
  if (gagal.length) warnings.push(`${gagal.length} transaksi gagal atau belum selesai tidak dicatat.`)
  if (ganda) warnings.push(`${ganda} baris yang muncul di dua screenshot dihitung sekali.`)
  for (const [a, b] of celah) warnings.push(`Screenshot tidak bersambung antara ${tgl(a)} dan ${tgl(b)}. Mungkin ada transaksi terlewat.`)
  if (buta.length) warnings.push(`Tanggal terpotong, tidak dicatat: ${buta.map((r) => rp(r.amount)).join(', ')}. Ambil screenshot lanjutannya.`)
  if (out.some((r) => /paylater/i.test(r.note))) warnings.push('Periksa pembayaran SPayLater: bila belanjanya sudah dicatat, ini pelunasan, bukan pengeluaran baru.')
  return { rows: out, meta: null, warnings, head: app ? [app] : [] }
}

/* Isi saldo dari wallet sendiri = transfer. Bila uang keluarnya sudah tercatat di wallet sumber, catatan itu
   yang diubah jadi transfer (tidak dobel). Wallet sumber belum ada → tetap pemasukan, dengan peringatan. */
export function pasangIsiSaldo(rows, accounts = [], existing = []) {
  const used = new Set()
  const tanpa = new Set()
  const day = (d) => Date.parse(`${d}T00:00:00Z`) / 864e5
  const out = rows.map((r) => {
    if (!r.dari || !r.include || r.pair || r.kind !== 'pemasukan') return r
    const from = matchName(accounts.filter((a) => a.id !== r.account_id), r.dari, 3)
    if (!from) { tanpa.add(r.dari); return r }
    const tx = existing.find((t) => t?.id && !used.has(t.id) && !t.pending && t.kind === 'pengeluaran'
      && t.account_id === from.id && Math.round(Number(t.amount)) === r.amount
      && Math.abs(day(t.occurred_on) - day(r.date)) <= 1 && /shopee|spay|isi|top ?up|transfer|trf/i.test(t.note || ''))
    const pair = { source: tx ? 'existing' : 'file', fromAccountId: from.id, toAccountId: r.account_id, ...(tx ? { txId: tx.id } : {}) }
    if (tx) { used.add(tx.id); return { ...r, pair, pairedWith: from.name, include: false, duplicate: false } }
    return { ...r, kind: 'transfer', pair, pairedWith: from.name }
  })
  return { rows: out, warnings: [...tanpa].map((n) => `Isi saldo dari ${n} dicatat sebagai pemasukan karena belum ada wallet ${n}.`) }
}

export const COBA_GAMBAR = 3
/* Gambar yang dibaca bersamaan. Sekali layanan AI sibuk atau terlalu lama, sisa impor itu turun ke satu per satu. */
export const PARALEL_GAMBAR = 2
const KEWALAHAN = new Set(['upstream_error', 'upstream_unreachable'])
const JEDA_MS = [1500, 4000]
/* Salah pengaturan atau sesi habis tidak akan sembuh dengan mengulang. */
const PERCUMA = new Set(['not_configured', 'unauthorized', 'bad_request'])
const SEBAB = {
  upstream_unreachable: 'Avara AI terlalu lama menjawab',
  upstream_error: 'Layanan AI sedang sibuk',
  bad_output: 'Jawaban AI tidak lengkap',
  not_configured: 'Avara AI belum diatur di server',
  unauthorized: 'Sesi masuk habis, masuk ulang dulu',
  bad_request: 'Gambar ditolak server (terlalu besar atau format tidak didukung)',
}

/* Kode galat dari Edge Function ada di isi balasan (`error.context`); tanpa balasan = koneksi putus. */
async function kodeGalat(e) {
  try { return (await e.context.clone().json()).error || '' } catch { return '' }
}

/* Paling banyak `batas` permintaan berjalan bersamaan; sisanya antre. `turunkan` = jadi satu per satu. */
function gerbang(batas) {
  let jalan = 0
  const antre = []
  const lanjut = () => { while (jalan < batas && antre.length) { jalan += 1; antre.shift()() } }
  return {
    turunkan: () => { batas = 1 },
    async lewat(kerja) {
      await new Promise((r) => { antre.push(r); lanjut() })
      try { return await kerja() } finally { jalan -= 1; lanjut() }
    },
  }
}

/* Satu gambar, diulang otomatis: kegagalan model (lambat, sibuk, jawaban rusak) umumnya sembuh sendiri. */
async function bacaSatu(file, { invoke, toDataUrl, today, wait, pintu, berhenti }) {
  let kode = ''
  for (let n = 0; n < COBA_GAMBAR; n += 1) {
    if (n) await wait(JEDA_MS[n - 1])
    /* Gambar lain sudah gagal atau impor dibatalkan: jangan kirim permintaan baru. */
    const hasil = await pintu.lewat(async () => {
      if (berhenti()) return null
      try {
        const out = await invoke({ mode: 'layar', image: await toDataUrl(file), today })
        if (out && !out.error && Array.isArray(out.rows)) return { out }
        kode = out?.error || 'bad_output'
      } catch (e) {
        kode = await kodeGalat(e)
      }
      if (KEWALAHAN.has(kode)) pintu.turunkan()
      return {}
    })
    if (!hasil) break
    if (hasil.out) return hasil
    if (PERCUMA.has(kode)) break
  }
  return { sebab: SEBAB[kode] || 'Koneksi ke Avara AI terputus' }
}

const jeda = (ms) => new Promise((r) => { setTimeout(r, ms) })
export const sidik = (f) => `${f?.name}|${f?.size}|${f?.lastModified}`

/* Baca semua gambar (beberapa sekaligus) lalu gabungkan menurut urutan pilih. `cache` (Map) menyimpan bacaan
   yang sudah berhasil, jadi mencoba lagi atau menambah screenshot tidak membaca ulang gambar yang sama.
   `onProgress(selesai, semua)` boleh melempar galat untuk membatalkan. */
export async function bacaLayar(files, { invoke, toDataUrl, today, onProgress, cache = new Map(), wait = jeda } = {}) {
  if (files.length > MAX_GAMBAR) throw new Error(`Maksimal ${MAX_GAMBAR} screenshot sekali impor.`)
  const keys = files.map(sidik)
  /* Gambar yang sama dipilih dua kali cukup dibaca sekali. */
  const tugas = keys.flatMap((key, i) => (cache.has(key) || keys.indexOf(key) !== i ? [] : [{ i, key }]))
  const gagal = []
  const pintu = gerbang(PARALEL_GAMBAR)
  let selesai = files.length - tugas.length
  let batal = null
  const lapor = () => {
    try { onProgress?.(selesai, files.length) } catch (e) { batal ||= e }
  }
  const berhenti = () => gagal.length > 0 || batal !== null
  const pekerja = async () => {
    while (tugas.length && !berhenti()) {
      const { i, key } = tugas.shift()
      const res = await bacaSatu(files[i], { invoke, toDataUrl, today, wait, pintu, berhenti })
      if (res.out) {
        cache.set(key, res.out)
        selesai += 1
        lapor()
      } else gagal.push({ i, sebab: res.sebab })
    }
  }
  lapor()
  /* Ditunggu sampai semuanya berhenti, supaya bacaan yang sempat berhasil ikut tersimpan di cache. */
  await Promise.all(Array.from({ length: PARALEL_GAMBAR }, pekerja))
  if (batal) throw batal
  /* Satu gambar gagal = seluruhnya dibatalkan, supaya daftar tidak bolong diam-diam. */
  if (gagal.length) {
    const { i, sebab } = gagal[0]
    throw new Error(`Screenshot ke-${i + 1} tidak terbaca: ${sebab}. Coba lagi.`)
  }
  let app = ''
  const screens = keys.map((key) => {
    const out = cache.get(key)
    app ||= teks(out.app, 30)
    return bersihkan(out, today)
  })
  const res = keHasil(gabung(screens), app)
  if (!res.rows.length) throw new Error('Tidak ada transaksi berhasil di screenshot ini.')
  return res
}
