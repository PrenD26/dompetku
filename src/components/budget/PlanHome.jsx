import { rupiah } from '../../lib/util/format'
import { ringkas, statusOf, topRows } from '../../lib/finance/rencana'
import { pillBtn } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import ProgressBar from '../ui/ProgressBar'

/* Halaman utama menu Rencana (HP): satu angka besar, lalu daftar polos tanpa kartu.
   Anggaran: sisa siklus ini + tiga kategori yang paling perlu dilihat. Tabungan: total terkumpul +
   tiga tujuan. Sisanya (tagihan berulang, arus kas, saran, tabungan bersama) ada di bagian
   "Lainnya"; semuanya membuka layar sendiri dengan tombol kembali. Layar penuh yang lama
   (semua kategori, semua tujuan) tetap ada lewat "Lihat semua", yang selalu tampil: di sanalah
   tombol tambah, tanggal gajian, serta ubah/tarik dana berada. */

const HERO = 'mt-1 text-[clamp(30px,10.5vw,40px)] font-extrabold leading-[1.1] tracking-tight tabular-nums'
const ROW = 'flex min-h-[53px] w-full cursor-pointer items-center justify-between gap-3 border-b border-line py-3 text-left text-[17px]'

/* Satu bagian daftar: judul kecil tebal, garis tipis, lalu baris-barisnya. */
function Section({ title, children }) {
  return (
    <section className="mt-7">
      <h2 className="m-0 border-b border-line pb-2 text-[14px] font-bold text-ink/70">{title}</h2>
      {children}
    </section>
  )
}

function SeeAll({ onClick, children }) {
  return (
    <button type="button" onClick={onClick}
            className="block min-h-[53px] w-full cursor-pointer py-3.5 text-left text-[17px] font-bold text-brand-600">
      {children}
    </button>
  )
}

function Hero({ label, value, tone = '', children }) {
  return (
    <div className="mt-6">
      <p className="m-0 text-[15px] text-muted">{label}</p>
      <div className={HERO + (tone ? ' ' + tone : '')}>{value}</div>
      {children}
    </div>
  )
}

/* Bagian "Lainnya": `items` = [{ key, label, count, onClick }]. `count` 0 tidak ditampilkan. */
export function MoreList({ items }) {
  return (
    <Section title="Lainnya">
      {items.map((it) => (
        <button key={it.key} type="button" onClick={it.onClick} className={ROW}>
          <span className="min-w-0 flex-1 truncate">{it.label}</span>
          {it.count > 0 && <span className="shrink-0 text-muted tabular-nums">{it.count}</span>}
          <Icon name="chevron-right" size={12} className="shrink-0 text-muted" />
        </button>
      ))}
    </Section>
  )
}

const DOT = { bad: 'bg-neg', warn: 'bg-[#E0A526]' }
const BAR = { bad: 'pfill-bad', warn: 'pfill-warn' }

/* Halaman utama Anggaran. `rows` = kategori berbatas, sudah terurut dari yang terdekat ke batas
   ({ id, name, limit, used, pct }); `sisa` = hasil `sisaSiklus`. */
export function BudgetHome({ rows, sisa, categoryCount, monthly, onEdit, onSeeAll, onAdd, onCategories, more }) {
  const { shown, alarming } = topRows(rows)

  let body
  if (categoryCount === 0) {
    body = (
      <div className="mt-6">
        <p className="m-0 text-[17px] font-semibold">Belum ada kategori pengeluaran</p>
        <p className="mb-0 mt-1 text-[14px] text-muted">Anggaran dipasang per kategori. Tambahkan kategorinya dulu.</p>
        <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onCategories}>Buka kategori</button>
      </div>
    )
  } else if (rows.length === 0) {
    body = (
      <div className="mt-6">
        <p className="m-0 text-[17px] font-semibold">Belum ada anggaran</p>
        <p className="mb-0 mt-1 text-[14px] text-muted">Batasi pengeluaran per kategori supaya terpantau tiap siklus.</p>
        <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onAdd}>
          <Icon name="plus" size={13} />Tambah anggaran
        </button>
      </div>
    )
  } else {
    const tone = statusOf(sisa.pct)
    body = (
      <>
        <Hero label={sisa.over ? 'Lewat batas' : monthly ? 'Sisa bulan ini' : 'Sisa siklus ini'}
              value={rupiah(Math.abs(sisa.left))} tone={sisa.over ? 'text-neg' : ''}>
          <div className="plan-bar mt-3.5"><ProgressBar thin value={Math.min(100, sisa.pct)} tone={tone ? BAR[tone] : ''} /></div>
          <p className="mb-0 mt-2.5 text-[14.5px] text-muted">
            {sisa.over
              ? `${sisa.days} hari lagi · anggaran siklus ini sudah terlewat`
              : `${sisa.days} hari lagi · aman ${rupiah(sisa.perDay)} per hari`}
          </p>
        </Hero>

        <Section title={alarming ? 'Perlu perhatian dulu' : 'Paling banyak terpakai'}>
          {shown.map((r) => {
            const st = statusOf(r.pct)
            return (
              <button key={r.id} type="button" onClick={() => onEdit(r.id)} className={ROW}
                      aria-label={`${r.name}, terpakai ${rupiah(r.used)} dari batas ${rupiah(r.limit)}. Ketuk untuk ubah batas`}>
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="flex shrink-0 items-center gap-2.5 text-muted tabular-nums">
                  {st && <span aria-hidden="true" className={'h-2.5 w-2.5 rounded-full ' + DOT[st]} />}
                  {ringkas(r.used)} / {ringkas(r.limit)}
                </span>
              </button>
            )
          })}
          <SeeAll onClick={onSeeAll}>Lihat semua {categoryCount} kategori</SeeAll>
        </Section>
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
   `warning` = teks peringatan alokasi melebihi saldo (atau ''). */
export function SavingsHome({ goals, total, perMonth, warning, onOpenGoal, onSeeAll, onCreate, more }) {
  const shown = goals.slice(0, 3)

  return (
    <div>
      {goals.length === 0 ? (
        <div className="mt-6">
          <p className="m-0 text-[17px] font-semibold">Belum ada tujuan</p>
          <p className="mb-0 mt-1 text-[14px] text-muted">
            Sisihkan sebagian saldo wallet untuk tujuanmu. Satu wallet bisa dipakai beberapa tujuan.
          </p>
          <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onCreate}>
            <Icon name="plus" size={13} />Buat tujuan
          </button>
        </div>
      ) : (
        <>
          <Hero label="Terkumpul" value={rupiah(total)}>
            <p className="mb-0 mt-2.5 text-[14.5px] text-muted">
              {goals.length} tujuan{perMonth > 0 ? ` · ${rupiah(perMonth)} per bulan` : ''}
            </p>
          </Hero>

          {warning && <p role="status" className="mb-0 mt-4 text-[13.5px] font-semibold leading-relaxed text-neg">{warning}</p>}

          <Section title="Tujuan">
            {shown.map((g) => {
              const target = Number(g.target_amount) || 0
              const pct = target > 0 ? Math.min(100, ((g.saved ?? 0) / target) * 100) : 0
              return (
                <button key={g.id} type="button" onClick={() => onOpenGoal(g)}
                        aria-label={`${g.name}, terkumpul ${rupiah(g.saved ?? 0)} dari ${rupiah(target)}`}
                        className="block w-full cursor-pointer border-b border-line py-3.5 text-left">
                  <span className="flex items-baseline justify-between gap-3 text-[17px]">
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    <span className="shrink-0 text-muted tabular-nums">{ringkas(g.saved ?? 0)} / {ringkas(target)}</span>
                  </span>
                  <span className="plan-bar mt-2.5 block"><ProgressBar thin value={pct} tone={pct >= 100 ? 'pfill-good' : ''} /></span>
                </button>
              )
            })}
            <SeeAll onClick={onSeeAll}>Lihat semua {goals.length} tujuan</SeeAll>
          </Section>
        </>
      )}
      {more}
    </div>
  )
}
