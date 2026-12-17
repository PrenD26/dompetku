import { saveOp } from '../../lib/data/offline'
import TradePanel from './TradePanel'

/* Beli / jual investasi. Tampilannya satu kerangka dengan Ubah catatan
   (lihat TradePanel); berkas ini hanya menentukan cara menyimpannya: lewat antrean
   offline, jadi tetap tersimpan saat tidak ada sinyal. `mode` hanya pilihan awal:
   panel boleh berpindah Beli ↔ Jual, dan jenis akhirnya ikut di `payload.kind`. */
export default function TradeForm({ userId, holding: h, mode, wallets = [], onSaved, onClose }) {
  return (
    <TradePanel holding={h} mode={mode} wallets={wallets} onSaved={onSaved} onClose={onClose}
                onSubmit={(p) => saveOp(userId, 'trade', { investment_id: h.id, kind: mode, ...p })} />
  )
}
