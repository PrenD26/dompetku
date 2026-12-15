/* Perintah suara untuk Hutang & Piutang ("hutang lewat suara", fase 5).
   Murni (tanpa React/DOM/jaringan) supaya bisa diuji lewat `node tests/test-voice-debt.mjs`.

   Yang dikenali hanya dua niat, dan keduanya berhenti di formulir/lembar yang sudah
   ada — tidak ada yang langsung disimpan:
   - membuat catatan baru  → `DebtForm` terisi (jenis, nama, nominal, wallet);
   - melunasi sebagian/semua → rincian hutang/piutang terbuka dengan lembar
     "Catat pelunasan" terisi nominalnya.

   Nama orang tidak pernah ditebak: pelunasan harus cocok dengan catatan aktif yang
   sudah ada. Bila tidak ada (atau ada lebih dari satu), hasilnya pesan, bukan pilihan
   acak. Ucapan transaksi biasa (`catat pengeluaran ...`) tidak pernah direbut. */

import { findAmount, tokenize } from './voiceCapture.js'
import { fullMatches } from './voicePick.js'
import { owed } from '../finance/debts.js'

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase())

const DEBT = new Set(['hutang', 'utang', 'piutang'])
const PAY = new Set(['bayar', 'bayarin', 'lunasi', 'lunasin', 'lunaskan', 'melunasi', 'setor', 'setorin'])
const FULL_PAY = new Set(['lunasi', 'lunasin', 'lunaskan', 'melunasi'])
const CREATE = new Set([
  'catat', 'catatkan', 'tambah', 'tambahkan', 'tambahin', 'masukkan', 'masukin',
  'input', 'inputkan', 'tulis', 'tuliskan', 'buat', 'buatkan', 'bikin',
])
const BORROW = new Set(['pinjam', 'pinjem', 'minjam'])
const LEND = new Set(['pinjamkan', 'pinjemin', 'minjamin'])
const STRUCT = new Set([
  'aku', 'saya', 'ku', 'dong', 'tolong', 'coba', 'mau', 'bisa', 'baru', 'transaksi',
  'ke', 'dari', 'untuk', 'sama', 'dengan', 'pada', 'di',
  ...DEBT, ...PAY, ...CREATE, ...BORROW, ...LEND,
])

const fail = (error) => ({ kind: 'error', code: 'debt', error })
const typeLabel = (type) => (type === 'piutang' ? 'piutang' : 'hutang')
const nf = new Intl.NumberFormat('id-ID')
const rp = (n) => 'Rp\u00A0' + nf.format(Math.round(Number(n) || 0))

/* Wallet yang disebut utuh. Bila dua nama cocok (BCA dan BCA Digital), yang namanya
   lebih panjang menang; seri berarti ambigu dan dibiarkan ke bawaan form. */
function spokenWallet(raw, accounts) {
  const hits = fullMatches(raw, accounts ?? []).filter((a) => !a.archived_at)
  if (!hits.length) return { id: null, words: new Set() }
  const longest = Math.max(...hits.map((a) => words(a.name).length))
  const top = hits.filter((a) => words(a.name).length === longest)
  return {
    id: top.length === 1 ? top[0].id : null,
    words: new Set(hits.flatMap((a) => words(a.name))),
  }
}

/* Kata yang boleh jadi nama: bukan kata struktural dan bukan bagian nama wallet. */
function pickName(t, from, to, walletWords) {
  return t.slice(from, to).filter((w) => !STRUCT.has(w) && !walletWords.has(w))
}

/* ---------- membuat catatan baru ---------- */

function createFrom(raw, t, ctx, { type, amount, nounAt, verbAt }) {
  const wallet = spokenWallet(raw, ctx.accounts)
  const marker = t.findIndex((w, i) => i > amount.end && (w === 'ke' || w === 'dari' || w === 'untuk'))

  let name = []
  if (marker >= 0) name = pickName(t, marker + 1, t.length, wallet.words)
  else if (verbAt > 0) name = pickName(t, 0, verbAt, wallet.words)
  else name = pickName(t, (nounAt >= 0 ? nounAt : verbAt) + 1, amount.start, wallet.words)
  if (!name.length) name = pickName(t, amount.end, t.length, wallet.words)
  if (!name.length) {
    return fail(`Sebut nama orang atau banknya. Contoh: "catat hutang ${amount.value} ke Budi".`)
  }

  /* Keterangan boleh menyelip antara nominal dan "ke ..." ("... 500 ribu buat motor ke Budi"). */
  const note = marker >= 0
    ? pickName(t, amount.end, marker, wallet.words).join(' ')
    : ''

  return {
    kind: 'debtCreate',
    type,
    contact: title(name.join(' ')),
    amount: amount.value,
    walletId: wallet.id,
    note: note ? title(note) : '',
  }
}

/* Nama lengkap dicocokkan utuh; bila tak ada, satu kata nama yang disebut utuh
   masih boleh ("Budi" untuk "Budi Santoso"). Bila beberapa catatan ikut cocok,
   pemanggil menolak alih-alih memilih salah satu. */
function matchesByName(raw, items) {
  const full = fullMatches(raw, items)
  if (full.length) return full
  const tw = words(raw)
  return items.filter((it) => words(it.name).some((w) => w.length >= 3 && tw.includes(w)))
}

/* ---------- melunasi ---------- */

function payFrom(raw, t, ctx, { noun, amount, payAt }) {
  const type = noun === 'piutang' ? 'piutang' : noun === 'hutang' || noun === 'utang' ? 'hutang' : null
  const open = (ctx.debts ?? []).filter((d) => d.status !== 'paid' && Number(d.remaining) > 0)
  const named = open.map((d) => ({ ...d, name: d.contact_name }))
  let cands = matchesByName(raw, named)
  if (type) cands = cands.filter((d) => d.type === type)

  const label = type ? typeLabel(type) : 'hutang atau piutang'
  if (!cands.length) return fail(`Tidak ada ${label} aktif dengan nama itu.`)
  if (cands.length > 1) {
    return fail(`Ada ${cands.length} ${label} aktif dengan nama itu. Sebut jenisnya atau lunasi dari halaman Hutang & Piutang.`)
  }

  const debt = cands[0]
  const remaining = owed(debt)
  let value = amount?.value
  if (value == null) {
    if (!FULL_PAY.has(t[payAt])) return fail('Sebut nominalnya, misalnya "bayar hutang Budi 200 ribu".')
    value = remaining
  }
  if (value > remaining) {
    return fail(`Nominal melebihi sisa ${typeLabel(debt.type)} (${rp(remaining)}).`)
  }

  return {
    kind: 'debtPay',
    debt,
    amount: value,
    walletId: spokenWallet(raw, ctx.accounts).id,
  }
}

/* ---------- niat ---------- */

export function parseDebtVoice(text, ctx = {}) {
  const raw = String(text ?? '').trim()
  const t = tokenize(raw)
  if (!t.length) return null
  /* "catat pengeluaran bayar hutang ..." tetap transaksi biasa, bukan pelunasan. */
  if (t.includes('pengeluaran') || t.includes('pemasukan')) return null

  const nounAt = t.findIndex((w) => DEBT.has(w))
  const noun = nounAt >= 0 ? t[nounAt] : null
  const payAt = t.findIndex((w) => PAY.has(w))
  const lendAt = t.findIndex((w) => LEND.has(w))
  const borrowAt = t.findIndex((w) => BORROW.has(w))
  const createAt = t.findIndex((w) => CREATE.has(w))

  if (!noun && payAt < 0 && lendAt < 0 && borrowAt < 0) return null
  const amount = findAmount(t)

  if (payAt >= 0) {
    if (!noun && !(ctx.debts ?? []).length) return null
    return payFrom(raw, t, ctx, { noun, amount, payAt })
  }

  const type = noun === 'piutang' ? 'piutang'
    : noun ? 'hutang'
      : lendAt >= 0 ? 'piutang'
        : borrowAt >= 0
          ? (t.slice(0, borrowAt).some((w) => w === 'aku' || w === 'saya') || t.includes('dari') ? 'hutang' : borrowAt > 0 ? 'piutang' : 'hutang')
          : null
  if (!type) return null
  if (!amount) {
    return fail(`Sebut nominalnya. Contoh: "catat ${type === 'piutang' ? 'piutang' : 'hutang'} 500 ribu ke Budi".`)
  }

  return createFrom(raw, t, ctx, {
    type,
    amount,
    nounAt,
    verbAt: lendAt >= 0 ? lendAt : borrowAt >= 0 ? borrowAt : Math.max(createAt, 0),
  })
}
