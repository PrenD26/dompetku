import { OPS } from '../../lib/util/kalkulator'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'

/* Papan angka panel Catat (gaya One UI) — SATU layar, tanpa scroll.

   Tata letak 4 kolom × 4 baris, lalu satu baris tombol simpan:
     baris 1:  1   2   3  │ +
     baris 2:  4   5   6  │ −
     baris 3:  7   8   9  │ ×
     baris 4:  000 0   =  │ ÷
     baris 5: [Simpan cepat]  [Simpan]
   Tombol tanggal, catatan, hapus satu angka, dan AC TIDAK lagi di sini: tanggal
   dan catatan jadi chip di bawah nominal, hapus satu angka (tahan = hapus
   semua) jadi tombol bulat di samping nominal — semuanya di AddTransaction.
   `=` hanya aktif saat ada ekspresi yang menggantung ("5.000 +").

   Tinggi tombol 44 px (`h-11`) = batas sentuh minimum; di layar ≥ 780 px
   tingginya 50 px. Jangan menaikkannya tanpa menghitung ulang budget tinggi di
   AddTransaction: yang menyusut adalah area kategori. */
const ROWS = [
  ['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['000', '0', '='],
]

const keyCls = 'grid h-11 cursor-pointer place-items-center rounded-[18px] [@media(min-height:780px)]:h-[50px] disabled:cursor-not-allowed '
const digitCls = keyCls + 'bg-white text-[22px] font-semibold tabular-nums'
const opCls = keyCls + 'bg-brand-100 text-[26px] font-bold text-brand-600'

export default function AmountPad({
  onKey, onQuick, onSave, canEqual, busy,
  /* Panel ubah memakai tombol kiri untuk Hapus Data, bukan Simpan cepat. */
  quickLabel = 'Simpan cepat', quickDanger = false,
}) {
  return (
    <div>
      {/* `contents` membuat tiap baris tetap satu grup di DOM, tetapi keempat
          selnya mengalir ke grid induk — jadi tidak ada komponen per baris. */}
      <div className="grid grid-cols-4 gap-2">
        {ROWS.map((row, r) => (
          <div key={r} className="contents">
            {row.map((k) => (
              k === '=' ? (
                <button key={k} type="button" onClick={() => onKey('=')} disabled={!canEqual} aria-label="Hitung"
                        className={keyCls + 'text-[26px] font-bold '
                          + (canEqual ? 'bg-brand-500 text-white' : 'bg-white text-muted opacity-40')}>
                  =
                </button>
              ) : (
                <button key={k} type="button" className={digitCls} onClick={() => onKey(k)} aria-label={k}>
                  {k}
                </button>
              )
            ))}
            <button type="button" onClick={() => onKey(OPS[r])} aria-label={`Operator ${OPS[r]}`} className={opCls}>
              {OPS[r]}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onQuick} disabled={busy}
                className={pillBtn2 + (quickDanger ? ' !text-neg' : '') + ' min-w-0 flex-1 !px-2 !text-[15px]'}>
          {quickLabel}
        </button>
        <button type="button" onClick={onSave} disabled={busy}
                className={pillBtn + ' min-w-0 flex-[1.4] !px-2 !text-[15px]'}>
          Simpan
        </button>
      </div>
    </div>
  )
}
