/* Pertanyaan suara: pindahkan kategori banyak transaksi sekaligus.
   "pindahkan semua gojek ke transportasi", "ubah semua transaksi kopi jadi makanan".

   Kata "semua" WAJIB ada, supaya "ubah kategori kopi terakhir jadi makanan" tetap jadi perintah satu transaksi
   (`voiceTxUbah.js`). Perintah ini hanya menyiapkan aksi: jawabannya `bulkCategory` meminta konfirmasi, lalu
   pemanggil memakai jalur ubah-kategori-massal yang sama dengan Riwayat (lengkap dengan Urungkan). Hanya
   transaksi sejenis dengan kategori tujuan yang dipindah; transfer, kategori sistem, dan yang sudah di kategori
   tujuan dilewati. */
import { merchantKey } from '../finance/rules.js'
import { clarify, words } from './voiceDasar.js'
import { fullMatches, nearCandidates } from './voicePick.js'
import { txMatches } from './voiceTxUbah.js'

const VERB = /\b(pindah|pindahkan|pindahin|ubah|ubahlah|ganti|gantikan|masukkan|masukin|jadikan|ubahin)\b/
const SEMUA = /\b(semua|seluruh|semuanya)\b/
const SPLIT = /\b(?:ke|jadi|menjadi)\b/
/* Perintah untuk bidang lain bukan urusan kategori. */
const LAIN = /\b(dompet|wallet|rekening|akun|nominal|jumlah|tanggal|tgl|catatan|keterangan|memo|harga)\b/
const DROP = new Set([
  'semua', 'seluruh', 'semuanya', 'transaksi', 'transaksinya', 'kategori', 'kategorinya', 'yang', 'tolong', 'coba',
  'dong', 'ya', 'nih', 'deh', 'sih', 'aja', 'saja', 'nya', 'dari', 'di', 'untuk', 'tentang', 'bernama', 'berisi',
  'pindah', 'pindahkan', 'pindahin', 'ubah', 'ubahlah', 'ubahin', 'ganti', 'gantikan', 'masukkan', 'masukin', 'jadikan',
])

/** Kerangka perintah (tanpa data): { target, value } atau null bila bukan perintah pindah kategori massal. */
export function kategoriMassalSpec(raw) {
  const n = ' ' + words(raw).join(' ') + ' '
  if (!SEMUA.test(n) || !VERB.test(n) || LAIN.test(n)) return null
  const m = SPLIT.exec(raw)
  if (!m) return null
  const before = raw.slice(0, m.index)
  const value = raw.slice(m.index + m[0].length).replace(/^\s*(?:kategori)\s+/i, '').trim()
  if (!value) return null
  const target = words(before).filter((t) => !DROP.has(t)).join(' ')
  return { target, value }
}

function jawab(rows, cat, target, data, skipped) {
  const n = rows.length
  const bisaAturan = Boolean(merchantKey(target))
  return {
    kind: 'bulkCategory',
    title: 'Pindahkan kategori?',
    value: `${n} transaksi`,
    detail: `“${target}” → ${cat.name}.${skipped ? ` ${skipped} lainnya dilewati (sudah di kategori itu atau beda jenis).` : ''} Bisa diurungkan.`,
    speak: `Pindahkan ${n} transaksi ${target} ke ${cat.name}?`,
    rows,
    categoryId: cat.id,
    catKind: cat.kind,
    keyword: target,
    options: [
      { id: 'pindah', label: 'Pindahkan' },
      ...(bisaAturan ? [{ id: 'pindah_aturan', label: 'Pindahkan dan buat aturan' }] : []),
      { id: 'batal', label: 'Batal' },
    ],
  }
}

/** Jawaban untuk `spec`; `data` = { accounts, categories, txs }. */
export function kategoriMassal(spec, data, today) {
  const title = 'Pindahkan kategori'
  if (!spec.target) {
    return {
      title,
      value: 'Sebutkan transaksinya',
      detail: 'Contoh: "pindahkan semua gojek ke transportasi".',
      speak: 'Transaksi apa yang mau dipindah?',
    }
  }
  const pool = (data.categories ?? []).filter((c) => !c.sistem && !c.archived_at)
  const sistem = new Set((data.categories ?? []).filter((c) => c.sistem).map((c) => String(c.id)))
  const rows = txMatches({ target: spec.target }, data, today).filter((t) => t.kind !== 'transfer')
  if (!rows.length) {
    return { title, value: 'Tidak ketemu', detail: `Tidak ada transaksi cocok "${spec.target}".`, speak: 'Transaksi tidak ketemu' }
  }

  const buat = (cat) => {
    const pindah = rows.filter((t) => t.kind === cat.kind && !sistem.has(String(t.category_id)) && String(t.category_id) !== String(cat.id))
    if (!pindah.length) {
      return {
        title,
        value: 'Tidak ada yang dipindah',
        detail: `Transaksi "${spec.target}" sudah di ${cat.name} atau jenisnya tidak sama dengan kategori itu.`,
        speak: 'Tidak ada transaksi yang perlu dipindah',
      }
    }
    return jawab(pindah, cat, spec.target, data, rows.length - pindah.length)
  }

  const exact = fullMatches(spec.value, pool)
  if (exact.length === 1) return buat(exact[0])
  const cands = exact.length > 1 ? exact : nearCandidates(spec.value, pool)
  if (!cands.length) return { title, value: 'Kategori tidak ketemu', detail: `Tidak ada kategori "${spec.value}".`, speak: 'Kategori tidak ketemu' }
  return clarify('Kategori tujuan', spec.value, cands.slice(0, 3).map((c) => ({
    id: c.id, kind: 'category', label: c.name, answer: buat(c),
  })))
}
