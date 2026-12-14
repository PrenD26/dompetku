import { supabase } from '../../lib/data/supabase'
import TradePanel from './TradePanel'

/* Ubah CATATAN beli/jual. Yang diubah di sini hanya angka catatannya (jumlah, total,
   biaya, wallet, tanggal, jam); identitas aset (nama, kode, merek, bunga deposito)
   diubah lewat pensil di judul asetnya, jadi tidak ada dua tempat yang bisa
   bertentangan. Tampilannya sama dengan Beli/Jual (lihat TradePanel). */
export default function EditTrade({ holding: h, trade: t, wallets, onSaved, onClose, onDelete }) {
  return (
    <TradePanel holding={h} trade={t} mode={t.kind} wallets={wallets} onSaved={onSaved} onClose={onClose} onDelete={onDelete}
                onSubmit={(payload) => supabase.from('investment_trades').update(payload).eq('id', t.id)} />
  )
}
