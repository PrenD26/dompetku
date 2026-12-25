import { OPS } from '../../lib/util/kalkulator'
import Icon from './Icon'
import Collapse from './Collapse'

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
   mengecil sebesar tinggi baris itu (lihat `PAD_H`), jadi hanya papan angka yang
   berubah dan layar tetap muat tanpa menggulir. Kategori tidak lagi berebut tinggi dengan papan
   ini: ia hanya satu baris chip di bawah kartu nominal, dan daftar lengkapnya
   menggantikan papan angka di tempat yang sama (lihat AddTransaction). Baris
   tombol simpan diekspor terpisah sebagai `SaveBar` supaya panel kategori
   memakai tombol yang sama. */
const OP_ICON = { '+': 'av-op-tambah', '−': 'av-op-kurang', '×': 'av-op-kali', '÷': 'av-op-bagi' }
const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']]

/* Tinggi 4 baris tombol + baris operator (40 px + 8 px jarak) dijaga sama:
   56×4 = 44×4 + 48, 60×4 = 48×4 + 48. Di layar pendek (≤ 700 px) operator
   36 px + 6 px jarak dan tombol 38 px (152 + 42 ≈ 192). Tinggi dianimasikan
   searah dengan baris operator (200 ms) supaya tidak ada lompatan. */
const keyBase = 'grid cursor-pointer place-items-center rounded-[20px] font-medium tabular-nums h-full min-h-0 active:scale-[0.96] disabled:cursor-not-allowed '
/* Tinggi papan TETAP (4 baris tombol + 3 jarak). Baris operator mengambil ruang dari dalamnya dan 4 baris
   angka mengisi sisanya, jadi membuka kalkulator tidak menggeser apa pun di atas atau di bawah papan. Dulu
   tinggi tombol diganti lewat kelas sementara baris operator masih tumbuh pelan, sehingga isi di atasnya
   bergerak bolak-balik. */
const PAD_H = 'h-[248px] [html[data-tinggi=pendek]_&]:h-[216px] [html[data-tinggi=tinggi]_&]:h-[264px] '
/* Ukuran angka ikut mengecil bertahap, selama dan sehalus baris operator terbuka (`COLLAPSE` di lib/view/motion). */
const keyMotion = 'pad-angka '
const opCls = 'grid h-10 cursor-pointer place-items-center rounded-full bg-brand-100 text-brand-600 transition-transform duration-100 active:scale-[0.96] [html[data-tinggi=pendek]_&]:h-9 '

export default function AmountPad({
  onKey, onQuick, onSave, canEqual, busy, showOps = false,
  onBackspace, onHoldStart, onHoldEnd,
  /* Panel ubah memakai tombol kiri untuk Hapus Data, bukan Simpan cepat. */
  quickLabel = 'Simpan cepat', quickDanger = false,
  active = null, done = false,
}) {
  const keyCls = keyBase + keyMotion + (showOps ? 'text-[22px] ' : 'text-[26px] ')
  const digitCls = keyCls + 'bg-transparent text-ink active:bg-[var(--chip2)]'
  return (
    <div>
      <div className={'flex flex-col ' + PAD_H}>
      {/* Baris operator: tinggi 0 → auto lewat `Collapse`, sama dengan daftar lipat lain. */}
      <Collapse open={showOps}>
        <div className="grid grid-cols-5 gap-2 pb-2 [html[data-tinggi=pendek]_&]:pb-1.5">
          {OPS.map((op) => (
            <button key={op} type="button" onClick={() => { onKey(op) }} aria-label={`Operator ${op}`} className={opCls}>
              <Icon name={OP_ICON[op]} size={22} />
            </button>
          ))}
          <button type="button" onClick={() => { onKey('=') }} disabled={!canEqual} aria-label="Hitung"
                  className={opCls + 'disabled:cursor-not-allowed ' + (canEqual ? '!bg-brand-500 !text-white' : 'opacity-40')}>
            <Icon name="av-op-sama" size={22} />
          </button>
        </div>
      </Collapse>

      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-2">
        {ROWS.flat().map((k) => (
          <button key={k} type="button" className={digitCls} onClick={() => { onKey(k) }} aria-label={k}>{k}</button>
        ))}
        <button type="button" className={digitCls} onClick={() => { onKey('000') }} aria-label="000">000</button>
        <button type="button" className={digitCls} onClick={() => { onKey('0') }} aria-label="0">0</button>
        <button type="button" onClick={onBackspace}
                onPointerDown={onHoldStart} onPointerUp={onHoldEnd} onPointerLeave={onHoldEnd} onPointerCancel={onHoldEnd}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="Hapus satu angka (tahan untuk hapus semua)" title="Tahan untuk hapus semua"
                className={keyCls + 'bg-transparent text-brand-600 active:bg-[var(--chip2)]'}>
          <Icon name="av-backspace" size={22} />
        </button>
      </div>
      </div>

      <div className="mt-3">
        <SaveBar busy={busy} active={active} done={done} quickLabel={quickLabel} quickDanger={quickDanger} onQuick={onQuick} onSave={onSave} />
      </div>
    </div>
  )
}

/* Baris tombol simpan (Simpan cepat / Hapus Data + Simpan). Dipakai papan angka
   dan panel kategori. Jarak atas dipegang pemanggil. `active` = tombol yang
   sedang menyimpan ('quick' | 'save'), `done` = berhasil (centang singkat).
   Penanda hanya muncul di tombol yang ditekan; tombol lain cukup redup.
   Tombol kiri `min-w-max`: tidak pernah lebih sempit dari teksnya (huruf besar, layar sempit). */
export function SaveBar({ busy, active = null, done = false, quickLabel = 'Simpan cepat', quickDanger = false, onQuick, onSave }) {
  const mark = (k) => (active !== k
    ? null
    : done
      ? <Icon name="check" size={18} className="shrink-0" />
      : <span aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />)
  return (
    <div data-guide="simpan" className="flex gap-3">
      <button type="button" onClick={(e) => { onQuick?.(e) }} disabled={busy}
              aria-busy={active === 'quick' ? 'true' : undefined}
              className={'inline-flex h-14 [html[data-tinggi=pendek]_&]:h-12 min-w-max flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--chip)] px-4 text-[16px] font-medium disabled:cursor-not-allowed disabled:opacity-60 '
                + (quickDanger ? 'text-neg' : 'text-brand-600')}>
        {mark('quick')}{quickLabel}
      </button>
      <button type="button" onClick={(e) => { onSave?.(e) }} disabled={busy}
              aria-busy={active === 'save' ? 'true' : undefined}
              className="inline-flex h-14 [html[data-tinggi=pendek]_&]:h-12 min-w-0 flex-[1.4] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand-500 px-4 text-[16px] font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
        {mark('save')}Simpan
      </button>
    </div>
  )
}
