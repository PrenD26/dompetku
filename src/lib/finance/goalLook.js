import { emojiOf } from './kategoriEmoji'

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

/* Ikon tujuan kini emoji di wadah berwarna, sama dengan ikon kategori. Yang disimpan di kolom `icon` adalah
   emojinya langsung. Kunci ikon lama (`GOAL_ICONS`) tetap sah dan tampil sebagai padanan emojinya. */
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

/** Emoji untuk ikon tujuan (emoji pilihan, atau padanan kunci ikon lama). */
export const goalEmoji = (k) => (GOAL_EMOJIS.includes(k) ? k : emojiOf(k))
export const isGoalColor = (k) => GOAL_COLORS.some((c) => c.key === k)

export function goalLook(goal, idx = 0) {
  const [fi, fc] = FALLBACK[idx % FALLBACK.length]
  const icon = isGoalIcon(goal?.icon) ? goal.icon : fi
  const color = isGoalColor(goal?.color) ? goal.color : fc
  return { icon, color, tone: GOAL_COLORS.find((c) => c.key === color).tone }
}
