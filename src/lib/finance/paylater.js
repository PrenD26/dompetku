/* Paylater dan kartu kredit: belanja dulu, bayar nanti.

   Pembukuannya SENGAJA tidak berubah: wallet paylater tetap satu baris di `accounts`, pengeluaran
   membuat saldonya minus, dan transfer masuk (bayar tagihan) mengembalikannya ke nol. Yang
   dibedakan di sini hanya cara membaca angkanya:

   - saldo minus di wallet paylater = TAGIHAN, bukan uang yang hilang;
   - tagihan tidak ikut "saldo" (uang yang bisa dipakai), tetapi mengurangi Total Kekayaan, jadi
     Kekayaan Bersih sama persis dengan sebelumnya (saldo minus dulu ikut terjumlah di sana);
   - pengeluaran lewat paylater tetap pengeluaran pada tanggal belanja (anggaran dan kategori
     akurat); membayar tagihannya adalah TRANSFER, bukan pengeluaran;
   - paylater tidak pernah "saldo tidak cukup" (limit tidak dicatat) dan tidak dipakai sebagai
     sumber dana investasi, hutang, atau tabungan bersama.

   Saldo plus di wallet paylater (kelebihan bayar) dianggap uang biasa dan ikut `cashTotal`.

   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-paylater.mjs`. */

import { occurrence } from './recurring.js'
import { rupiah } from '../util/format.js'

export const PAYLATER = 'paylater'

const num = (v) => Number(v) || 0

/** Wallet ini paylater/kartu kredit? */
export const isPaylater = (a) => a?.kind === PAYLATER

/** Tagihan berjalan satu wallet: saldo minusnya, atau 0 (bukan paylater, atau tidak minus). */
export const tagihanOf = (a) => (isPaylater(a) ? Math.max(0, -num(a.balance)) : 0)

/** Jumlah tagihan semua wallet paylater. */
export const paylaterBill = (accounts = []) => (accounts || []).reduce((s, a) => s + tagihanOf(a), 0)

/** Uang yang dipegang: jumlah saldo semua wallet, tanpa tagihan paylater. */
export const cashTotal = (accounts = []) => (accounts || []).reduce(
  (s, a) => s + (isPaylater(a) ? Math.max(0, num(a.balance)) : num(a.balance)), 0,
)

/** Wallet yang boleh jadi sumber/tujuan uang sungguhan (tanpa paylater). */
export const cashAccounts = (accounts = []) => (accounts || []).filter((a) => !isPaylater(a))

/** Angka yang ditampilkan di kartu dan daftar: tagihan (positif) untuk paylater, saldo untuk lainnya. */
export const shownAmount = (a) => (isPaylater(a) ? -num(a?.balance) : num(a?.balance))

/** Kata di atas angka itu: "Tagihan" untuk paylater, "Saldo" untuk lainnya. */
export const amountLabel = (a) => (isPaylater(a) ? 'Tagihan' : 'Saldo')

/** Saldo wallet kurang dari `need`? Paylater tidak pernah kurang: batasnya limit, yang tidak dicatat. */
export const kurangSaldo = (wallet, need) => Boolean(wallet) && !isPaylater(wallet) && num(need) > num(wallet.balance)

/** Saldo awal yang disimpan: untuk paylater yang diisi pengguna adalah tagihannya, jadi disimpan minus. */
export const openingOf = (kind, amount) => (kind === PAYLATER ? -Math.abs(num(amount)) : num(amount))

/** Transfer ke paylater dari wallet biasa = membayar tagihan (bukan pengeluaran). */
export const isBayarTagihan = (from, to) => Boolean(to) && isPaylater(to) && !isPaylater(from)

/** Ketukan di label jenis (form Tambah wallet): bank → e-wallet → paylater → bank. Tunai jadi e-wallet, seperti dulu. */
const NEXT = { bank: 'ewallet', ewallet: PAYLATER, [PAYLATER]: 'bank', tunai: 'ewallet' }
/** Wallet yang masih berisi uang (saldo positif) tidak cocok dijadikan Paylater: saldonya akan terbaca sebagai tagihan minus. */
export function bisaJadiPaylater(wallet, fmt = rupiah) {
  const saldo = num(wallet?.balance)
  if (saldo > 0) {
    return { ok: false, reason: `Saldo ${wallet?.name ?? 'wallet'} masih ${fmt(saldo)}. Pindahkan dulu; Paylater untuk wallet yang saldonya nol atau minus.` }
  }
  return { ok: true, reason: '' }
}

export const nextKind = (kind) => NEXT[kind] ?? 'ewallet'

/* ---- Tanggal tagihan dan limit (fase 2) ----
   Semua opsional. `tagihan_tempo` mengaktifkan jadwal bayar di prakiraan arus kas; `tagihan_cetak` membuat jadwal itu
   memisahkan belanja sebelum dan sesudah tanggal cetak; `limit_kredit` hanya untuk menampilkan sisa limit. */

/** Tanggal dalam bulan (1-31) dari isian pengguna; selain itu null (kosong = tidak diatur). */
export const dayOk = (v) => {
  if (v === '' || v == null) return null
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n >= 1 && n <= 31 ? n : null
}

/** Limit kredit wallet; 0 bila tidak diisi. */
export const limitOf = (a) => Math.max(0, num(a?.limit_kredit))

/** Sisa limit = limit dikurangi tagihan berjalan; null bila limit tidak diisi atau bukan paylater. */
export const sisaLimit = (a) => (isPaylater(a) && limitOf(a) > 0 ? Math.max(0, limitOf(a) - tagihanOf(a)) : null)

/** Tagihan tiap wallet paylater yang masih berutang: [{ id, name, kind, amount, tempo, sisa, sub }], terbesar dulu.
 *  `fmt` memformat angka di `sub` (pemanggil yang menyamarkan angka memberi fungsinya sendiri). */
export function paylaterRows(accounts = [], fmt = rupiah) {
  return (accounts || [])
    .filter((a) => tagihanOf(a) > 0)
    .map((a) => {
      const tempo = dayOk(a.tagihan_tempo)
      const sisa = sisaLimit(a)
      const sub = ['Belum dibayar', tempo && `Jatuh tempo tgl ${tempo}`, sisa != null && `Sisa limit ${fmt(sisa)}`].filter(Boolean).join(' \u00B7 ')
      return { id: a.id, name: a.name, kind: a.kind, amount: tagihanOf(a), tempo, sisa, sub }
    })
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'id'))
}

const parseDay = (s) => new Date(s + 'T00:00:00')
const ymd = (d) => d.toLocaleDateString('en-CA')
const dayBefore = (s) => { const d = parseDay(s); d.setDate(d.getDate() - 1); return ymd(d) }
const diff = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000)

/* Tanggal `day` terakhir yang jatuh pada atau sebelum `ref`, dan yang pertama pada atau sesudahnya.
   Tanggal 29-31 menyesuaikan bulan pendek lewat `occurrence`. */
function lastOn(day, ref) {
  const [y, m] = ref.split('-').map(Number)
  const o = occurrence(y, m - 1, day)
  return o <= ref ? o : occurrence(y, m - 2, day)
}
function nextOn(day, ref) {
  const [y, m] = ref.split('-').map(Number)
  const o = occurrence(y, m - 1, day)
  return o >= ref ? o : occurrence(y, m, day)
}

/* Tagihan paylater yang akan dibayar: [{ id, name, date, days, amount }], paling dekat dulu.

   Satu tagihan per wallet: jatuh tempo berikutnya (hari ini termasuk). Jumlahnya:
   - tanpa `tagihan_cetak`: seluruh tagihan berjalan;
   - dengan `tagihan_cetak`: tagihan pada tanggal cetak terakhir sebelum jatuh tempo itu. Bila tanggal cetaknya
     sudah lewat, belanja sesudah tanggal itu masuk tagihan berikutnya, jadi dikurangkan:
       jumlah = tagihan berjalan - belanja wallet ini sesudah tanggal cetak.
     Pembayaran sebelumnya sudah ada di tagihan berjalan (saldo), jadi otomatis ikut mengurangi.
   Wallet tanpa `tagihan_tempo`, atau yang tagihannya nol, tidak muncul. Murni: `today` = 'YYYY-MM-DD'. */
export function paylaterDue(accounts = [], txs = [], today) {
  if (!today) return []
  const out = []
  for (const a of accounts || []) {
    const bill = tagihanOf(a)
    const tempo = dayOk(a.tagihan_tempo)
    if (!(bill > 0) || !tempo) continue
    const date = nextOn(tempo, today)
    const cetak = dayOk(a.tagihan_cetak)
    let amount = bill
    if (cetak) {
      const stmt = lastOn(cetak, dayBefore(date))
      if (stmt <= today) {
        let after = 0
        for (const t of txs || []) {
          if (t.account_id === a.id && t.kind === 'pengeluaran' && t.occurred_on > stmt) after += num(t.amount)
        }
        amount = Math.max(0, bill - after)
      }
    }
    if (amount > 0) out.push({ id: a.id, name: a.name, date, days: diff(today, date), amount: Math.round(amount) })
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || y.amount - x.amount)
}

/** Nama yang menandakan paylater atau kartu kredit ("SPayLater", "GoPay Later", "Kredivo", "BCA Kartu Kredit"). */
const NAME_KEYS = ['paylater', 'kredivo', 'akulaku', 'atome', 'kartukredit', 'creditcard']
export function isPaylaterName(name) {
  const key = String(name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  return NAME_KEYS.some((k) => key.includes(k))
}
