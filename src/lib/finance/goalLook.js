import { EMOJI_SENI, hasSeni } from './kategoriSeni.js'

/* Tampilan tujuan tabungan: ikon + warna yang dipilih pengguna.
   Kunci warna sama dengan `TINTS` di Controls.jsx; `tone` adalah kelas isi
   bar progres (kosong = gradasi aksen). Tujuan lama belum punya ikon/warna,
   jadi `goalLook` jatuh ke tiga tampilan bergilir seperti sebelumnya. */

export const GOAL_ICONS = [
  { key: 'piggy-bank', label: 'Tabungan' },
  { key: 'shield-halved', label: 'Dana darurat' },
  { key: 'plane', label: 'Liburan' },
  { key: 'house', label: 'Rumah' },
  { key: 'car', label: 'Kendaraan' },
  { key: 'gift', label: 'Hadiah' },
  { key: 'graduation-cap', label: 'Pendidikan' },
  { key: 'laptop', label: 'Gadget' },
  { key: 'baby', label: 'Keluarga' },
  { key: 'gem', label: 'Perhiasan' },
]

/* Yang disimpan di kolom `icon` adalah emoji (nilai lama, tidak diubah) atau kunci `GOAL_ICONS`.
   Keduanya ditampilkan sebagai gambar buatan sendiri lewat `goalArt`. */
export const GOAL_EMOJIS = [
  '🐷', '🛡️', '✈️', '🏠', '🚗', '🎁', '🎓', '💻', '👶', '💎', '🏝️', '💍',
  '📱', '🏍️', '🏥', '🎮', '📷', '🐶', '📚', '🛒', '🎯', '👟', '🎉', '💰',
]

export const GOAL_COLORS = [
  { key: 'blue', label: 'Biru', tone: '' },
  { key: 'green', label: 'Hijau', tone: 'pfill-good' },
  { key: 'purple', label: 'Ungu', tone: 'pfill-purple' },
  { key: 'orange', label: 'Oranye', tone: 'pfill-orange' },
  { key: 'red', label: 'Merah', tone: 'pfill-red' },
  { key: 'teal', label: 'Hijau tosca', tone: 'pfill-teal' },
]

export const DEFAULT_LOOK = { icon: '🐷', color: 'blue' }

const FALLBACK = [['shield-halved', 'green'], ['plane', 'blue'], ['house', 'purple']]

export const isGoalIcon = (k) => GOAL_EMOJIS.includes(k) || GOAL_ICONS.some((i) => i.key === k)

/** Kunci gambar untuk ikon tujuan (nilai emoji tersimpan, atau kunci ikon lama). */
export const goalArt = (k) => (GOAL_EMOJIS.includes(k) ? EMOJI_SENI[k] : hasSeni(k) ? k : null)
export const isGoalColor = (k) => GOAL_COLORS.some((c) => c.key === k)

export function goalLook(goal, idx = 0) {
  const [fi, fc] = FALLBACK[idx % FALLBACK.length]
  const icon = isGoalIcon(goal?.icon) ? goal.icon : fi
  const color = isGoalColor(goal?.color) ? goal.color : fc
  return { icon, color, tone: GOAL_COLORS.find((c) => c.key === color).tone }
}
