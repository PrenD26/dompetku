import Icon, { hasIcon } from '../ui/Icon'
import { rupiah } from '../../lib/util/format'
import { timeLabel } from '../../lib/util/dates'
import { CatTile } from '../layout/KelolaHead'
import { isPindahKantong } from '../../lib/finance/walletInduk'

/* Warna ikon mengikuti arah, bukan kategori: masuk hijau, keluar merah,
   transfer/tabungan bersama biru, investasi abu-biru. */
/* `catIcon` (opsional) = { [category_id]: nama ikon } dari `categories.icon`.
   Baris pemasukan/pengeluaran memakai ikon kategorinya; kategori tanpa ikon
   (atau tanpa kategori) jatuh ke panah naik/turun. Arah tetap terbaca dari
   latar hijau/merah, tanda +/- dan warna nominal. */
/* `select` (opsional) = { can, checked, toggle } menyalakan mode pilih: baris
   menampilkan kotak centang dan mengetuknya mengganti pilihan, bukan membuka
   layar ubah. Baris yang tidak bisa dipilih diredupkan dan tidak bisa ditekan. */
/* `kelompok` (opsional) = { [id wallet]: kunci kelompok } dari `kelompokMap()`: transfer antar dua wallet satu kelompok
   tampil "Pindah kantong". Tanpa itu, tampil "Transfer" seperti biasa. */
/* Ikon bulat bertint (widget Transaksi terbaru): hijau masuk, merah keluar, aksen untuk transfer. */
const ROUND_TINT = {
  green: 'wgt-pos text-pos', red: 'wgt-neg text-neg', blue: 'wgt-tint wgt-ink', slate: 'bg-[var(--chip)] text-muted',
}

export default function TxRow({ x, accName, catName, catIcon = {}, invName = {}, onOpen, select = null, card = false, kelompok = null, round = false }) {
  const trade = x.type === 'investasi'
  let title, sub, amount, tone = '', icon, tint
  if (trade) {
    const buy = x.kind === 'beli'
    title = `${buy ? 'Beli' : x.kind === 'dividen' ? 'Dividen' : 'Jual'} ${invName[x.investment_id] ?? 'investasi'}`
    sub = x.account_id ? accName[x.account_id] : 'Tanpa wallet'
    amount = x.account_id
      ? (buy ? '- ' : '+ ') + rupiah(buy ? Number(x.amount) + Number(x.fee) : Number(x.amount) - Number(x.fee))
      : rupiah(x.amount)
    icon = 'trend'; tint = 'slate'
        if (x.account_id) tone = buy ? 'text-neg' : 'text-pos'
            } else if (x.kind === 'transfer' && (x.group_id || !x.to_account_id)) {
    const back = x.group_dir === 'in'
    title = x.note || (back ? 'Penarikan tabungan bersama' : 'Setoran tabungan bersama')
    sub = back ? `Tabungan bersama → ${accName[x.account_id]}` : `${accName[x.account_id]} → Tabungan bersama`
    amount = (back ? '+ ' : '- ') + rupiah(x.amount)
    tone = back ? 'text-pos' : 'text-neg'
    icon = 'users'; tint = 'blue'
  } else if (x.kind === 'transfer') {
    title = x.note || (isPindahKantong(x, kelompok) ? 'Pindah kantong' : 'Transfer')
    sub = `${accName[x.account_id]} → ${accName[x.to_account_id]}`
    amount = rupiah(x.amount)
    icon = 'swap'; tint = 'blue'
  } else {
    const cat = catName[x.category_id]
    const isIn = x.kind === 'pemasukan'
    title = x.note || cat || 'Tanpa keterangan'
    sub = [x.note ? cat : null, accName[x.account_id]].filter(Boolean).join(' · ')
    amount = (isIn ? '+ ' : '- ') + rupiah(x.amount)
    tone = isIn ? 'text-pos' : 'text-neg'
    const ci = catIcon[x.category_id]
    icon = ci && hasIcon(ci) ? ci : (isIn ? 'arrow-down' : 'arrow-up')
    tint = isIn ? 'green' : 'red'
  }
  /* Jam transaksi (bila ada) di depan keterangan: "14:30 · Makan · Tunai".
     Catatan lama tanpa jam, termasuk investasi lama, tampil seperti dulu. */
  const hm = timeLabel(x.occurred_time)
  if (hm) sub = sub ? `${hm} · ${sub}` : hm
  if (x.fx_currency && Number(x.fx_amount) > 0) sub = `${sub ? sub + ' · ' : ''}${x.fx_currency} ${Number(x.fx_amount)} @ ${Number(x.fx_rate).toLocaleString('id-ID')}`
  if (x.pending) sub += ' · menunggu dikirim'

  const inner = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        {select && (
          <span aria-hidden="true"
                className={'grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 '
                  + (select.checked ? 'border-brand-500 bg-brand-500 text-white' : 'border-[color-mix(in_srgb,var(--muted)_55%,transparent)] text-transparent')}>
            <Icon name="check" size={12} />
          </span>
        )}
        {round
          ? (
            <span aria-hidden="true" className={'grid h-11 w-11 shrink-0 place-items-center rounded-full ' + ROUND_TINT[tint]}>
              <Icon name={icon} size={20} />
            </span>
          )
          : <CatTile icon={icon} tint={tint} size={38} />}
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          <div className="truncate text-xs text-muted">{sub}</div>
        </div>
      </div>
      <b className={'whitespace-nowrap text-sm ' + tone}>{amount}</b>
    </>
  )
  /* `card`: baris di dalam kartu One UI (px-4, pemisah hairline 16 px kiri-kanan
     seperti `Row`). Tanpa `card`: baris lepas di dalam kartu lain, pemisah garis penuh. */
  const cls = 'flex w-full items-center justify-between gap-3 text-left '
    + (round ? 'min-h-[60px] py-2' : 'py-3 ')
    + (round ? '' : card
      ? 'relative min-h-[68px] px-4 [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'
      : 'border-t border-line')
  if (select) {
    return (
      <button type="button" disabled={!select.can} role="checkbox" aria-checked={select.checked}
              onClick={select.toggle}
              className={cls + (select.can ? ' cursor-pointer hover:bg-brand-100/50' : ' cursor-not-allowed opacity-45') + (select.checked ? ' bg-[var(--chip)]' : '')}>
        {inner}
      </button>
    )
  }
  const locked = trade || (x.kind === 'transfer' && (x.group_id || !x.to_account_id))
  if (locked || !onOpen) return <div className={cls}>{inner}</div>
  return (
    <button type="button" onClick={() => onOpen(x)} className={cls + ' cursor-pointer hover:bg-brand-100/50'}>
      {inner}
    </button>
  )
}