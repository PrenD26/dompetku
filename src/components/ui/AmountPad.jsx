import { OPS } from '../../lib/util/kalkulator'
import Icon from './Icon'
import { haptic } from '../../lib/view/haptic'

/* Papan angka panel Catat (One UI + Material 3) — SATU layar, tanpa scroll.

   Tata letak 3 kolom × 4 baris, lalu satu baris tombol simpan:
     1   2   3
     4   5   6
     7   8   9
     000 0   ⌫
     [Simpan cepat]  [Simpan]
   Operator kalkulator TIDAK selalu tampil: ia hidup di satu baris tipis
   (`+ − × ÷ =`) di atas papan angka yang dibuka lewat tombol kalkulator di
   samping nominal (`showOps`, dikelola AddTransaction; terbuka sendiri selama
   ada operasi yang menunggu). Dengan begitu tombol angka lebar dan lega.
   `=` hanya aktif saat ada ekspresi yang menggantung ("5.000 +").
   ⌫: ketuk = hapus satu angka, TAHAN 0,5 detik = hapus semua (penanganan
   tahan ada di AddTransaction, lewat `onBackspace` dan `onHoldStart/End`).

   Tinggi tombol angka 56 px; di layar ≥ 780 px 60 px, di layar ≤ 700 px 48 px
   (tombol simpan 56 → 48 px). Saat baris operator terbuka, tombol angka
   mengecil (44 / 48 / 38 px) sebesar tinggi baris itu, jadi membuka kalkulator
   TIDAK menambah tinggi layar dan papan tetap muat tanpa menggulir. Kategori tidak lagi berebut tinggi dengan papan
   ini: ia hanya satu baris chip di bawah kartu nominal, dan daftar lengkapnya
   menggantikan papan angka di tempat yang sama (lihat AddTransaction). Baris
   tombol simpan diekspor terpisah sebagai `SaveBar` supaya panel kategori
   memakai tombol yang sama. */
const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']]

/* Tinggi 4 baris tombol + baris operator (40 px + 8 px jarak) dijaga sama:
   56×4 = 44×4 + 48, 60×4 = 48×4 + 48. Di layar pendek (≤ 700 px) operator
   36 px + 6 px jarak dan tombol 38 px (152 + 42 ≈ 192). Tinggi dianimasikan
   searah dengan baris operator (200 ms) supaya tidak ada lompatan. */
const keyBase = 'grid cursor-pointer place-items-center rounded-[20px] font-medium tabular-nums transition-[height,transform] duration-200 active:scale-[0.96] disabled:cursor-not-allowed '
const keyFull = 'h-14 text-[24px] [@media(max-height:700px)]:h-12 [@media(min-height:780px)]:h-[60px] '
const keyCompact = 'h-11 text-[22px] [@media(max-height:700px)]:h-[38px] [@media(min-height:780px)]:h-12 '
const opCls = 'grid h-10 cursor-pointer place-items-center rounded-full bg-brand-100 text-[22px] font-medium text-brand-600 transition-transform duration-100 active:scale-[0.96] [@media(max-height:700px)]:h-9 '

export default function AmountPad({
  onKey, onQuick, onSave, canEqual, busy, showOps = false,
  onBackspace, onHoldStart, onHoldEnd,
  /* Panel ubah memakai tombol kiri untuk Hapus Data, bukan Simpan cepat. */
  quickLabel = 'Simpan cepat', quickDanger = false,
}) {
  const keyCls = keyBase + (showOps ? keyCompact : keyFull)
  const digitCls = keyCls + 'bg-white'
  return (
    <div>
      {/* Baris operator: membuka dengan menggeser tinggi 0 → 1fr (tanpa mengukur).
          `inert` saat tertutup supaya tombolnya tidak bisa difokus. */}
      <div className={'grid transition-[grid-template-rows] duration-200 ' + (showOps ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div inert={!showOps} className="min-h-0 overflow-hidden">
          <div className="grid grid-cols-5 gap-2 pb-2 [@media(max-height:700px)]:pb-1.5">
            {OPS.map((op) => (
              <button key={op} type="button" onClick={() => { haptic('tap'); onKey(op) }} aria-label={`Operator ${op}`} className={opCls}>
                {op}
              </button>
            ))}
            <button type="button" onClick={() => { haptic('tap'); onKey('=') }} disabled={!canEqual} aria-label="Hitung"
                    className={opCls + 'disabled:cursor-not-allowed ' + (canEqual ? '!bg-brand-500 !text-white' : 'opacity-40')}>
              =
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {ROWS.flat().map((k) => (
          <button key={k} type="button" className={digitCls} onClick={() => { haptic('tick'); onKey(k) }} aria-label={k}>{k}</button>
        ))}
        <button type="button" className={digitCls} onClick={() => { haptic('tick'); onKey('000') }} aria-label="000">000</button>
        <button type="button" className={digitCls} onClick={() => { haptic('tick'); onKey('0') }} aria-label="0">0</button>
        <button type="button" onClick={onBackspace}
                onPointerDown={onHoldStart} onPointerUp={onHoldEnd} onPointerLeave={onHoldEnd} onPointerCancel={onHoldEnd}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="Hapus satu angka (tahan untuk hapus semua)" title="Tahan untuk hapus semua"
                className={keyCls + 'bg-brand-100 text-brand-600'}>
          <Icon name="backspace" size={22} />
        </button>
      </div>

      <div className="mt-3">
        <SaveBar busy={busy} quickLabel={quickLabel} quickDanger={quickDanger} onQuick={onQuick} onSave={onSave} />
      </div>
    </div>
  )
}

/* Baris tombol simpan (Simpan cepat / Hapus Data + Simpan). Dipakai papan angka
   dan panel kategori. Jarak atas dipegang pemanggil. */
export function SaveBar({ busy, quickLabel = 'Simpan cepat', quickDanger = false, onQuick, onSave }) {
  return (
    <div className="flex gap-3">
      <button type="button" onClick={(e) => { haptic('tap'); onQuick?.(e) }} disabled={busy}
              className={'inline-flex h-14 [@media(max-height:700px)]:h-12 min-w-0 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[var(--chip)] px-4 text-[16px] font-medium disabled:cursor-not-allowed disabled:opacity-60 '
                + (quickDanger ? 'text-neg' : 'text-brand-600')}>
        {quickLabel}
      </button>
      <button type="button" onClick={(e) => { haptic('press'); onSave?.(e) }} disabled={busy}
              className="inline-flex h-14 [@media(max-height:700px)]:h-12 min-w-0 flex-[1.4] cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-brand-500 px-4 text-[16px] font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
        Simpan
      </button>
    </div>
  )
}
