import Icon from '../ui/Icon'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { SUBTYPE_LABEL, qtyText } from '../../lib/finance/investasi'
import { KelolaTitle } from '../layout/KelolaFrame'
import { EmptyNote, GroupCard, ListRow, ShareBar, StatRow, SummaryCard } from '../ui/DetailParts'

/* Rincian "Total Kekayaan" di Ringkasan: dari mana angka besar di hero berasal.
   Read-only — semua aksi (kelola wallet, jual beli) tetap di kartu masing-masing,
   supaya halaman ini tidak menjadi jalan pintas yang mengejutkan.

   Susunan: kartu ringkasan (total, komposisi, kekayaan bersih) lalu satu kartu
   per sumber. Total tiap kartu ditulis karena yang dicari pengguna adalah
   "angka mana yang menjumlah jadi segini".

   Nominal memakai `maskedRupiah()`: halaman ini pecahan angka hero, jadi ikut
   tersamar saat tombol mata di hero ditekan — kalau tidak, mengetuk hero justru
   membocorkan seluruh total. */
export default function WealthSources({ total, saldo, accounts, holdings, investTotal, groupNow, groupCount, net, receivable, payable, onClose }) {
  useMasked()
  /* Hanya aset yang benar-benar dihitung `totalOf` (qty > 0) yang ditampilkan,
     supaya jumlah baris selalu sama dengan total bagian di atasnya. */
  const own = holdings.filter((h) => h.qty > 0)

  return (
    <div>
      <KelolaTitle title="Total Kekayaan" onClose={onClose} closeIcon={<Icon name="x" size={18} />} />

      <SummaryCard eyebrow="Total aset" value={maskedRupiah(total)}
                   note="Saldo wallet + investasi + bagian tabungan bersama.">
        <ShareBar parts={[
          { key: 'saldo', label: 'Saldo', value: saldo },
          { key: 'investasi', label: 'Investasi', value: investTotal },
          { key: 'bersama', label: 'Tabungan bersama', value: groupNow },
        ]} />
        {net != null && (
          <div className="mt-4 border-t border-line pt-1">
            <StatRow label="Kekayaan bersih" sub="Total aset + piutang − hutang"
                     value={maskedRupiah(net)} tone={net < 0 ? 'text-neg' : ''} />
          </div>
        )}
      </SummaryCard>

      <GroupCard title="Saldo wallet" total={saldo}>
        {accounts.length === 0 && <EmptyNote>Belum ada wallet.</EmptyNote>}
        {accounts.map((a) => <ListRow key={a.id} name={a.name} amount={a.balance} />)}
      </GroupCard>

      <GroupCard title="Investasi" total={investTotal}>
        {own.length === 0 && <EmptyNote>Belum ada aset yang dimiliki.</EmptyNote>}
        {own.map((h) => (
          <ListRow key={h.id} name={h.name}
                   sub={[SUBTYPE_LABEL[h.subtype], qtyText(h)].filter(Boolean).join(' \u00B7 ')}
                   amount={h.value} />
        ))}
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

      {(receivable > 0 || payable > 0) && (
        <GroupCard title="Utang & piutang" total={receivable - payable}>
          <ListRow name="Piutang" sub="uang di tangan orang lain" amount={receivable} />
          <ListRow name="Hutang" sub="sisa yang harus dibayar" amount={payable} negative />
        </GroupCard>
      )}
    </div>
  )
}
