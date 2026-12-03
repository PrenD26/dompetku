/* Balasan bot — teks, bukan "OK".

   Setiap catatan yang berhasil selalu menggemakan tafsirnya (jenis, nominal,
   catatan, wallet, sisa saldo) supaya kesalahan langsung terlihat dan bisa
   dibatalkan. Ini jaring pengaman utama, bukan kehebatan parser. */

import { helpText } from './parse.js'

const nf = new Intl.NumberFormat('id-ID')

export const rupiah = (n) => 'Rp' + nf.format(Math.round(Number(n) || 0))

const plus = (kind, amount) => (kind === 'pemasukan' ? '+' : '−') + rupiah(amount)
const quoted = (note) => (note ? ` "${note}"` : '')

export function transactionReply(tx, { accountName, toName, balance, toBalance } = {}) {
  const lines = []
  if (tx.kind === 'transfer') {
    lines.push(`Pindah ${rupiah(tx.amount)}${quoted(tx.note)}`)
    lines.push(`${accountName} → ${toName}`)
    const rest = []
    if (Number.isFinite(balance)) rest.push(`${accountName} ${rupiah(balance)}`)
    if (Number.isFinite(toBalance)) rest.push(`${toName} ${rupiah(toBalance)}`)
    if (rest.length) lines.push('Sisa ' + rest.join(' · '))
  } else {
    lines.push(`Tercatat: ${plus(tx.kind, tx.amount)}${quoted(tx.note)} · ${accountName}`)
    if (Number.isFinite(balance)) lines.push(`Sisa ${accountName} ${rupiah(balance)}`)
  }
  lines.push('Ketik "batal" kalau salah.')
  return lines.join('\n')
}

export function errorReply(error) {
  return error.message
}

export const helpReply = () => helpText

export const notLinkedReply = () =>
  'Chat ini belum terhubung ke akun Avara.\n'
  + 'Buka Avara → Profil → Aplikasi → Catat lewat chat, lalu tekan Hubungkan Telegram.'

export const invalidTokenReply = () =>
  'Tautan tidak valid atau sudah kedaluwarsa.\n'
  + 'Buat tautan baru di Avara → Profil → Aplikasi → Catat lewat chat.'

export const linkSuccessReply = () =>
  'Terhubung ke Avara.\n'
  + 'Coba: -2000 makan tunai\n'
  + 'Ketik bantuan untuk melihat semua perintah.'

export const alreadyLinkedReply = () =>
  'Chat ini sudah terhubung ke Avara, jadi kode tautan tidak dipakai lagi.\n'
  + 'Ketik bantuan untuk melihat perintah.'

export const rateLimitReply = () =>
  'Pesan terlalu sering. Tunggu sebentar, lalu coba lagi.\n'
  + 'Batas 30 pesan per jam.'

export const genericErrorReply = () =>
  'Maaf, catatan ini gagal disimpan. Coba sekali lagi sebentar lagi.'

export const cancelEmptyReply = () =>
  'Tidak ada catatan dari bot dalam 10 menit terakhir.'

export function cancelReply(tx, accountName) {
  const what = tx.kind === 'transfer'
    ? `pindah ${rupiah(tx.amount)}`
    : `${plus(tx.kind, tx.amount)}${quoted(tx.note)}`
  return `Dibatalkan: ${what}${accountName ? ` · ${accountName}` : ''}`
}

export function saldoReply(rows, total) {
  if (!rows.length) return 'Belum ada wallet di akun ini.'
  const lines = ['Saldo Avara']
  const shown = rows.slice(0, 20)
  for (const r of shown) lines.push(`${r.name} ${rupiah(r.balance)}`)
  if (rows.length > shown.length) lines.push(`… dan ${rows.length - shown.length} wallet lain`)
  lines.push(`Total ${rupiah(total)}`)
  return lines.join('\n')
}
