/* Pertanyaan suara: ucapan seperti "berapa saldo BCA" atau "sisa anggaran makan
   berapa" dijawab dari data yang SUDAH ada di HP, bukan dibuka sebagai pencarian.

   Murni (tanpa React/DOM/jaringan), jadi bisa diuji lewat
   `node tests/test-voice-ask.mjs`. Siklus memakai `cycleFor` yang sama dengan
   kartu Anggaran, supaya "bulan ini" berarti siklus gajian pengguna, bukan
   selalu tanggal 1-akhir bulan.

   `askVoice` mengembalikan null bila ucapan bukan pertanyaan yang dikenal;
   pemanggil meneruskannya ke `parseVoice` (catat) atau panel Cari seperti biasa.
   Nama yang ambigu/tidak terbaca mengembalikan `kind: 'clarify'` berisi chip
   pilihan; tiap chip sudah membawa jawabannya sendiri, jadi tidak perlu
   menebak ulang. Perintah ubah/hapus hanya MENYIAPKAN aksi (`editTx` membuka
   form berisi perubahan, `deleteTx` meminta konfirmasi); penyimpanan dan
   penghapusan tetap dilakukan pemanggil lewat jalur yang sudah ada.

   Berkas ini hanya pengarah (`askVoice` dan `answerVoice`); jawaban per topik ada di:
   - voiceDasar.js     format rupiah, kata, label hari, hitung pengeluaran, klarifikasi
   - voicePeriode.js   "bulan ini", "bulan kemarin", tanggal menjadi periode
   - voiceSaldo.js     saldo wallet dan peringkatnya
   - voiceLaporan.js   terbesar, per kategori/wallet, arus, tren, perbandingan
   - voiceAnggaran.js  sisa anggaran
   - voiceTx.js        mencari dan menyebut transaksi
   - voiceTxUbah.js    perintah ubah/hapus transaksi
   - voiceKekayaan.js  kekayaan, hutang/piutang, target, tagihan berulang
   - voicePerintah.js  perintah buat kategori/wallet/anggaran
   - voiceLanjut.js    pertanyaan lanjutan dan chip saran
   - voiceBebas.js     pertanyaan bebas (terbesar, rata-rata, jumlah, total) */

import { buildStatus } from '../finance/insights.js'
import { cycleFor } from '../finance/budget.js'
import { normalizeAsk } from './voiceNorm.js'
import { rp, say, words } from './voiceDasar.js'
import {
  COMMAND, NEW_BUDGET, NEW_CATEGORY, NEW_WALLET, parseBudgetSpec, parseCategoryName,
  parseWalletName,
} from './voicePerintah.js'
import { balanceAnswer, WALLET_KIND } from './voiceSaldo.js'
import { followSpec, followText } from './voiceLanjut.js'
import { simulasi, simulasiSpec } from '../finance/simulasi.js'
import { txCommand } from './voiceTxUbah.js'
import { kategoriMassal, kategoriMassalSpec } from './voiceKategoriMassal.js'
import {
  categoryBreakdown, compareAnswer, expenseAnswer, flowAnswer, largestAnswer, trendAnswer,
  walletBreakdown,
} from './voiceLaporan.js'
import { budgetAnswer } from './voiceAnggaran.js'
import { debtAnswer, goalAnswer, recurringAnswer, wealthAnswer, WORD_ASSET } from './voiceKekayaan.js'
import { freeQuery, Q_AVG, Q_TX } from './voiceBebas.js'
import { txAnswer } from './voiceTx.js'
export { rp, say, words, dayLabel, vocabOf } from './voiceDasar.js'
export { periodFor } from './voicePeriode.js'
export { followChips } from './voiceLanjut.js'

const lower = (s) => String(s ?? '').toLowerCase()
/**
 * Ucapan → jawaban ringkas, `{ kind: 'clarify', … }`,
 * `{ kind: 'newCategory' | 'newWallet' | 'newBudget', … }`,
 * atau null bila bukan pertanyaan/perintah buat yang dikenal.
 * Perintah buat membuka form (bukan pencarian mentah atas ucapan).
 * `ctx`: { accounts, categories, txs, budgets, payday, debts, goals, recurring,
 *          investments, trades, gtx, balances }
 * `now` hanya dipakai untuk menentukan siklus berjalan.
 * `prev` = `answer.follow` jawaban sebelumnya, untuk pertanyaan lanjutan.
 */
export function askVoice(text, ctx = {}, now = new Date(), prev = null) {
  /* "transaksiku", "terbesarku", "ke bulan lalu", "transaksih": ejaan lisan dirapikan dulu supaya tidak
     dibaca sebagai kata kunci. Kata milik pengguna (wallet, kategori, catatan) tidak pernah diubah. */
  const keep = new Set()
  for (const x of [...(ctx.accounts ?? []), ...(ctx.categories ?? [])]) for (const w of words(x.name)) keep.add(w)
  for (const t of ctx.txs ?? []) for (const w of words(t.note)) keep.add(w)
  const fixed = normalizeAsk(text, { keep })
  const a = answerVoice(fixed, ctx, now, prev)
  return a && fixed && fixed !== String(text ?? '').trim() ? { ...a, understood: a.understood ?? fixed } : a
}
function answerVoice(raw, ctx, now, prev) {
  if (!raw) return null
  const low = lower(raw)

  const makeCat = NEW_CATEGORY.exec(low)
  if (makeCat) {
    const parsed = parseCategoryName(makeCat[1])
    if (parsed) {
      const kindLabel = parsed.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'
      return {
        kind: 'newCategory',
        title: 'Kategori baru',
        value: parsed.name,
        detail: `Jenis: ${kindLabel}`,
        speak: `Buat kategori ${kindLabel} ${parsed.name}`,
        name: parsed.name,
        categoryKind: parsed.kind,
      }
    }
  }

  const makeWallet = NEW_WALLET.exec(low)
  if (makeWallet) {
    const parsed = parseWalletName(makeWallet[1])
    if (parsed) {
      return {
        kind: 'newWallet',
        title: 'Wallet baru',
        value: parsed.name,
        detail: parsed.kind ? `Jenis: ${WALLET_KIND[parsed.kind] ?? parsed.kind}` : 'Buka formulir wallet dengan nama ini?',
        speak: `Buat wallet ${parsed.name}`,
        name: parsed.name,
        walletKind: parsed.kind,
      }
    }
  }

  const makeBudget = NEW_BUDGET.exec(low)
  if (makeBudget) {
    const parsed = parseBudgetSpec(makeBudget[1])
    if (parsed) {
      return {
        kind: 'newBudget',
        title: 'Anggaran baru',
        value: parsed.amount != null ? `${parsed.name} · ${rp(parsed.amount)}` : parsed.name,
        detail: 'Buka formulir anggaran dengan isian ini?',
        speak: parsed.amount != null
          ? `Anggaran ${parsed.name} ${say(parsed.amount)}`
          : `Buat anggaran ${parsed.name}`,
        name: parsed.name,
        amount: parsed.amount,
      }
    }
  }

  /* "aman gak kalau beli … 600rb": pertanyaan, jadi dijawab sebelum sempat dibaca sebagai catatan. */
  const beli = ctx.simulasi && simulasiSpec(raw)
  if (beli) {
    const s = simulasi({ amount: beli.amount, ...ctx.simulasi })
    const fmt = ctx.simulasi.fmt ?? ((n) => 'Rp ' + n.toLocaleString('id-ID'))
    const detail = [
      s.detail,
      s.jatah && `Jatah harian ${fmt(s.jatah.before)} jadi ${fmt(s.jatah.after)}.`,
      s.akhir && `Perkiraan akhir siklus ${fmt(s.akhir.after)}.`,
    ].filter(Boolean).join(' ')
    return { title: `Beli ${beli.name || 'ini'} ${fmt(s.amount)}`, value: s.title, detail, speak: `${s.title}. ${s.detail}` }
  }

  /* "pindahkan semua gojek ke transportasi" diawali kata perintah, jadi harus dikenali SEBELUM `COMMAND`. */
  const massal = kategoriMassalSpec(raw)
  if (massal) {
    const hari = now instanceof Date && !Number.isNaN(now.getTime())
      ? now.toLocaleDateString('en-CA')
      : new Date().toLocaleDateString('en-CA')
    return kategoriMassal(massal, {
      accounts: (ctx.accounts ?? []).filter((a) => !a.archived_at),
      categories: ctx.categories ?? [],
      txs: ctx.txs ?? [],
    }, hari)
  }

  if (COMMAND.test(low)) return null
  const n = ' ' + words(raw).join(' ') + ' '
  if (!n.trim()) return null

  const today = now instanceof Date && !Number.isNaN(now.getTime())
    ? now.toLocaleDateString('en-CA')
    : new Date().toLocaleDateString('en-CA')
  if (prev) {
    const synth = followText(prev, followSpec(raw, today))
    if (synth) {
      /* Kalimat lanjutan dijawab sebagai kalimat utuhnya; tampilkan kalimat utuh itu supaya jelas yang dimaksud. */
      const a = askVoice(synth, ctx, now, null)
      return a ? { ...a, understood: synth } : a
    }
  }
  const cycle = cycleFor(ctx.payday, now)
  const data = {
    accounts: (ctx.accounts ?? []).filter((a) => !a.archived_at),
    categories: ctx.categories ?? [],
    txs: ctx.txs ?? [],
    budgets: ctx.budgets ?? [],
    debts: ctx.debts ?? [],
    goals: ctx.goals ?? [],
    recurring: ctx.recurring ?? [],
    investments: ctx.investments ?? [],
    trades: ctx.trades ?? [],
    gtx: ctx.gtx ?? [],
    balances: ctx.balances ?? {},
    payday: ctx.payday,
    cycle,
  }

  const command = txCommand(raw, data, today)
  if (command) return command

  const incomeWord = /(pemasukan|pendapatan|income)/.test(n)
  const expenseWord = /(pengeluaran|belanja|spending)/.test(n)
  if (/(tren|trend|per bulan|tiap bulan|bulanan)/.test(n) && (incomeWord || expenseWord) && !(incomeWord && expenseWord))
    return trendAnswer(raw, n, data, today)
  if (incomeWord && expenseWord) return flowAnswer(raw, n, data, today)
  if (/banding/.test(n) && /(bulan|siklus)/.test(n)) return compareAnswer(data)
  if (/(anggaran|budget)/.test(n)) return budgetAnswer(raw, data)
  /* "Aku boros nggak" dijawab vonis yang sama dengan panel Saran, bukan daftar angka. */
  if (/(^| )(boros|hemat|pemborosan)( |$)/.test(n)
      || /(keuangan|finansial)(ku|mu|nya)?( |$).*(aman|sehat|gimana|bagaimana)/.test(n)) {
    const st = buildStatus({
      txs: data.txs,
      budgets: data.budgets,
      categories: data.categories,
      balances: data.balances,
      cycle: data.cycle,
      paydayDay: data.payday,
    }, now)
    if (st) {
      const detail = [st.body, st.detail].filter(Boolean).join(' ')
      return {
        title: 'Kondisi keuangan',
        value: st.title,
        detail,
        speak: `${st.title}. ${detail}`,
        follow: { type: 'insight' },
      }
    }
  }
  if (/(^| )saldo( |$)/.test(n)) return balanceAnswer(raw, n, data)
  if (/(^| )(kekayaan|net worth|networth|aset|kaya)( |$)/.test(n)) return wealthAnswer(n, data)
  if (WORD_ASSET.test(n) && /(nilai|total|berapa|untung|rugi|aset|kekayaan)/.test(n))
    return wealthAnswer(n, data)
  const debt = debtAnswer(raw, n, data, today)
  if (debt) return debt
  const goal = goalAnswer(n, data)
  if (goal) return goal
  const recurring = recurringAnswer(n, data)
  if (recurring) return recurring
  /* Rata-rata sebelum txAnswer: "rata" bukan kata kunci catatan. */
  if (Q_AVG.test(n) && Q_TX.test(n)) {
    const avg = freeQuery(raw, data, today)
    if (avg) return avg
  }
  const tx = txAnswer(raw, n, data, today)
  if (tx) return tx
  const wallet = walletBreakdown(raw, n, data, today)
  if (wallet) return wallet
  const cat = categoryBreakdown(raw, n, data, today)
  if (cat) return cat
  if (/(kategori|pengeluaran|belanja)/.test(n) && /(terbesar|paling besar|paling banyak|tertinggi)/.test(n))
    return largestAnswer(raw, n, data, today)
  if (/(pengeluaran|belanja|pemasukan|pendapatan|income)/.test(n) && /(berapa|total|jumlah)/.test(n))
    return expenseAnswer(raw, n, data, today)
  return freeQuery(raw, data, today)
}
