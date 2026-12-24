/* Label status dan aksi baris di layar periksa impor. */
import { hasIcon } from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { CatTile } from '../layout/KelolaHead'

export const tag = 'inline-flex h-[22px] items-center rounded-full px-2 text-[11px] font-bold'
export const tagSoft = tag + ' bg-brand-100 text-brand-600'
export const tagWarn = tag + ' bg-[var(--warn-bg)] text-[var(--amber)]'
export const tagLong = tag + ' !h-auto min-h-[22px] whitespace-normal py-0.5 text-left'
export const actPri = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-brand-500 px-3.5 text-[13px] font-extrabold text-white hover:bg-brand-600'
export const actSec = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-extrabold text-brand-600 hover:brightness-95'
export const actGhost = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full px-2.5 text-[13px] font-extrabold text-muted'

export const confText = (c) => (c === 'tinggi' ? 'yakin' : c === 'rendah' ? 'ragu' : 'perlu dicek')

export function reconTag(r) {
  const rec = r.recon
  if (!rec) return null
  if (rec.status === 'previous') return <span className={tagSoft}>pernah diproses</span>
  if (rec.status === 'candidate') {
    if (!rec.decision) return <span className={tagWarn}>perlu dicek</span>
    if (rec.decision === 'match') {
      if (rec.kind === 'trade') return <span className={tagLong + ' bg-brand-100 text-brand-600'}>sudah tercatat sebagai investasi</span>
      if (rec.kind === 'transfer' || rec.transfer) return <span className={tagSoft}>jadi transfer</span>
      return <span className={tagSoft}>cocok</span>
    }
    if (rec.decision === 'new') return <span className={tagSoft}>dicatat baru</span>
    if (rec.decision === 'ignore') return <span className={tagWarn}>diabaikan</span>
  }
  if (rec.status === 'trade') return <span className={tagLong + ' bg-brand-100 text-brand-600'}>sudah tercatat sebagai investasi</span>
  if (rec.status === 'matched') return <span className={tagWarn}>sudah ada</span>
  if (rec.status === 'ignored') return <span className={tagWarn}>diabaikan</span>
  return null
}

export function tileFor(r, categories) {
  if (r.pair) return <IconTile soft icon="av-transfer" tint="blue" size={36} />
  const cat = categories.find((c) => c.id === r.category_id)
  const isIn = r.kind === 'pemasukan'
  const icon = cat?.icon && hasIcon(cat.icon) ? cat.icon : (isIn ? 'flow-in' : 'flow-out')
  return <CatTile icon={icon} tint={isIn ? 'green' : 'red'} size={36} />
}
