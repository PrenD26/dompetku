/* Parser perintah chat — fungsi murni, tanpa jaringan dan tanpa jam.

   Dipakai tiga tempat sekaligus agar tidak ada dua kebenaran:
   - `telegram-webhook` (Deno) dan nanti `whatsapp-webhook`,
   - halaman bantuan di aplikasi (contoh perintah diambil dari sini),
   - `tests/test-chat-parse.mjs` yang menjalankan berkas ini di Node.

   Hasil selalu salah satu dari:
     { type: 'transaction', kind, amount, note, accountId, toAccountId, categoryId }
     { type: 'command', command: 'saldo' | 'batal' | 'bantuan' }
     { type: 'link', token }
     { type: 'error', code, message }

   Aturan yang disengaja:
   - transaksi WAJIB diawali `+` atau `-`; angka telanjang ditolak,
   - nominal boleh `6000`, `6.000`, `6rb`, `6k`, `2jt`, `1,5jt`,
   - nama wallet boleh di posisi mana pun ("-5000 tunai makanan" dan
     "-5000 makanan tunai" sama-sama benar); token wallet dikeluarkan dari
     catatan. Kalau tidak ada, wallet terakhir dipakai (dan pemanggil
     mengatakannya di balasan),
   - nama wallet yang dikenal tetapi tidak ada di akun TIDAK diam-diam
     dialihkan ke wallet lain — lebih baik menolak daripada salah tempat,
   - kategori hanya dipakai kalau namanya muncul utuh di catatan dan cocok
     tunggal; selain itu `null`. */

import { TOKEN_RE } from './token.js'
import { suggestCategory } from './rules.js'

export const MAX_AMOUNT = 1_000_000_000
export const MAX_NOTE = 120

const err = (code, message) => ({ type: 'error', code, message })

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

/* Kata yang terlalu umum untuk dijadikan alias potongan nama wallet
   ("Bank Neo" → "neo", bukan "bank"). */
const GENERIC = new Set(['bank', 'rekening', 'akun', 'wallet', 'dompet', 'kas', 'tabungan'])

/* Merek wallet yang dikenal. Kalau token terakhir menyebut salah satunya
   tetapi akunnya tidak ada, pemakai harus diberi tahu — bukan dicatat ke
   wallet lain. */
const KNOWN = new Set([
  'tunai', 'cash', 'dana', 'gopay', 'ovo', 'shopeepay', 'linkaja', 'sakuku', 'doku',
  'bca', 'bri', 'bni', 'mandiri', 'bsi', 'btn', 'cimb', 'permata', 'danamon', 'ocbc',
  'maybank', 'panin', 'mega', 'btpn', 'jago', 'jenius', 'seabank', 'blu', 'superbank',
  'neo', 'allobank', 'isaku',
])

export function parseAmount(raw) {
  const s = String(raw ?? '').toLowerCase().replace(/^(rp|idr)\.?/, '').replace(/[\s_]/g, '')
  if (!s) return null
  /* Ratusan ribu/ribu memakai titik sebagai pemisah ribuan; desimal memakai
     koma (maks 2 angka, karena rupiah tidak dipakai sampai sen). */
  const m = s.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(rb|ribu|k|jt|juta)?$/)
  if (!m) return null
  const whole = Number(m[1].replace(/\./g, ''))
  const frac = m[2] ? Number('0.' + m[2]) : 0
  const mult = !m[3] ? 1
    : (m[3] === 'rb' || m[3] === 'ribu' || m[3] === 'k') ? 1000
      : 1_000_000
  const value = (whole + frac) * mult
  if (!Number.isFinite(value)) return null
  return Math.round(value)
}

function walletAliases(account) {
  const full = norm(account.name)
  const out = new Set([full])
  const words = String(account.name ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  for (const w of [words[0], words[words.length - 1]]) {
    if (w && w.length >= 4 && !GENERIC.has(w)) out.add(w)
  }
  if (full.startsWith('bank') && full.length > 4) out.add(full.slice(4))
  if (account.kind === 'tunai') for (const a of ['tunai', 'cash', 'dompet']) out.add(a)
  return out
}

/* → { status: 'one', account } | { status: 'many', accounts } | { status: 'none' } */
function matchWallet(text, accounts) {
  const key = norm(text)
  if (!key) return { status: 'none' }
  const hits = accounts.filter((a) => walletAliases(a).has(key))
  if (hits.length === 1) return { status: 'one', account: hits[0] }
  if (hits.length > 1) return { status: 'many', accounts: hits }
  return { status: 'none' }
}

const isKnownBrand = (text) => KNOWN.has(norm(text))

function fallbackAccount(ctx) {
  const live = (ctx.accounts ?? []).filter((a) => !a.archived_at)
  if (!live.length) return null
  const last = ctx.lastAccountId && live.find((a) => a.id === ctx.lastAccountId)
  if (last) return last
  return live.length === 1 ? live[0] : null
}

const walletList = (ctx) =>
  (ctx.accounts ?? []).filter((a) => !a.archived_at).map((a) => a.name).join(', ')

function matchCategory(note, kind, categories) {
  if (!note) return null
  const hay = ' ' + norm(note) + ' '
  const hits = (categories ?? []).filter((c) => {
    if (c.kind !== kind) return false
    const key = norm(c.name)
    return key.length >= 3 && hay.includes(' ' + key + ' ')
  })
  const ids = [...new Set(hits.map((c) => c.id))]
  return ids.length === 1 ? ids[0] : null
}

function cleanNote(words) {
  const note = words.join(' ').replace(/\s+/g, ' ').trim()
    .replace(/^["'“”](.*)["'“”]$/, '$1')
    .trim()
  return note ? note.slice(0, MAX_NOTE).trim() : null
}

/* Pisahkan wallet dari catatan. Wallet boleh disebut di posisi mana pun;
   hanya satu wallet yang boleh tersisa setelah pencocokan. Mengembalikan
   `{ account, words }` (kata wallet sudah dibuang) atau `{ error }`.

   Merek yang dikenal tetapi tidak ada di akun tetap DITOLAK, walaupun ada
   wallet lain di pesan yang sama — lebih baik gagal daripada menebak wallet
   yang salah. Dua alias untuk wallet yang sama ("tunai cash") tetap satu. */
function splitWallet(words, ctx) {
  const accounts = (ctx.accounts ?? []).filter((a) => !a.archived_at)
  const matches = []
  for (let i = 0; i < words.length; i++) {
    const m = matchWallet(words[i], accounts)
    if (m.status === 'many') {
      return {
        error: err('ambiguous_wallet',
          `Ada ${m.accounts.length} wallet cocok dengan "${words[i]}". Tulis nama wallet yang unik.`),
      }
    }
    if (m.status === 'one') matches.push({ index: i, account: m.account })
  }

  const drop = new Set(matches.map((m) => m.index))
  const brand = words.find((w, i) => !drop.has(i) && isKnownBrand(w))
  if (brand) {
    return {
      error: err('wallet_unknown',
        `Wallet "${brand}" belum ada di akun ini. Wallet: ${walletList(ctx)}`),
    }
  }

  const ids = [...new Set(matches.map((m) => m.account.id))]
  if (ids.length > 1) {
    const names = [...new Set(matches.map((m) => m.account.name))]
    return {
      error: err('ambiguous_wallet',
        `Ada beberapa wallet disebut: ${names.join(', ')}. Sebut satu saja.`),
    }
  }

  return {
    account: matches[0]?.account ?? null,
    words: words.filter((_, i) => !drop.has(i)),
  }
}

const HELP_TEXT = [
  'Cara mencatat lewat chat:',
  '+6000 gaji tunai      → pemasukan',
  '-2000 makan dana      → pengeluaran',
  'pindah 50rb tunai>dana → transfer',
  '',
  'Perintah: saldo · batal · bantuan',
  'Nominal: 6000, 6.000, 6rb, 2jt',
].join('\n')

/* `bantuan` dipakai transport untuk membalas tanpa parser. */
export const helpText = HELP_TEXT

function parseEntry(s, ctx) {
  const sign = s[0]
  const kind = sign === '+' ? 'pemasukan' : 'pengeluaran'
  const rest = s.slice(1).trim()
  if (!rest) return err('amount', 'Nominal belum ditulis. Contoh: -2000 makan tunai')

  const words = rest.split(' ')
  const amount = parseAmount(words[0])
  if (amount == null) {
    return err('amount', `Nominal "${words[0]}" tidak terbaca. Contoh: -2000 makan tunai`)
  }
  if (amount === 0) return err('zero', 'Nominal harus lebih dari 0.')
  if (amount > MAX_AMOUNT) return err('too_large', 'Nominal terlalu besar. Maksimal Rp1.000.000.000.')

  let tail = words.slice(1)
  const accounts = (ctx.accounts ?? []).filter((a) => !a.archived_at)
  if (!accounts.length) {
    return err('no_accounts', 'Belum ada wallet di akun ini. Tambahkan wallet dulu di aplikasi.')
  }

  const picked = splitWallet(tail, ctx)
  if (picked.error) return picked.error
  let account = picked.account
  tail = picked.words

  if (!account) {
    account = fallbackAccount(ctx)
    if (!account) {
      return err('wallet_required',
        `Wallet mana? Sebut salah satu di pesan. Contoh: -2000 makan tunai\nWallet: ${walletList(ctx)}`)
    }
  }

  const note = cleanNote(tail)
  return {
    type: 'transaction',
    kind,
    amount,
    note,
    accountId: account.id,
    toAccountId: null,
    /* Nama kategori utuh menang; kalau tidak ada, aturan merchant yang
       dipelajari dari riwayat (`ctx.rules`) mengisi. Keduanya `null` bila
       tidak yakin — kategori kosong lebih baik daripada kategori salah. */
    categoryId: matchCategory(note, kind, ctx.categories)
      ?? suggestCategory(note, kind, ctx.rules) ?? null,
  }
}

function transferError(amount, ctx, detail) {
  return err('transfer_format',
    `${detail ||
      'Format pindah: pindah 50rb tunai>dana'}\nWallet: ${walletList(ctx) || '-'}`)
}

function parseTransfer(s, ctx) {
  const words = s.split(' ')
  const amount = parseAmount(words[1])
  if (amount == null) {
    return err('amount', 'Nominal pindah tidak terbaca. Contoh: pindah 50rb tunai>dana')
  }
  if (amount === 0) return err('zero', 'Nominal harus lebih dari 0.')
  if (amount > MAX_AMOUNT) return err('too_large', 'Nominal terlalu besar. Maksimal Rp1.000.000.000.')

  const accounts = (ctx.accounts ?? []).filter((a) => !a.archived_at)
  if (accounts.length < 2) {
    return err('no_accounts', 'Pindah butuh minimal dua wallet. Tambahkan wallet dulu di aplikasi.')
  }

  const rest = words.slice(2)
  let fromRaw = ''
  let toRaw = ''
  let noteWords = []

  const gt = rest.findIndex((w) => w.includes('>'))
  if (gt >= 0) {
    const [left, right] = rest[gt].split('>')
    if (left && right) {
      fromRaw = left
      toRaw = right
      noteWords = rest.slice(0, gt)
    } else if (!left && !right) {
      fromRaw = rest[gt - 1] ?? ''
      toRaw = rest[gt + 1] ?? ''
      noteWords = rest.slice(0, gt - 1)
    } else if (!left) {
      fromRaw = rest[gt - 1] ?? ''
      toRaw = right
      noteWords = rest.slice(0, gt - 1)
    } else {
      fromRaw = left
      toRaw = rest[gt + 1] ?? ''
      noteWords = rest.slice(0, gt)
    }
  } else {
    const ke = rest.findIndex((w) => /^(ke|to|→)$/i.test(w))
    if (ke < 0) return transferError(amount, ctx, 'Sebutkan wallet asal dan tujuan.')
    const before = rest.slice(0, ke)
    fromRaw = before[before.length - 1] ?? ''
    noteWords = before.slice(0, -1)
    toRaw = rest.slice(ke + 1).join(' ')
  }

  /* "pindah 50rb dari tunai ke dana" — "dari" hanya kata sambung. */
  if (/^(dari|from)$/i.test(noteWords[0] ?? '')) noteWords = noteWords.slice(1)

  if (!fromRaw || !toRaw) return transferError(amount, ctx, 'Wallet asal atau tujuan belum lengkap.')

  const from = matchWallet(fromRaw, accounts)
  if (from.status !== 'one') {
    return err('wallet_unknown',
      `Wallet asal "${fromRaw}" tidak dikenal. Wallet: ${walletList(ctx)}`)
  }
  const to = matchWallet(toRaw, accounts)
  if (to.status !== 'one') {
    return err('wallet_unknown',
      `Wallet tujuan "${toRaw}" tidak dikenal. Wallet: ${walletList(ctx)}`)
  }
  if (from.account.id === to.account.id) {
    return err('same_wallet', 'Wallet asal dan tujuan sama.')
  }

  return {
    type: 'transaction',
    kind: 'transfer',
    amount,
    note: cleanNote(noteWords),
    accountId: from.account.id,
    toAccountId: to.account.id,
    categoryId: null,
  }
}

/* Titik masuk. `ctx`: { accounts, categories, lastAccountId }. */
export function parseChat(text, ctx = {}) {
  const firstLine = String(text ?? '').replace(/\r/g, '').split('\n').find((l) => l.trim()) ?? ''
  let s = firstLine.trim().replace(/\s+/g, ' ')
  if (!s) return err('empty', 'Pesan kosong. Ketik bantuan untuk melihat contoh.')
  /* Papan ketik ponsel kadang mengirim minus tipografis. */
  if (s[0] === '−' || s[0] === '–') s = '-' + s.slice(1)

  const lower = s.toLowerCase()
  if (/^(bantuan|help|\/help|\?)$/.test(lower)) return { type: 'command', command: 'bantuan' }
  if (/^(saldo|cek saldo|sisa saldo|saldo saya)$/.test(lower)) return { type: 'command', command: 'saldo' }
  if (/^(batal|batalkan|undo)$/.test(lower)) return { type: 'command', command: 'batal' }

  const link = lower.match(/^\/(?:start|hubungkan|link)(?:@[a-z0-9_]+)?(?:\s+(.*))?$/)
  if (link) {
    const token = (link[1] ?? '').trim().split(' ')[0].toUpperCase()
    if (!token) return err('token', 'Tautan tidak lengkap. Buka tautannya dari Profil → Catat lewat chat.')
    if (!TOKEN_RE.test(token)) {
      return err('token', 'Tautan tidak valid. Buat tautan baru di Profil → Catat lewat chat.')
    }
    return { type: 'link', token }
  }

  /* Token telanjang: tautan wa.me/<nomor>?text=<TOKEN> mengisi kolom chat
     dengan kode saja, tanpa perintah. Hanya berlaku saat chat belum tertaut;
     `handle.js` yang memutuskan (lihat `bare`). */
  if (TOKEN_RE.test(s.toUpperCase())) return { type: 'link', token: s.toUpperCase(), bare: true }

  if (/^[+-]/.test(s)) return parseEntry(s, ctx)
  if (/^(pindah|transfer)\b/i.test(lower)) return parseTransfer(s, ctx)

  return err('sign',
    'Transaksi harus diawali + atau -. Contoh:\n+6000 gaji tunai\n-2000 makan dana')
}
