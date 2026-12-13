import { maskedRupiah, maskedRingkas, useMasked } from '../../lib/util/format'
import Ring from './BudgetRing'

/* Widget Anggaran di Ringkasan (gaya One UI, docs/redesign-ringkasan.md): tile
   tint aksen dengan cincin tebal dan sisa anggaran. Tinggi tetap 184 px supaya
   sebaris dengan Hutang & piutang. Warna busur tetap mengikuti ambang `Ring`
   (aksen, kuning mulai 80%, merah mulai 100%). Ketuk untuk membuka halaman Anggaran.

   Widget setengah yang sendirian tampil selebar baris, jadi tata letaknya
   mengikuti lebar kartunya (container query), bukan lebar layar: sempit =
   cincin di tengah dan sisa di bawahnya; lebar = cincin di kiri, sisa di kanan. */
export default function BudgetChart({ pct, left = 0, onOpen }) {
  useMasked()
  const over = left < 0
  const note = (over ? 'Lewat ' : 'Sisa ') + maskedRingkas(Math.abs(left))
  return (
    <button type="button" onClick={onOpen}
            aria-label={`Anggaran terpakai ${Math.round(pct)} persen, ${over ? 'lewat' : 'sisa'} ${maskedRupiah(Math.abs(left))}. Buka halaman Anggaran`}
            className="wgt wgt-tint @container flex h-[184px] w-full min-w-0 cursor-pointer flex-col text-left">
      <span className="wgt-ink text-[13px] font-semibold">Anggaran</span>
      <span className="flex min-h-0 flex-1 items-center justify-center gap-5">
        <Ring pct={pct} size={100} thick className="h-[100px] w-[100px] @min-[17rem]:h-[116px] @min-[17rem]:w-[116px]" />
        <span className="hidden min-w-0 flex-col @min-[17rem]:flex">
          <span className="wgt-ink text-[12.5px] font-semibold">{over ? 'Lewat anggaran' : 'Sisa anggaran'}</span>
          <span className={'truncate text-[20px] font-extrabold tabular-nums ' + (over ? 'text-neg' : '')}>
            {maskedRupiah(Math.abs(left))}
          </span>
        </span>
      </span>
      <span className={'truncate text-center text-[12.5px] font-semibold @min-[17rem]:hidden ' + (over ? 'text-neg' : 'wgt-ink')}>
        {note}
      </span>
    </button>
  )
}
