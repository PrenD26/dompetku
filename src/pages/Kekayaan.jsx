import { useState } from 'react'
import SegTabs from '../components/ui/SegTabs'
import Icon from '../components/ui/Icon'
import { Section, Row } from '../components/ui/Controls'
import { maskedRupiah } from '../lib/util/format'

const SUBS = [
  { key: 'ikhtisar', label: 'Ikhtisar' },
  { key: 'investasi', label: 'Investasi' },
]

/* Menu Kekayaan (mode navigasi Dock). Dua bagian lewat segmen: Ikhtisar (total kekayaan, wallet,
   hutang dan piutang, pintu ke Investasi) dan Investasi (halaman Investasi utuh, diteruskan lewat
   `investasi`). Investasi baru dipasang saat pertama dibuka lalu ditahan (disembunyikan), supaya
   data pasar tidak dimuat sebelum dibutuhkan dan filternya tidak hilang saat pindah segmen.
   Baris Ikhtisar membuka panel yang sama dengan Pengaturan → Kelola (`onOpen(kunciPanel, elemenAsal)`). */
export default function Kekayaan({ sub, onSub, onOpen, total, net, receivable, payable, walletCount = 0, investasi }) {
  const [invSeen, setInvSeen] = useState(sub === 'investasi')
  if (sub === 'investasi' && !invSeen) setInvSeen(true)
  const open = (key) => (e) => onOpen(key, e.currentTarget)
  return (
    <div>
      <SegTabs items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Kekayaan" className="mb-1" />
      <div hidden={sub === 'investasi'}>
        <button type="button" onClick={open('kekayaan')} aria-label="Buka rincian kekayaan"
                className="mt-4 flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-card border border-line bg-white p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-muted">Total kekayaan</span>
            <span className="mt-1 block text-[28px] font-extrabold leading-tight">{maskedRupiah(total)}</span>
            <span className="mt-1 block text-[12.5px] text-muted">Setelah hutang dan piutang {maskedRupiah(net)}</span>
          </span>
          <Icon name="chevron-right" size={18} className="shrink-0 text-muted opacity-70" />
        </button>
        <Section label="Kelola">
          <Row icon="wallet" tint="blue" title="Wallet dan kategori"
               desc="Rekening, dompet tunai, kantong, dan kategori transaksi."
               value={walletCount ? `${walletCount} wallet` : null} onClick={open('kelola')} />
          <Row icon="invest" tint="green" title="Investasi"
               desc="Saham, reksa dana, emas, dan kripto." onClick={() => onSub('investasi')} />
          <Row icon="hand-holding-dollar" tint="orange" title="Hutang dan piutang"
               desc={`Piutang ${maskedRupiah(receivable)} · Hutang ${maskedRupiah(payable)}`} onClick={open('hutang-piutang')} />
        </Section>
      </div>
      {invSeen && <div hidden={sub !== 'investasi'} className="mt-4">{investasi}</div>}
    </div>
  )
}
