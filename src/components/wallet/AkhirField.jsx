import { akhirDigits } from '../../lib/finance/walletKartu'

/* Isian "4 digit terakhir" (docs/kartu-wallet.md). Hanya angka, paling banyak 4. Menempel angka panjang
   (nomor rekening atau kartu) langsung diringkas ke 4 digit terakhirnya, jadi nomor penuh tidak pernah
   sempat tinggal di isian apalagi disimpan. `onChange` menerima string 0 sampai 4 digit. */
export default function AkhirField({ value, onChange, className = '', ...rest }) {
  return (
    <input value={value} inputMode="numeric" autoComplete="off" maxLength={4} placeholder="0000"
           onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
           onPaste={(e) => { e.preventDefault(); onChange(akhirDigits(e.clipboardData?.getData('text'))) }}
           className={className} {...rest} />
  )
}
