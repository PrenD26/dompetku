import { rupiah } from '../../lib/util/format'
import { fitSize, goalNote, goalPct, ringkas, rowNote, sisaPill, topRows } from '../../lib/finance/rencana'
import { goalLook } from '../../lib/finance/goalLook'
import { targetInfo } from '../../lib/data/groups'
import { pillBtn } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import ProgressBar from '../ui/ProgressBar'
import Ring from './BudgetRing'
import { CatTile, KCARD, KLABEL, KROW } from '../layout/KelolaHead'

/* Halaman utama menu Rencana (HP), berkartu seperti mockup.
   Anggaran: kartu cincin (sisa bulan ini, hari lagi, pil aman per hari), dua kotak (terpakai, batas), kartu
   "Perlu perhatian dulu" berisi tiga kategori berikon dengan keterangan sisanya. Tabungan: kartu total
   terkumpul dan tiga tujuan berikon dengan progres. Sisanya (tagihan berulang, arus kas, saran, tabungan
   bersama) ada di bagian "Lainnya"; semuanya membuka layar sendiri dengan tombol kembali. Layar penuh yang
   lama (semua kategori, semua tujuan) tetap ada lewat "Lihat semua", yang selalu tampil: di sanalah tombol
   tambah, tanggal gajian, serta ubah/tarik dana berada.
   Angka besar memilih ukuran huruf menurut panjangnya (`fitSize`) supaya nominal panjang tidak melewati kartu. */

/* Ukuran angka besar: [panjang tulisan maksimal, kelas]. Yang terakhir dipakai untuk yang lebih panjang. */
const AMOUNT_RING = [[12, 'text-[clamp(20px,6.2vw,24px)]'], [14, 'text-[clamp(17px,5.2vw,21px)]'], [99, 'text-[clamp(14px,4.4vw,18px)]']]
const AMOUNT_HERO = [[13, 'text-[clamp(28px,9.2vw,36px)]'], [15, 'text-[clamp(24px,7.4vw,30px)]'], [99, 'text-[clamp(20px,6vw,24px)]']]
const AMOUNT_STAT = [[10, 'text-[22px]'], [12, 'text-[19px]'], [99, 'text-[16px]']]

const NOTE_TONE = { bad: 'font-semibold text-neg', warn: 'font-semibold text-[color:var(--amber)]', ok: 'text-muted' }

/* Label kecil di atas kartu. */
function Label({ children }) {
  return <h2 className={KLABEL}>{children}</h2>
}

/* Ajakan "Lihat semua ..." di dasar kartu daftar. */
function SeeAll({ onClick, children }) {
  return (
    <button type="button" onClick={onClick}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 border-t border-line px-[18px] py-3.5 text-left text-[16px] font-bold text-brand-600">
      <span className="min-w-0 truncate">{children}</span>
      <Icon name="chevron-right" size={16} className="shrink-0" />
    </button>
  )
}

/* Kotak kecil berisi satu angka ringkas (mis. Terpakai Rp 3,66 jt). */
function Stat({ label, value }) {
  const text = 'Rp\u00A0' + ringkas(value)
  return (
    <div className={KCARD + ' p-4'}>
      <p className="m-0 text-[14px] text-muted">{label}</p>
      <div className={fitSize(text, AMOUNT_STAT) + ' mt-1 font-extrabold leading-tight tracking-tight tabular-nums'}>{text}</div>
    </div>
  )
}

/* Bagian "Lainnya": `items` = [{ key, label, icon, tint, count, onClick }]. `count` 0 tidak ditampilkan.
   `grid` = kotak berjajar tiga (banyak butir); tanpa `grid` = satu kartu berisi baris (satu-dua butir). */
export function MoreList({ items, grid = false }) {
  return (
    <>
      <Label>Lainnya</Label>
      {grid ? (
        <div className="grid grid-cols-3 gap-2.5">
          {items.map((it) => (
            <button key={it.key} type="button" onClick={it.onClick}
                    aria-label={it.count > 0 ? `${it.label}, ${it.count}` : it.label}
                    className="flex min-h-[104px] min-w-0 cursor-pointer flex-col justify-between gap-3 rounded-[24px] border border-line bg-white p-3.5 text-left">
              <span className="flex items-start justify-between gap-2">
                <IconTile soft tint={it.tint} icon={it.icon} size={36} />
                {it.count > 0 && <span className="text-[17px] font-extrabold leading-none tabular-nums">{it.count}</span>}
              </span>
              <span className="text-[15px] font-bold leading-tight">{it.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className={KCARD}>
          {items.map((it) => (
            <button key={it.key} type="button" onClick={it.onClick} className={KROW + ' cursor-pointer'}>
              <IconTile soft tint={it.tint} icon={it.icon} size={40} />
              <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{it.label}</span>
              {it.count > 0 && <span className="shrink-0 text-muted tabular-nums">{it.count}</span>}
              <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

/* Kartu kosong dengan satu ajakan (belum ada kategori / anggaran / tujuan). */
function Empty({ title, hint, children }) {
  return (
    <div className={KCARD + ' mt-4 p-5'}>
      <p className="m-0 text-[17px] font-semibold">{title}</p>
      <p className="mb-0 mt-1 text-[14px] text-muted">{hint}</p>
      {children}
    </div>
  )
}

/* Halaman utama Anggaran. `rows` = kategori berbatas, sudah terurut dari yang terdekat ke batas
   ({ id, name, icon, limit, used, pct }); `sisa` = hasil `sisaSiklus`. */
export function BudgetHome({ rows, sisa, categoryCount, monthly, onEdit, onSeeAll, onAdd, onCategories, more }) {
  const { shown, alarming } = topRows(rows)

  let body
  if (categoryCount === 0) {
    body = (
      <Empty title="Belum ada kategori pengeluaran" hint="Anggaran dipasang per kategori. Tambahkan kategorinya dulu.">
        <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onCategories}>Buka kategori</button>
      </Empty>
    )
  } else if (rows.length === 0) {
    body = (
      <Empty title="Belum ada anggaran" hint="Batasi pengeluaran per kategori supaya terpantau tiap siklus.">
        <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onAdd}>
          <Icon name="plus" size={13} />Tambah anggaran
        </button>
      </Empty>
    )
  } else {
    const amount = rupiah(Math.abs(sisa.left))
    const pill = sisaPill(sisa, rupiah(sisa.perDay))
    body = (
      <>
        <div className={KCARD + ' mt-4 flex items-center gap-5 p-5'}>
          <Ring pct={sisa.pct} size={112} caption="terpakai" className="max-[359px]:h-[92px] max-[359px]:w-[92px]" />
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[14px] text-muted">{sisa.over ? 'Lewat batas' : monthly ? 'Sisa bulan ini' : 'Sisa siklus ini'}</p>
            <div className={fitSize(amount, AMOUNT_RING) + ' mt-0.5 font-extrabold leading-tight tracking-tight tabular-nums' + (sisa.over ? ' text-neg' : '')}>{amount}</div>
            <p className="m-0 mt-1 text-[14px] text-muted">{sisa.days} hari lagi</p>
            <span className={'plan-pill plan-pill-' + pill.tone + ' mt-2.5'}>{pill.text}</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <Stat label="Terpakai" value={sisa.used} />
          <Stat label="Batas anggaran" value={sisa.limit} />
        </div>

        <Label>{alarming ? 'Perlu perhatian dulu' : 'Paling banyak terpakai'}</Label>
        <div className={KCARD}>
          {shown.map((r) => {
            const note = rowNote(r)
            return (
              <button key={r.id} type="button" onClick={() => onEdit(r.id)} className={KROW + ' cursor-pointer'}
                      aria-label={`${r.name}, terpakai ${rupiah(r.used)} dari batas ${rupiah(r.limit)}. Ketuk untuk ubah batas`}>
                <CatTile name={r.name} icon={r.icon} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-bold leading-snug">{r.name}</span>
                  <span className={'block truncate text-[14px] leading-snug ' + NOTE_TONE[note.tone]}>{note.text}</span>
                </span>
                <span className="shrink-0 text-[15px] tabular-nums text-muted">{ringkas(r.used)} / {ringkas(r.limit)}</span>
              </button>
            )
          })}
          <SeeAll onClick={onSeeAll}>Lihat semua {categoryCount} kategori</SeeAll>
        </div>
      </>
    )
  }

  return (
    <div>
      {body}
      {more}
    </div>
  )
}

/* Halaman utama Tabungan. `goals` = tujuan terurut (`orderGoals`), `total` = dana terkumpul semua tujuan,
   `perMonth` = perkiraan sisihan per bulan dari tujuan bertanggal (0 = tidak ditampilkan),
   `warning` = teks peringatan alokasi melebihi saldo (atau ''), `lookOf(goal)` = ikon dan warna tujuan
   (sama dengan daftar lengkap). */
export function SavingsHome({ goals, total, perMonth, warning, lookOf = (g) => goalLook(g, 0), onOpenGoal, onSeeAll, onCreate, more }) {
  const shown = goals.slice(0, 3)
  const amount = rupiah(total)

  return (
    <div>
      {goals.length === 0 ? (
        <Empty title="Belum ada tujuan" hint="Sisihkan sebagian saldo wallet untuk tujuanmu. Satu wallet bisa dipakai beberapa tujuan.">
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onCreate}>
            <Icon name="plus" size={13} />Buat tujuan
          </button>
        </Empty>
      ) : (
        <>
          <div className={KCARD + ' mt-4 p-5'}>
            <p className="m-0 text-[14px] text-muted">Terkumpul</p>
            <div className={fitSize(amount, AMOUNT_HERO) + ' mt-1 font-extrabold leading-[1.1] tracking-tight tabular-nums'}>{amount}</div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span className="text-[14px] text-muted">{goals.length} tujuan</span>
              {perMonth > 0 && (
                <span className="plan-pill bg-brand-100 text-brand-600">{rupiah(perMonth)} per bulan</span>
              )}
            </div>
          </div>

          {warning && <p role="status" className="mb-0 mt-4 px-2 text-[13.5px] font-semibold leading-relaxed text-neg">{warning}</p>}

          <Label>Tujuan</Label>
          <div className={KCARD}>
            {shown.map((g) => {
              const target = Number(g.target_amount) || 0
              const saved = g.saved ?? 0
              const look = lookOf(g)
              const done = target > 0 && saved >= target
              const days = targetInfo(g, saved)?.days ?? null
              return (
                <button key={g.id} type="button" onClick={() => onOpenGoal(g)} className={KROW + ' cursor-pointer'}
                        aria-label={`${g.name}, terkumpul ${rupiah(saved)} dari ${rupiah(target)}`}>
                  <IconTile soft icon={look.icon} tint={look.color} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 flex-1 truncate text-[17px] font-bold">{g.name}</span>
                      <span className="shrink-0 text-[14px] font-bold tabular-nums text-muted">{goalPct(saved, target)}%</span>
                    </span>
                    <span className="plan-bar mt-1.5 block">
                      <ProgressBar thin value={target > 0 ? Math.min(100, (saved / target) * 100) : 0} tone={done ? 'pfill-good' : look.tone} />
                    </span>
                    <span className="mt-1.5 block truncate text-[13.5px] tabular-nums text-muted">{goalNote({ saved, target, days })}</span>
                  </span>
                </button>
              )
            })}
            <SeeAll onClick={onSeeAll}>Lihat semua {goals.length} tujuan</SeeAll>
          </div>
        </>
      )}
      {more}
    </div>
  )
}
