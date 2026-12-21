import IconTile from '../ui/IconTile'
import { goalEmoji } from '../../lib/finance/goalLook'

/* Ubin ikon tujuan: emoji di wadah berwarna lembut (tonal), sama dengan ikon kategori. Kunci ikon lama
   dipetakan ke emojinya; yang tak punya padanan tetap tampil sebagai simbol. */
export default function GoalTile({ icon, tint, size = 48, className = '' }) {
  const emoji = goalEmoji(icon)
  return <IconTile soft tint={tint} size={size} className={className} icon={emoji ? undefined : icon} emoji={emoji ?? undefined} />
}
