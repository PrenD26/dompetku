import Icon from '../ui/Icon'

const JENIS = ['saham', 'emas', 'reksadana', 'crypto', 'deposito', 'properti', 'kendaraan', 'barang']

/* Ikon jenis aset. `arah` = 'beli' | 'jual' menambah lencana + atau −. */
export default function AssetIcon({ type, arah, size = 20, className = 'h-10 w-10 rounded-2xl', fallback = null }) {
  const jual = arah === 'jual'
  return (
    <span className={'relative grid shrink-0 place-items-center ' + className + (jual ? ' bg-[#FCE8D5] text-[#9A4B00]' : ' bg-brand-100 text-brand-600')}>
      {JENIS.includes(type) ? <Icon name={'aset-' + type} size={size} /> : fallback}
      {arah && (
        <span aria-hidden="true"
              className={'absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-white text-[12px] font-bold leading-none text-white '
                + (jual ? 'bg-[#9A4B00]' : 'bg-brand-600')}>
          {jual ? '−' : '+'}
        </span>
      )}
    </span>
  )
}
