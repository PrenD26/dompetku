/* Pengaman cadangan: aturan murni (tanpa jaringan, tanpa DOM) supaya bisa diuji lewat
   `node tests/test-cadangan-aman.mjs`. Dipakai `backup.js` dan `drive.js`.

   - Tanda isi: jumlah baris per tabel + checksum SHA-256 isi `data`, ditulis saat mencadangkan dan diperiksa
     sebelum memulihkan, jadi berkas yang berubah, terpotong, atau rusak ditolak SEBELUM data diganti.
     Cadangan lama (tanpa tanda) tetap diterima.
   - Peringatan ringan sebelum memulihkan (transaksi yatim, penurunan drastis).
   - Retensi Drive bertingkat: harian, mingguan, bulanan. */

/* Kunci `data` yang harus berupa array bila ada. */
export const KUNCI_LARIK = [
  'accounts', 'categories', 'investments', 'investment_trades', 'transactions', 'budgets', 'recurring',
  'savings_goals', 'savings_goal_entries', 'debts', 'debt_payments', 'statement_imports', 'statement_lines',
  'category_prefs', 'category_rules', 'watchlist_items',
]

export const hitungBaris = (data = {}) => {
  const out = {}
  for (const k of KUNCI_LARIK) if (Array.isArray(data[k])) out[k] = data[k].length
  return out
}

export async function sha256(teks) {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return ''
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(teks))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Menambahkan `counts` dan `checksum` ke cadangan yang baru dibuat. `version` tetap 1 (aplikasi lama tetap bisa membacanya). */
export async function tandaiCadangan(payload) {
  const checksum = await sha256(JSON.stringify(payload.data))
  return checksum ? { ...payload, counts: hitungBaris(payload.data), checksum } : payload
}

const TIDAK_VALID = 'Berkas bukan cadangan Avara yang valid.'

/** Memeriksa cadangan hasil `JSON.parse`. Melempar galat berbahasa awam bila isinya tidak bisa dipercaya. */
export async function periksaCadangan(j) {
  const d = j?.data
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error(TIDAK_VALID)
  for (const k of KUNCI_LARIK) {
    if (d[k] != null && !Array.isArray(d[k])) throw new Error(`Isi cadangan rusak (bagian ${k} tidak terbaca). Pemulihan dibatalkan.`)
  }
  if (j.counts && typeof j.counts === 'object') {
    const now = hitungBaris(d)
    for (const [k, n] of Object.entries(j.counts)) {
      if ((now[k] ?? 0) !== n) throw new Error('Isi cadangan tidak lengkap atau sudah berubah. Pemulihan dibatalkan, datamu tidak diubah.')
    }
  }
  if (j.checksum) {
    const sum = await sha256(JSON.stringify(d))
    if (sum && sum !== j.checksum) throw new Error('Isi cadangan sudah berubah sejak dibuat (checksum tidak cocok). Pemulihan dibatalkan, datamu tidak diubah.')
  }
  return j
}

/** Peringatan yang boleh diabaikan, ditampilkan di lembar pulihkan. */
export function peringatanCadangan(data = {}, transaksi = data.transactions) {
  const out = []
  const wallet = new Set((data.accounts || []).map((a) => String(a.id)))
  const txs = Array.isArray(transaksi) ? transaksi : []
  if (wallet.size) {
    const yatim = txs.filter((t) => t?.account_id && !wallet.has(String(t.account_id))).length
    if (yatim) out.push(`${yatim.toLocaleString('id-ID')} transaksi memakai wallet yang tidak ada di cadangan ini.`)
  }
  const aneh = txs.filter((t) => !Number.isFinite(Number(t?.amount)) || !t?.occurred_on).length
  if (aneh) out.push(`${aneh.toLocaleString('id-ID')} transaksi tidak punya tanggal atau nominal yang valid.`)
  return out
}

/** Cadangan baru jauh lebih sedikit daripada cadangan sebelumnya: kemungkinan data sedang bermasalah. */
export const turunDrastis = (sebelum, sekarang) => sebelum >= 20 && sekarang < sebelum * 0.5

/** Penurunan jumlah di lembar pulihkan: data sekarang jauh lebih banyak daripada isi cadangan. */
export const cadanganJauhLebihSedikit = (sekarang, dariCadangan) => sekarang >= 20 && dariCadangan < sekarang * 0.7

const HARI = 86400000
const kunciMinggu = (iso) => {
  const d = new Date(iso)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

/**
 * Cadangan Drive yang dipertahankan: 7 terbaru, terbaru per minggu selama 5 minggu terakhir, terbaru per bulan
 * selama 6 bulan terakhir. Selebihnya boleh dihapus. `files` = [{ id, createdTime }].
 * Mengembalikan Set id yang dipertahankan.
 */
export function pilihSimpan(files, now = Date.now()) {
  const urut = [...(files || [])].filter((f) => f?.id && f.createdTime)
    .sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)))
  const simpan = new Set(urut.slice(0, 7).map((f) => f.id))
  const minggu = new Set()
  const bulan = new Set()
  for (const f of urut) {
    const umur = now - new Date(f.createdTime).getTime()
    if (umur <= 35 * HARI) {
      const k = kunciMinggu(f.createdTime)
      if (!minggu.has(k)) { minggu.add(k); simpan.add(f.id) }
    }
    if (umur <= 190 * HARI) {
      const k = String(f.createdTime).slice(0, 7)
      if (!bulan.has(k)) { bulan.add(k); simpan.add(f.id) }
    }
  }
  return simpan
}
