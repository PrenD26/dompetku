import { useState } from 'react'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'
import WealthGroup, { WealthPocket, WealthRow } from './WealthGroup'
import AssetLogo from '../invest/AssetLogo'
import { initialsOf, maskedRupiah, useMasked } from '../../lib/util/format'
import { defaultOpenKey, groupHoldings, groupWallets, isCollapsible } from '../../lib/finance/wealthGroups'
import { paylaterRows } from '../../lib/finance/paylater'
import { KelolaTitle } from '../layout/KelolaFrame'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'
import { EmptyNote, GroupCard, ListRow, ShareBar, StatRow, SummaryCard } from '../ui/DetailParts'
import WealthTrend from './WealthTrend'

/* Rincian "Total Kekayaan" di Ringkasan: dari mana angka besar di hero berasal.
   Read-only — semua aksi (kelola wallet, jual beli) tetap di kartu masing-masing,
   supaya halaman ini tidak menjadi jalan pintas yang mengejutkan.

   Susunan: kartu tren perubahan (`WealthTrend`: 3 bulan, 6 bulan, 1 tahun), kartu ringkasan (total, komposisi,
   piutang, hutang, kekayaan bersih),
   lalu satu kartu per sumber. Di dalam kartu, wallet dikelompokkan per jenis dan
   investasi per tipe; tiap kelompok bisa dibuka-tutup supaya halaman tidak
   panjang saat wallet-nya banyak. Hanya kelompok terbesar yang terbuka bawaan.
   Kelompok yang isinya cuma satu (mis. satu dompet tunai) tampil langsung sebagai
   baris biasa, tanpa dropdown.

   Nominal memakai `maskedRupiah()`: halaman ini pecahan angka hero, jadi ikut
   tersamar saat tombol mata di hero ditekan — kalau tidak, mengetuk hero justru
   membocorkan seluruh total. */
const assetLogo = (h, size) => (
  <AssetLogo kind={h.type} size={size}
             id={h.type === 'emas' ? (h.provider || h.name) : h.name}
             badge={h.type === 'saham' ? String(h.name).slice(0, 4) : initialsOf(h.name)} />
)

export default function WealthSources({ total, saldo, accounts, holdings, investTotal, groupNow, groupCount, net, receivable, payable, snapshots = [], onClose }) {
  useMasked()
  const wallets = groupWallets(accounts)
  /* Tagihan paylater: bukan saldo, jadi tidak ada di daftar wallet, tetapi dikurangkan dari Total aset. */
  const tagihan = paylaterRows(accounts, maskedRupiah)
  const tagihanTotal = tagihan.reduce((s, r) => s + r.amount, 0)
  const invest = groupHoldings(holdings)
  const [open, setOpen] = useState(() => new Set([
    defaultOpenKey(wallets) && 'w:' + defaultOpenKey(wallets),
    defaultOpenKey(invest) && 'i:' + defaultOpenKey(invest),
  ].filter(Boolean)))
  const toggle = (k) => setOpen((s) => {
    const next = new Set(s)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    return next
  })

  /* Wallet berkantong: satu baris yang bisa dibuka (Utama + tiap kantong). Wallet biasa: baris polos. */
  const walletRow = (a, sub) => (a.children ? (
    <WealthPocket key={a.id} id={'wealth-p-' + a.id} name={a.name} sub={sub} amount={a.amount}
                  mark={<WalletMark name={a.name} kind={a.kind} size={36} />}
                  open={open.has('p:' + a.id)} onToggle={() => toggle('p:' + a.id)}>
      {a.children.map((c) => (
        <WealthRow key={c.id} name={c.name} sub={c.sub} amount={c.amount}
                   mark={<WalletMark name={c.markName} kind={c.kind} size={30} />} />
      ))}
    </WealthPocket>
  ) : (
    <WealthRow key={a.id} name={a.name} sub={sub} amount={a.amount}
               mark={<WalletMark name={a.name} kind={a.kind} size={36} />} />
  ))

  return (
    <div>
      <KelolaTitle title="Total Kekayaan" onClose={onClose} closeIcon={<Icon name="x" size={18} />} />

      <div className={DESK_SPLIT}>
      <div className={DESK_COL}>
      <WealthTrend snapshots={snapshots} total={total} investTotal={investTotal} groupNow={groupNow} />
      <SummaryCard eyebrow="Total aset" value={maskedRupiah(total)}
                   note={tagihanTotal > 0 ? 'Saldo wallet, investasi, dan bagian tabungan bersama, dikurangi tagihan paylater.' : 'Saldo wallet, investasi, dan bagian tabungan bersama.'}>
        <ShareBar parts={[
          { key: 'saldo', label: 'Saldo', value: saldo },
          { key: 'investasi', label: 'Investasi', value: investTotal },
          { key: 'bersama', label: 'Tabungan bersama', value: groupNow },
        ]} />
        {net != null && (
          <div className="mt-4 border-t border-line pt-1">
            {tagihanTotal > 0 && <StatRow label="Tagihan paylater" sub="belanja yang belum dibayar" value={'\u2212' + maskedRupiah(tagihanTotal)} tone="text-neg" />}
            {receivable > 0 && <StatRow label="Piutang" sub="uang di tangan orang lain" value={'+' + maskedRupiah(receivable)} tone="text-pos" />}
            {payable > 0 && <StatRow label="Hutang" sub="sisa yang harus dibayar" value={'\u2212' + maskedRupiah(payable)} tone="text-neg" />}
            <StatRow label="Kekayaan bersih" sub={'Total aset + piutang \u2212 hutang'}
                     value={maskedRupiah(net)} tone={net < 0 ? 'text-neg' : ''} />
          </div>
        )}
      </SummaryCard>
      </div>

      <div className={DESK_COL}>
      <GroupCard title="Saldo wallet" total={saldo}>
        {wallets.length === 0 && <EmptyNote>Belum ada wallet.</EmptyNote>}
        {wallets.map((g) => (!isCollapsible(g) ? (
          walletRow(g.items[0], g.items[0].sub ?? (g.items[0].name === g.label ? undefined : g.label))
        ) : (
          <WealthGroup key={g.key} id={'wealth-w-' + g.key} label={g.label} count={g.items.length + ' wallet'} total={g.total}
                       previews={g.items.map((a) => <WalletMark key={a.id} name={a.name} kind={a.kind} size={24} />)}
                       open={open.has('w:' + g.key)} onToggle={() => toggle('w:' + g.key)}>
            {g.items.map((a) => walletRow(a, a.sub))}
          </WealthGroup>
        )))}
      </GroupCard>

      {tagihan.length > 0 && (
        <GroupCard title="Tagihan paylater" total={-tagihanTotal}>
          {tagihan.map((r) => (
            <WealthRow key={r.id} name={r.name} sub={r.sub} amount={-r.amount}
                       mark={<WalletMark name={r.name} kind={r.kind} size={36} />} />
          ))}
        </GroupCard>
      )}

      <GroupCard title="Investasi" total={investTotal}>
        {invest.length === 0 && <EmptyNote>Belum ada aset yang dimiliki.</EmptyNote>}
        {invest.map((g) => (!isCollapsible(g) ? (
          <WealthRow key={g.key} name={g.items[0].name} sub={[g.label, g.items[0].sub].filter(Boolean).join(' \u00B7 ')}
                     amount={g.total} mark={assetLogo(g.items[0], 36)} />
        ) : (
          <WealthGroup key={g.key} id={'wealth-i-' + g.key} label={g.label} count={g.items.length + ' aset'} total={g.total}
                       previews={g.items.map((h) => assetLogo(h, 24))}
                       open={open.has('i:' + g.key)} onToggle={() => toggle('i:' + g.key)}>
            {g.items.map((h) => <WealthRow key={h.id} name={h.name} sub={h.sub} amount={h.amount} mark={assetLogo(h, 36)} />)}
          </WealthGroup>
        )))}
      </GroupCard>

      {/* Grup yang sudah cair seluruhnya tidak punya bagian lagi, jadi kartunya
          tidak dirender — sama dengan aturan `groupShare` yang menjumlah hanya
          nilai positif. */}
      {groupNow > 0 && (
        <GroupCard title="Tabungan bersama" total={groupNow}>
          <ListRow name="Bagianmu" icon="users"
                   sub={groupCount > 1 ? `dari ${groupCount} tabungan` : 'dari 1 tabungan'}
                   amount={groupNow} />
        </GroupCard>
      )}
      </div>
      </div>
    </div>
  )
}
