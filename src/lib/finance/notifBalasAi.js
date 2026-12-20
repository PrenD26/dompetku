import { askNiat } from '../chat/voiceNiat.js'
import { walletCadangan } from './notifBalas.js'

/* Balasan notifikasi "Catat cepat" yang tidak terbaca parser chat (mis. "kemarin beli kopi 2rb tunai") dipahami
   Avara AI, dengan jalur yang sama dengan catat lewat suara (askNiat → fungsi `paham`). Berjalan saat Avara dibuka
   (AI butuh login dan internet, penerima notifikasi native tidak punya itu), hasilnya diingat per item supaya AI
   tidak dipanggil dua kali. Hasilnya tetap USULAN yang diperiksa dulu. Modul ini murni (penyimpanan dan `invoke`
   dititipkan pemanggil) supaya bisa diuji di Node. */
export const SUMBER_BALAS = 'Balasan notifikasi'
export const SUMBER_AI = 'Balasan notifikasi · Avara AI'

const kunci = (uid) => `avara:balasai:${uid || 'tamu'}`
const MAKS_SIMPAN = 60
const MAKS_UMUR_MS = 14 * 24 * 60 * 60 * 1000
const MAKS_PUTARAN = 5
const BATAS_MS = 8000
const berjalan = new Set()

const simpanan = (s) => { try { return s ?? globalThis.localStorage ?? null } catch { return null } }

/** { [idItem]: { at, ok, prefill? } } — kosong bila penyimpanan tidak ada atau rusak. */
export function bacaCache(uid, storage) {
  try {
    const o = JSON.parse(simpanan(storage)?.getItem(kunci(uid)) || '{}')
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {}
  } catch { return {} }
}

function tulisCache(uid, cache, storage, now = Date.now()) {
  const baris = Object.entries(cache)
    .filter(([, v]) => v && now - (Number(v.at) || 0) <= MAKS_UMUR_MS)
    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
    .slice(0, MAKS_SIMPAN)
  try { simpanan(storage)?.setItem(kunci(uid), JSON.stringify(Object.fromEntries(baris))) } catch { /* penuh/privat */ }
}

/** Usulan balasan yang gagal dibaca parser: calon dipahami AI. */
export const perluAi = (u) => Boolean(u?.gagal && u.sumber === SUMBER_BALAS && u.catatan)

/** Usulan gagal + hasil AI yang sudah diingat → usulan terisi. Hasil tanpa nominal tetap `gagal` tetapi form terisi sebagian. */
export function terapkanAi(u, hasil, { accounts = [], lastAccountId } = {}) {
  if (!perluAi(u) || !hasil?.ok || !hasil.prefill) return u
  const p = hasil.prefill
  const date = /^\d{4}-\d{2}-\d{2}$/.test(p.date ?? '') ? p.date : u.date
  const amount = Number(p.amount) > 0 ? Number(p.amount) : 0
  const { gagal: _gagal, ...dasar } = u
  return {
    ...dasar,
    kind: p.kind,
    amount,
    date,
    sumber: SUMBER_AI,
    ai: true,
    bedaHari: date !== u.date,
    ...(amount ? {} : { gagal: 'Nominal tidak terbaca' }),
    prefill: {
      kind: p.kind,
      accountId: p.accountId || walletCadangan(accounts, lastAccountId) || '',
      toId: p.toId ?? '',
      categoryId: p.categoryId ?? '',
      ...(amount ? { amount } : {}),
      note: p.note ?? '',
      date,
      time: u.time,
      hint: `Dari ketikan: "${String(u.catatan).slice(0, 120)}". Dipahami Avara AI. Periksa dulu sebelum menyimpan.`,
      toast: amount ? 'Dipahami Avara AI. Cek dulu.' : 'Nominal tidak terbaca. Isi manual.',
    },
  }
}

export const terapkanCache = (daftar, cache, ctx) => daftar.map((u) => (perluAi(u) ? terapkanAi(u, cache?.[u.key], ctx) : u))

const batas = (p) => {
  let t
  return Promise.race([p, new Promise((r) => { t = setTimeout(r, BATAS_MS, null) })]).finally(() => clearTimeout(t))
}

/**
 * Panggil AI untuk usulan yang belum punya hasil (paling banyak MAKS_PUTARAN sekali jalan) lalu ingat hasilnya.
 * Gagal/offline/keluaran rusak tidak diingat, jadi dicoba lagi lain kali. Jawaban AI yang bukan catatan transaksi
 * diingat sebagai "tidak dipahami" agar tidak dipanggil terus. Mengembalikan jumlah item yang hasilnya berubah.
 */
export async function siapkanAi(daftar, { userId, accounts = [], categories = [], invoke, storage, now = Date.now() } = {}) {
  if (typeof invoke !== 'function') return 0
  const cache = bacaCache(userId, storage)
  const antre = daftar.filter((u) => perluAi(u) && !cache[u.key] && !berjalan.has(u.key)).slice(0, MAKS_PUTARAN)
  let berubah = 0
  for (const u of antre) {
    berjalan.add(u.key)
    try {
      /* "Hari ini" bagi AI adalah hari saat diketik, bukan saat diperiksa: "kemarin" tetap kemarin-nya ketikan. */
      const r = await batas(askNiat(u.catatan, { accounts, categories }, u.date, invoke))
      if (r?.kind === 'catat' && r.prefill?.kind) {
        const p = r.prefill
        cache[u.key] = { at: now, ok: true, prefill: { kind: p.kind, accountId: p.accountId, toId: p.toId, categoryId: p.categoryId, amount: p.amount, note: p.note, date: p.date } }
        berubah++
      } else if (r) {
        cache[u.key] = { at: now, ok: false }
        berubah++
      }
    } catch { /* dicoba lagi lain kali */ } finally { berjalan.delete(u.key) }
  }
  if (berubah) tulisCache(userId, cache, storage, now)
  return berubah
}
