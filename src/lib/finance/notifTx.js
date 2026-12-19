/* Usulan transaksi dari notifikasi dompet digital (fitur "Catat dari notifikasi" di Pengaturan, khusus APK).

   Modul ini murni (tanpa DOM/Android) supaya bisa diuji di Node. Masukannya item mentah dari pendengar
   notifikasi: { id, paket, judul, isi, waktu }. Keluarannya usulan yang BELUM disimpan; pengguna selalu
   memeriksa di form Catat dulu. Aturannya sengaja ketat: lebih baik melewatkan notifikasi yang tidak
   dikenali daripada mengusulkan transaksi yang salah (promo, kode OTP, atau notifikasi tanpa nominal dibuang).

   Teks yang sudah dikenali (contoh nyata dari HP):
   - ShopeePay: "Pembayaran sebesar Rp18.020 dengan ShopeePay telah berhasil."
   Tagihan SPayLater ("Pembayaran tagihan SPayLater kamu telah diterima…") tidak memuat nominal, jadi dibuang.
   Menambah dompet lain = tambah paketnya di `SUMBER` (dan di DIPANTAU pada AvaraNotifPendengar.java) lalu tambah tes. */
import { PAKET_BALAS, usulanBalasan } from './notifBalas.js'
import { terapkanCache } from './notifBalasAi.js'


const SUMBER = [
  { cocok: /shopee/i, nama: 'ShopeePay', wallet: /(shopee|spay)/i },
]

const PROMO = /(promo|voucher|diskon|cashback|flash\s?sale|gratis\s?ongkir|koin|hemat|undian|kuis|hadiah|kupon|hingga\s+rp|mulai\s+dari\s+rp|up\s?to|s\/d)/i
const SANDI = /(\botp\b|kode\s+(verifikasi|rahasia)|jangan\s+(berikan|bagikan)|\bpin\b)/i
const BERHASIL = /(berhasil|sukses)/i
const KELUAR = /(pembayaran|membayar|dibayar|pembelian)/i
const MASUK = /(diterima|menerima|dikembalikan|pengembalian\s+dana|refund)/i

/* Jendela waktu untuk menggabungkan notifikasi kembar (aplikasi Shopee dan ShopeePay sama-sama menampilkan
   teks yang sama dalam selisih sekitar satu detik). */
const KEMBAR_MS = 120000
/* Notifikasi lebih tua dari ini dianggap basi dan dibuang. */
const BASI_MS = 3 * 24 * 3600 * 1000

/** "Rp18.020" → 18020; "Rp 1.250.000,50" → 1250000; tanpa nominal → 0. */
export function nominalDari(teks) {
  const m = /Rp\.?\s?(\d[\d.,]*)/i.exec(String(teks ?? ''))
  if (!m) return 0
  let s = m[1].replace(/[.,]+$/, '')
  s = s.replace(/,\d{1,2}$/, '')
  const n = Number(s.replace(/[.,]/g, ''))
  return Number.isFinite(n) ? n : 0
}

const dua = (n) => String(n).padStart(2, '0')
const tanggalLokal = (t) => { const d = new Date(t); return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}` }
const jamLokal = (t) => { const d = new Date(t); return `${dua(d.getHours())}:${dua(d.getMinutes())}` }
const rapi = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const kunciTeks = (it) => rapi(`${it.judul ?? ''} ${it.isi ?? ''}`).toLowerCase()

/** Satu item → { kind, amount, sumber } atau null bila bukan transaksi yang dikenali. */
export function bacaItem(it) {
  const sumber = SUMBER.find((s) => s.cocok.test(it?.paket ?? ''))
  if (!sumber) return null
  const judul = rapi(it.judul)
  const isi = rapi(it.isi)
  const teks = judul && isi && judul !== isi ? `${judul} ${isi}` : judul || isi
  if (!teks || PROMO.test(teks) || SANDI.test(teks) || !BERHASIL.test(teks)) return null
  const amount = nominalDari(teks)
  if (!(amount > 0)) return null
  const keluar = KELUAR.test(teks)
  const masuk = MASUK.test(teks)
  if (keluar === masuk) return null
  return { kind: keluar ? 'pengeluaran' : 'pemasukan', amount, sumber }
}

/**
 * Item mentah → { usulan, buang }.
 * `usulan`: [{ key, ids, kind, amount, date, time, waktu, sumber, prefill }] terbaru dulu; `ids` memuat semua item
 * kembar yang digabung. `buang`: id item yang bukan transaksi/basi, aman ditandai selesai.
 * `accounts` dipakai untuk memilihkan wallet yang namanya cocok (mis. "ShopeePay"); tidak cocok = pengguna memilih.
 * `categories`, `rules`, `lastAccountId` hanya dipakai untuk balasan notifikasi (lihat notifBalas.js).
 * `aiCache` (opsional, dari bacaCache di notifBalasAi.js): balasan yang tidak terbaca parser tetapi sudah dipahami Avara AI.
 */
export function buatUsulan(items, { accounts = [], categories = [], rules, lastAccountId, aiCache, now = Date.now() } = {}) {
  const buang = []
  const lolos = []
  const balasan = []
  for (const it of items || []) {
    if (!it?.id) continue
    /* Balasan notifikasi "Catat cepat": ketikan pengguna, tidak pernah basi dan tidak dibuang diam-diam. */
    if (it.paket === PAKET_BALAS) {
      if (String(it.isi ?? '').trim()) balasan.push(usulanBalasan(it, { accounts, categories, rules, lastAccountId }))
      else buang.push(it.id)
      continue
    }
    const waktu = Number(it.waktu) || 0
    const r = waktu && now - waktu <= BASI_MS ? bacaItem(it) : null
    if (r) lolos.push({ it, waktu, ...r })
    else buang.push(it.id)
  }
  lolos.sort((a, b) => a.waktu - b.waktu)
  const grup = []
  for (const x of lolos) {
    const k = kunciTeks(x.it)
    const g = grup.find((y) => y.k === k && x.waktu - y.waktu <= KEMBAR_MS)
    if (g) g.ids.push(x.it.id)
    else grup.push({ k, ids: [x.it.id], waktu: x.waktu, kind: x.kind, amount: x.amount, sumber: x.sumber })
  }
  const usulan = grup.map((g) => {
    const wallet = accounts.find((a) => g.sumber.wallet.test(a.name ?? ''))
    const date = tanggalLokal(g.waktu)
    const time = jamLokal(g.waktu)
    return {
      key: g.ids[0],
      ids: g.ids,
      kind: g.kind,
      amount: g.amount,
      date,
      time,
      waktu: g.waktu,
      sumber: g.sumber.nama,
      prefill: {
        kind: g.kind,
        amount: g.amount,
        date,
        time,
        note: g.kind === 'pengeluaran' ? `Pembayaran ${g.sumber.nama}` : `Dana masuk ${g.sumber.nama}`,
        ...(wallet ? { accountId: wallet.id } : {}),
        toast: `Diisi dari notifikasi ${g.sumber.nama}. Cek dulu sebelum simpan.`,
      },
    }
  })
  usulan.push(...(aiCache ? terapkanCache(balasan, aiCache, { accounts, lastAccountId }) : balasan))
  usulan.sort((a, b) => b.waktu - a.waktu)
  return { usulan, buang }
}
