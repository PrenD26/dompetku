import Icon from '../ui/Icon'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import { KelolaTitle } from '../layout/KelolaFrame'
import { EmptyNote, GroupCard, ListRow, ShareBar, SummaryCard } from '../ui/DetailParts'

/* Rincian "Total Saldo": semua wallet, dikelompokkan per jenis. Dulu berupa
   daftar polos di lembar bawah dan nominalnya tidak tersamar; sekarang satu
   bahasa dengan rincian kekayaan dan mengikuti tombol mata di hero. */

const KINDS = [
  ['tunai', 'Tunai'],
  ['bank', 'Bank'],
  ['ewallet', 'E-wallet'],
]

export default function WalletDetail({ total, accounts, onClose }) {
  const masked = useMasked()
  const sum = (list) => list.reduce((s, a) => s + Number(a.balance), 0)
  const groups = KINDS
    .map(([key, label]) => ({ key, label, list: accounts.filter((a) => a.kind === key) }))
    .filter((g) => g.list.length > 0)

  return (
    <div>
      <KelolaTitle title="Total Saldo" onClose={onClose} closeIcon={<Icon name="x" size={18} />} />

      <SummaryCard eyebrow="Semua wallet" value={maskedRupiah(total)}
                   note={accounts.length === 1 ? '1 wallet' : `${accounts.length} wallet`}>
        <ShareBar parts={groups.map((g) => ({ key: g.key, label: g.label, value: sum(g.list) }))} />
      </SummaryCard>

      {groups.length === 0 && (
        <GroupCard title="Wallet"><EmptyNote>Belum ada wallet.</EmptyNote></GroupCard>
      )}
      {groups.map((g) => (
        <GroupCard key={g.key} title={g.label} total={sum(g.list)}>
          {g.list.map((a) => {
            const share = total > 0 && Number(a.balance) > 0 ? Math.round((Number(a.balance) / total) * 100) : null
            return (
              <ListRow key={a.id} name={a.name} amount={a.balance}
                       sub={share != null && !masked ? `${share}% dari total` : undefined} />
            )
          })}
        </GroupCard>
      ))}
    </div>
  )
}
