/* Helper murni untuk alur impor transaksi — tanpa React. */
import { walletKind } from '../../lib/util/walletLogo'
import { walletKey } from '../../lib/util/walletDraft'
import { remapReconRow } from '../../lib/impor/rekonsiliasi'

export const fmtDay = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Tanpa tanggal'

export const shortDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export const chipCls = 'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold'
/* Kapsul pilihan di kartu cara membaca berkas: terpilih = biru penuh, lainnya = biru lembut. */
export const pickCls = (on) => 'min-h-10 cursor-pointer rounded-full px-3.5 text-[14px] font-bold '
  + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')
/* Pilihan jenis (segmen) di lembar bawah: terpilih = biru penuh, di atas alas biru sangat lembut. */
export const segCls = (on) => 'min-h-12 flex-1 cursor-pointer rounded-xl text-[15px] font-extrabold ' + (on ? 'bg-brand-500 text-white' : 'text-ink')
export const PAGE = 60
export const MODES = [
  ['samakan', 'Samakan ke saldo akhir', 'Saldo awal wallet digeser agar cocok dengan saldo akhir.', 'av-tune'],
  ['awal', 'Isi saldo awal dari berkas', 'Pakai saldo awal dari berkas, tanpa geser ke akhir.', 'av-start'],
  ['tetap', 'Jangan ubah saldo', 'Hanya transaksi ditambahkan; saldo awal wallet tetap.', 'lock'],
]

export const isPicked = (r) =>
  Boolean(
    r.include && !r.pairedInto && r.pair?.source !== 'existing'
    && r.account_id && Number(r.amount) > 0 && r.date
  )

/* Efek satu baris impor terhadap saldo sebuah wallet. Baris berpasangan sudah
   menjadi satu transaksi transfer, jadi arahnya ditentukan sisi wallet-nya. */
export const rowEffect = (r, accountId) => {
  const n = Number(r.amount) || 0
  if (r.pair) {
    if (r.pair.toAccountId === accountId && r.pair.fromAccountId === accountId) return 0
    if (r.pair.toAccountId === accountId) return n
    if (r.pair.fromAccountId === accountId) return -n
    return 0
  }
  return r.kind === 'pemasukan' ? n : -n
}

export const pairOtherId = (r) => {
  const p = r?.pair
  if (!p) return ''
  return p.fromAccountId === r.account_id ? p.toAccountId : p.fromAccountId
}

export const NEW = '__baru__'
export const KIND_TEXT = { bank: 'Bank', ewallet: 'E-wallet' }

/* Wallet yang BELUM ada di database. Id-nya sementara (`baru:…`); wallet dibuat sungguhan saat menyimpan, jadi
   membatalkan impor tidak meninggalkan wallet kosong. Saldo awal 0 itu wajar: pengguna baru memang mulai dari
   nol, dan saldo awal yang sebenarnya dihitung lewat pilihan cara mencocokkan saldo. */
export const makePending = (name, kind) => ({
  id: `baru:${walletKey(name)}`,
  name,
  kind: kind || walletKind(name),
  balance: 0,
  opening_balance: 0,
  pending: true,
})

/* Melepas satu pasangan transfer: pasangannya yang tadi disembunyikan
   (`pairedInto`) dikembalikan ke daftar sebagai baris biasa, dan baris yang
   tadinya menjadi transfer kembali ke arah aslinya (keluar/masuk). */
export const releasePair = (rs, i) => {
  const row = rs[i]
  const partner = row?.pair?.partnerIndex
  const kind = row?.pair
    ? (row.account_id === row.pair.fromAccountId ? 'pengeluaran' : 'pemasukan')
    : row?.kind
  return rs.map((r, j) => {
    if (j === i) return { ...r, pair: null, pairedWith: undefined, kind, include: true }
    if (partner != null && j === partner) {
      return { ...r, pair: null, pairedWith: undefined, pairedInto: undefined, include: !r.duplicate }
    }
    return r
  })
}

/* Setelah wallet baru benar-benar dibuat, id sementaranya diganti id asli di semua baris
   (termasuk pasangan transfer dan sidik rekonsiliasi). */
export const remapRow = (r, map) => remapReconRow(r, map)

export const fileSize = (n) => {
  const b = Number(n) || 0
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(b / 1024))} KB`
}
export const fileType = (name = '') => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || 'berkas').toUpperCase()

/* Langkah membaca berkas. Merapikan dengan Avara AI tidak di sini: berjalan di latar
   sesudah layar periksa terbuka, jadi pengguna tidak menunggu. */
export const READ_STEPS = ['Membaca isi berkas', 'Mengenali bank atau e-wallet', 'Mencari duplikat dan transfer']

/* Fungsi RPC belum ada di database (migrasi belum dijalankan). */
export const rpcMissing = (err) =>
  err?.code === 'PGRST202' || err?.code === '42883' || /impor_transaksi/.test(err?.message || '') && /could not find|does not exist/i.test(err?.message || '')
export const reconRpcMissing = (err) =>
  err?.code === 'PGRST202' || err?.code === '42883' || /simpan_rekonsiliasi/.test(err?.message || '') && /could not find|does not exist/i.test(err?.message || '')
