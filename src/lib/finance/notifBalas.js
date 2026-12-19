import { MAX_NOTE, parseChat } from '../../../supabase/functions/_shared/chat/parse.js'

/* Catat cepat lewat balasan notifikasi (khusus APK). Notifikasi tetap "Catat cepat" punya kolom balas; teks yang
   diketik pengguna (mis. "-5000 kopi tunai") disimpan di antrean HP oleh AvaraBalasReceiver.java sebagai item
   `{ id, paket: 'avara-balas', judul, isi, waktu }`, lalu dibaca di sini dengan parser chat yang sama dengan Avara AI.
   Hasilnya USULAN, bukan transaksi: pengguna memeriksanya di form Catat dulu (Pengaturan → Catat dari notifikasi).
   Modul ini murni (tanpa DOM/Android) supaya bisa diuji di Node. */
export const PAKET_BALAS = 'avara-balas'

const dua = (n) => String(n).padStart(2, '0')
const tanggalLokal = (t) => { const d = new Date(t); return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}` }
const jamLokal = (t) => { const d = new Date(t); return `${dua(d.getHours())}:${dua(d.getMinutes())}` }
const rapi = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Wallet bila ketikan tidak menyebutnya: wallet terakhir dipakai, lalu Tunai, lalu yang pertama. */
export function walletCadangan(accounts = [], lastAccountId) {
  const live = accounts.filter((a) => !a.archived_at)
  return live.find((a) => a.id === lastAccountId)?.id
    ?? live.find((a) => a.kind === 'tunai')?.id
    ?? live[0]?.id
}

/**
 * Satu item balasan → usulan { key, ids, kind, amount, date, time, waktu, sumber, catatan, prefill, gagal? }.
 * Teks yang tidak terbaca tetap jadi usulan (`gagal` berisi alasannya, `amount` 0) supaya ketikan pengguna tidak
 * hilang diam-diam: ia bisa mengisinya manual atau mengabaikannya.
 * Wallet yang tidak disebut: wallet terakhir dipakai, lalu Tunai, lalu yang pertama (sama dengan form Catat dan suara).
 */
export function usulanBalasan(it, { accounts = [], categories = [], rules, lastAccountId } = {}) {
  const teks = rapi(it?.isi)
  const waktu = Number(it?.waktu) || Date.now()
  const date = tanggalLokal(waktu)
  const time = jamLokal(waktu)
  const dasar = { key: it.id, ids: [it.id], date, time, waktu, sumber: 'Balasan notifikasi', catatan: teks }

  const live = accounts.filter((a) => !a.archived_at)
  const fallbackId = walletCadangan(accounts, lastAccountId)
  const r = parseChat(teks, { accounts: live, categories, rules, lastAccountId: fallbackId })

  if (r.type !== 'transaction') {
    return {
      ...dasar,
      kind: 'pengeluaran',
      amount: 0,
      gagal: String(r.message ?? 'Format tidak terbaca').split('\n')[0],
      prefill: { kind: 'pengeluaran', note: teks.slice(0, MAX_NOTE), date, time, toast: 'Balasan tidak terbaca. Isi manual.' },
    }
  }
  /* Kategori hasil tebakan hanya dipakai bila masih aktif dan bukan kategori sistem (sama dengan pencatat suara). */
  const categoryId = r.kind !== 'transfer' && categories.some((c) => c.id === r.categoryId && !c.archived_at && !c.sistem)
    ? r.categoryId : ''
  return {
    ...dasar,
    kind: r.kind,
    amount: r.amount,
    prefill: {
      kind: r.kind,
      accountId: r.accountId,
      toId: r.toAccountId ?? '',
      categoryId,
      amount: r.amount,
      note: r.note ?? '',
      date,
      time,
      toast: 'Terisi dari balasan notifikasi. Cek nominal & wallet.',
    },
  }
}
