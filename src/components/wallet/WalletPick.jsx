import { rupiah } from '../../lib/util/format'
import { input, label } from '../../lib/view/ui'

export default function WalletPick({ wallets, value, onChange, title, need = 0, allowNone = true }) {
  const w = wallets.find((x) => x.id === value)
  const short = need > 0 && w && need > Number(w.balance)
  return (
    <>
      <label className={label}>{title}</label>
      <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Pilih wallet</option>
              {wallets.map((x) => <option key={x.id} value={x.id}>{x.name} · {rupiah(x.balance)}</option>)}
                {allowNone && <option value="none">Tidak dari wallet</option>}
      </select>
      {w && <p className="mt-1 text-xs text-muted">Saldo: {rupiah(w.balance)}</p>}
      {value === 'none' && (
        <p className="mt-1 text-xs text-muted">
          Saldo wallet tidak berubah, jadi Total Kekayaan bisa tidak sesuai.
        </p>
      )}
      {short && (
        <p role="alert" className="mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg">
          Saldo tidak mencukupi. Saldo wallet ini {rupiah(w.balance)}.
        </p>
      )}
    </>
  )
}