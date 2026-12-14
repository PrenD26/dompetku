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
export const nextKind = (kind) => NEXT[kind] ?? 'ewallet'

/** Tagihan tiap wallet paylater yang masih berutang: [{ id, name, kind, amount }], terbesar dulu. */
export function paylaterRows(accounts = []) {
  return (accounts || [])
    .filter((a) => tagihanOf(a) > 0)
    .map((a) => ({ id: a.id, name: a.name, kind: a.kind, amount: tagihanOf(a) }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'id'))
}

/** Nama yang menandakan paylater atau kartu kredit ("SPayLater", "GoPay Later", "Kredivo", "BCA Kartu Kredit"). */
const NAME_KEYS = ['paylater', 'kredivo', 'akulaku', 'atome', 'kartukredit', 'creditcard']
export function isPaylaterName(name) {
  const key = String(name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  return NAME_KEYS.some((k) => key.includes(k))
}
