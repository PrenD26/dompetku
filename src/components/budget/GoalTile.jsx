import IconTile from '../ui/IconTile'
import { goalArt } from '../../lib/finance/goalLook'

/* Ubin ikon tujuan: gambar berwarna di wadah lembut (tonal), sama dengan ikon kategori. Nilai lama (emoji)
   dipetakan ke gambarnya. */
export default function GoalTile({ icon, tint, size = 48, className = '' }) {
  const art = goalArt(icon)
  return <IconTile soft tint={tint} size={size} className={className} icon={art ? undefined : icon} art={art ?? undefined} />
}
