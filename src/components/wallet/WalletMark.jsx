import Icon from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { walletMono } from '../../lib/util/format'

/* Penanda wallet gaya One UI: ubin squircle berwarna + simbol/monogram putih.
   tunai = ikon uang di latar hijau, bank = monogram di latar aksen,
   e-wallet = monogram di latar ungu. Warna tunai dan e-wallet tetap (bukan
   aksen) supaya daftar tetap mudah dibedakan saat aksen diganti. */
const TONE = { tunai: 'green', bank: 'accent', ewallet: 'purple' }

export default function WalletMark({ name, kind = 'bank', size = 44 }) {
  return (
    <IconTile tint={TONE[kind] ?? TONE.bank} size={size}
              style={{ fontSize: Math.round(size * 0.3), fontWeight: 800 }}>
      {kind === 'tunai' ? <Icon name="money-bill-wave" size={glyphSize(size)} /> : walletMono(name)}
    </IconTile>
  )
}
