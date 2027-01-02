import EmptyState from '../ui/EmptyState'
import { maskedRupiah, rupiah, useMasked } from '../../lib/util/format'
import { fitSize, goalNote, goalPct, ringkas, sisaPill, topRows } from '../../lib/finance/rencana'
import { goalLook } from '../../lib/finance/goalLook'
import { targetInfo } from '../../lib/data/groups'
import { pillBtn } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import GoalTile from './GoalTile'
import SavingsOptions from './SavingsOptions'
import ProgressBar from '../ui/ProgressBar'
import Ring from './BudgetRing'
import { shortDate } from './CashflowCard'
import BudgetRow from './BudgetRow'
import { KCARD, KLABEL, KROW } from '../layout/KelolaHead'
import { useIsDesktop } from '../layout/OneHeader'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'

/* Halaman utama menu Rencana (HP), berkartu seperti mockup.
   Anggaran: kartu cincin (sisa bulan ini, hari lagi, pil aman per hari), dua kotak (terpakai, batas), kartu
   "Perlu perhatian dulu" berisi lima kategori berikon dengan keterangan sisanya. Tabungan: kartu total
   terkumpul dan tiga tujuan berikon dengan progres. Sisanya (tagihan berulang, arus kas, saran, tabungan
   bersama) ada di bagian "Lainnya"; semuanya membuka layar sendiri dengan tombol kembali. Layar penuh yang
   lama (semua kategori, semua tujuan) tetap ada lewat "Lihat semua", yang selalu tampil: di sanalah tanggal
   gajian serta ubah/tarik dana berada. Anggaran punya pintas "+ Tambah" di label daftar, jadi tidak perlu
   membuka "Lihat semua" dulu.
   Angka besar memilih ukuran huruf menurut panjangnya (`fitSize`) supaya nominal panjang tidak melewati kartu. */

/* Ukuran angka besar: [panjang tulisan maksimal, kelas]. Yang terakhir dipakai untuk yang lebih panjang. */
const AMOUNT_RING = [[12, 'text-[clamp(20px,6.2vw,24px)]'], [14, 'text-[clamp(17px,5.2vw,21px)]'], [99, 'text-[clamp(14px,4.4vw,18px)]']]
const AMOUNT_HERO = [[13, 'text-[clamp(28px,9.2vw,36px)]'], [15, 'text-[clamp(24px,7.4vw,30px)]'], [99, 'text-[clamp(20px,6vw,24px)]']]
const AMOUNT_STAT = [[10, 'text-[22px]'], [12, 'text-[19px]'], [99, 'text-[16px]']]

/* Label kecil di atas kartu. */
function Label({ children }) {
  return <h2 className={KLABEL}>{children}</h2>
}

/* Label kecil dengan satu tombol aksi di kanan (mis. "+ Tambah"), supaya pintas tambah selalu terlihat. */
export function LabelAction({ children, actionLabel, onAction }) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between gap-3 px-2">
      <h2 className="m-0 min-w-0 truncate text-[13px] font-semibold text-muted">{children}</h2>
      <button type="button" onClick={onAction} aria-label={actionLabel}
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold text-brand-600">
        <Icon name="plus" size={12} />Tambah
      </button>
    </div>
  )
}

/* Ajakan "Lihat semua ..." di dasar kartu daftar. */
export function SeeAll({ onClick, children }) {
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

/* Satu baris perkiraan saldo akhir siklus (dari arus kas): angka, lalu status aman/menipis/minus.
   Ketuk membuka rinciannya. Ambangnya sama dengan pil status di kartu arus kas. */
function CashLine({ forecast, onOpen, bare = false }) {
  useMasked()
  const { endTypical, low, lowDate, start } = forecast
  const down = low < 0
  const thin = !down && start > 0 && low < start * 0.15
  const tone = down ? 'text-neg' : thin ? 'text-[var(--amber)]' : 'text-pos'
  const note = down
    ? `Diperkirakan minus pada ${shortDate(lowDate)}`
    : thin ? `Menipis ke ${maskedRupiah(low)} pada ${shortDate(lowDate)}` : 'Aman sampai akhir siklus'
  return (
    <button type="button" onClick={onOpen}
            className={(bare ? '' : KCARD + ' mt-3 ') + 'flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-[18px] py-3 text-left'}>
      <IconTile soft tint={down ? 'pink' : thin ? 'orange' : 'green'} icon="trend" size={40} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] text-muted">Perkiraan akhir siklus</span>
        <span className={'block text-[13.5px] font-semibold leading-snug ' + tone}>{note}</span>
      </span>
      <b className={'shrink-0 text-[16px] tabular-nums' + (endTypical < 0 ? ' text-neg' : '')}>{maskedRupiah(endTypical)}</b>
      <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
    </button>
  )
}

const TONE_DOT = { urgent: 'bg-neg', warn: 'bg-[var(--amber)]', info: 'bg-brand-500' }
const TONE_TEXT = { urgent: 'text-neg', warn: 'text-[var(--amber)]', info: 'text-brand-600' }

/* Satu saran teratas: ketuk menjalankan aksinya, x menyembunyikannya, "Lihat semua" bila ada lebih dari satu. */
function InsightLine({ item, total, onRun, onDismiss, onSeeAll, bare = false, divider = false }) {
  return (
    <div className={bare ? (divider ? 'border-t border-line' : '') : KCARD}>
      <div className={KROW + ' !items-start'}>
        <button type="button" onClick={() => onRun?.(item)} className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-1 text-left">
          <span aria-hidden="true" className={'mt-2 h-2.5 w-2.5 shrink-0 rounded-full ' + (TONE_DOT[item.tone] ?? TONE_DOT.info)} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-bold leading-snug">{item.title}</span>
            <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{item.body}</span>
            {item.action?.label && (
              <span className={'mt-1.5 block text-[13.5px] font-bold ' + (TONE_TEXT[item.tone] ?? TONE_TEXT.info)}>{item.action.label}</span>
            )}
          </span>
        </button>
        <button type="button" onClick={() => onDismiss?.(item.id)} aria-label={`Sembunyikan ${item.title}`}
                className="-mr-2 grid h-10 w-10 shrink-0 cursor-pointer place-items-center text-muted">
          <Icon name="x" size={14} />
        </button>
      </div>
      {total > 1 && <SeeAll onClick={onSeeAll}>Lihat semua {total} saran</SeeAll>}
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
function Empty({ art = 'anggaran', title, hint, className = '', children }) {
  return <EmptyState art={art} title={title} hint={hint} className={KCARD + ' mt-4 ' + className}>{children}</EmptyState>
}

/* Halaman utama Anggaran. `plan` = { cash (hasil `forecast` yang cukup datanya, atau null), insight (saran teratas
   atau null), total (jumlah saran), onCash, onRun, onDismiss, onSeeAll }: baris perkiraan akhir siklus dan
   satu kartu saran di antara dua kotak angka dan daftar kategori. `rows` = kategori berbatas, sudah terurut dari yang terdekat ke batas
   ({ id, name, icon, limit, used, pct }); `sisa` = hasil `sisaSiklus`. */
/* Anggaran per grup: hanya grup yang punya kategori beranggaran yang tampil. Disembunyikan bila semua
   kategori anggaran belum masuk grup apa pun, supaya tidak muncul satu baris "Tanpa grup" saja. */
export function BudgetGroupCard({ groups = [] }) {
  if (!groups.some((g) => String(g.key).startsWith('g:'))) return null
  return (
    <>
      <Label>Per grup</Label>
      <div className={KCARD}>
        {groups.map((g, i) => (
          <div key={g.key} className={'px-[18px] py-3 ' + (i > 0 ? 'border-t border-line' : '')}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[15px] font-bold">{g.name}</span>
              <span className="shrink-0 text-[12.5px] tabular-nums text-muted">{rupiah(g.used)} dari {rupiah(g.limit)}</span>
            </div>
            <div className="mt-2">
              <ProgressBar thin value={Math.min(100, g.pct)} tone={g.pct >= 100 ? 'pfill-bad' : g.pct >= 80 ? 'pfill-warn' : ''} />
            </div>
            <div className={'mt-1.5 text-[12.5px] tabular-nums ' + (g.pct >= 100 ? 'font-bold text-neg' : 'text-muted')}>
              {Math.round(g.pct)}% terpakai{g.pct >= 100 ? `, lewat ${rupiah(g.used - g.limit)}` : `, sisa ${rupiah(g.limit - g.used)}`}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

export function BudgetHome({ rows, sisa, categoryCount, monthly, onEdit, onSeeAll, onAdd, onCategories, more, plan = null, groups = [], cycleLabel = '', onSettings }) {
  const isDesktop = useIsDesktop()
  const { shown, alarming } = topRows(rows)

  /* Belum ada kategori atau belum ada anggaran: kartu kosong (dibatasi lebarnya di
     desktop) di kolom kiri, "Lainnya" tetap di kolom kanan. */
  if (categoryCount === 0 || rows.length === 0) {
    const emptyNode = categoryCount === 0 ? (
      <Empty title="Belum ada kategori pengeluaran" hint="Anggaran dipasang per kategori. Tambahkan kategorinya dulu."
             className="lg:mt-0">
        <button type="button" className={pillBtn + ' mt-4 w-full'} onClick={onCategories}>Buka kategori</button>
      </Empty>
    ) : (
      <Empty title="Belum ada anggaran" hint="Batasi pengeluaran per kategori supaya terpantau tiap siklus."
             className="lg:mt-0">
        <button type="button" data-guide="anggaran-tambah" className={pillBtn + ' mt-4 w-full'} onClick={onAdd}>
          <Icon name="plus" size={13} />Tambah anggaran
        </button>
      </Empty>
    )
    if (isDesktop) {
      return (
        <div className={DESK_SPLIT + ' mt-4'}>
          <div className={DESK_COL}>{emptyNode}</div>
          {more && <div className={DESK_COL}>{more}</div>}
        </div>
      )
    }
    return (
      <div>
        {emptyNode}
        {more}
      </div>
    )
  }

  const amount = rupiah(Math.abs(sisa.left))
  const pill = sisaPill(sisa, rupiah(sisa.perDay))
  const ringDesk = (
    <div className={KCARD + ' flex items-center gap-5 p-5'}>
      <Ring pct={sisa.pct} size={112} caption="terpakai" className="max-[359px]:h-[92px] max-[359px]:w-[92px]" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[14px] text-muted">{sisa.over ? 'Lewat batas' : monthly ? 'Sisa bulan ini' : 'Sisa siklus ini'}</p>
        <div className={fitSize(amount, AMOUNT_RING) + ' mt-0.5 font-extrabold leading-tight tracking-tight tabular-nums' + (sisa.over ? ' text-neg' : '')}>{amount}</div>
        <p className="m-0 mt-1 text-[14px] text-muted">{sisa.days} hari lagi</p>
        <span className={'plan-pill plan-pill-' + pill.tone + ' mt-2.5'}>{pill.text}</span>
      </div>
    </div>
  )
  /* HP: cincin, sisa, dan Terpakai/Batas dalam satu kartu (dulu dua kotak terpisah). Baris kaki kartu memuat
     rentang siklus dan sisa harinya; diketuk membuka pengaturan Rencana (tanggal gajian). */
  const footText = (cycleLabel ? cycleLabel + ' · ' : '') + sisa.days + ' hari lagi'
  const footCls = 'flex min-h-[48px] w-full items-center justify-between gap-3 border-t border-line px-5 py-3 text-left text-[14px] text-muted'
  const ringPhone = (
    <div className={KCARD}>
      <div className="flex items-center gap-4 p-5">
        <Ring pct={sisa.pct} size={92} caption="terpakai" className="max-[359px]:h-[80px] max-[359px]:w-[80px]" />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[14px] text-muted">{sisa.over ? 'Lewat batas' : monthly ? 'Sisa bulan ini' : 'Sisa siklus ini'}</p>
          <div className={fitSize(amount, AMOUNT_RING) + ' mt-0.5 font-extrabold leading-tight tracking-tight tabular-nums' + (sisa.over ? ' text-neg' : '')}>{amount}</div>
          <p className="m-0 mt-1 text-[13.5px] tabular-nums text-muted">Terpakai Rp&nbsp;{ringkas(sisa.used)} dari {ringkas(sisa.limit)}</p>
          <span className={'plan-pill plan-pill-' + pill.tone + ' mt-2'}>{pill.text}</span>
        </div>
      </div>
      {onSettings ? (
        <button type="button" onClick={onSettings} aria-label={'Siklus ' + footText + '. Ubah tanggal gajian'} className={footCls + ' cursor-pointer'}>
          <span className="min-w-0 truncate font-semibold">{footText}</span>
          <Icon name="chevron-right" size={16} className="shrink-0" />
        </button>
      ) : (
        <div className={footCls}><span className="min-w-0 truncate font-semibold">{footText}</span></div>
      )}
    </div>
  )
  const stats = (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <Stat label="Terpakai" value={sisa.used} />
      <Stat label="Batas anggaran" value={sisa.limit} />
    </div>
  )
  const cashNode = plan?.cash ? <CashLine forecast={plan.cash} onOpen={plan.onCash} /> : null
  const insightNode = plan?.insight ? (
    <>
      <Label>Saran</Label>
      <InsightLine item={plan.insight} total={plan.total} onRun={plan.onRun} onDismiss={plan.onDismiss} onSeeAll={plan.onSeeAll} />
    </>
  ) : null
  /* HP: perkiraan akhir siklus dan saran teratas satu kartu (dulu dua kartu dengan label sendiri). */
  const planCard = plan?.cash || plan?.insight ? (
    <div className={KCARD + ' mt-3'}>
      {plan.cash && <CashLine bare forecast={plan.cash} onOpen={plan.onCash} />}
      {plan.insight && (
        <InsightLine bare divider={!!plan.cash} item={plan.insight} total={plan.total} onRun={plan.onRun} onDismiss={plan.onDismiss} onSeeAll={plan.onSeeAll} />
      )}
    </div>
  ) : null
  const categories = (
    <>
      <LabelAction actionLabel="Tambah anggaran" onAction={onAdd}>{alarming ? 'Perlu perhatian dulu' : 'Paling banyak terpakai'}</LabelAction>
      <div className={KCARD}>
        {shown.map((r) => (
          <BudgetRow key={r.id} row={r} large onClick={() => onEdit(r.id)} />
        ))}
        <SeeAll onClick={onSeeAll}>Lihat semua {categoryCount} kategori</SeeAll>
      </div>
      <BudgetGroupCard groups={groups} />
    </>
  )

  /* HP: urutan kartu tetap seperti semula. Desktop (lg): cincin + angka + kategori di
     kiri, perkiraan arus kas + saran + Lainnya di kanan. */
  if (isDesktop) {
    return (
      <div className={DESK_SPLIT + ' mt-4'}>
        <div className={DESK_COL}>
          {ringDesk}
          {stats}
          {categories}
        </div>
        {(cashNode || insightNode || more) && (
          <div className={DESK_COL}>
            {cashNode}
            {insightNode}
            {more}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="mt-4">
        {ringPhone}
        {planCard}
        {categories}
      </div>
      {more}
    </div>
  )
}

/* Halaman utama Tabungan. `goals` = tujuan terurut (`orderGoals`), `total` = dana terkumpul semua tujuan,
   `perMonth` = perkiraan sisihan per bulan dari tujuan bertanggal (0 = tidak ditampilkan),
   `warning` = teks peringatan alokasi melebihi saldo (atau ''), `lookOf(goal)` = ikon dan warna tujuan
   (sama dengan daftar lengkap). */
export function SavingsHome({ goals, total, perMonth, warning, lookOf = (g) => goalLook(g, 0), onOpenGoal, onSeeAll, onCreate, onAdd, more, focusMore = false, sharedCount = 0, onShared }) {
  const isDesktop = useIsDesktop()
  const shown = goals.slice(0, 3)
  const amount = rupiah(total)

  if (goals.length === 0) {
    /* Kartu kosong hanya bila tabungan bersama juga kosong (`sharedCount` 0). Sedang dimuat (null) atau sudah
       ada tabungan bersama: tanpa kartu kosong, hanya daftar tabungan bersama. Dua pilihan bergambar
       yang sama dengan lembar tombol +. */
    const emptyNode = sharedCount === 0 ? (
      <section className={KCARD + ' p-5'}>
        <h2 className="m-0 text-[17px] font-bold">Belum ada tujuan atau tabungan bersama</h2>
        <p className="mb-0 mt-1 text-[13px] leading-relaxed text-muted">Mulai dari tujuan pribadi, atau menabung bareng orang lain.</p>
        <div className="mt-4"><SavingsOptions guide onPersonal={onCreate} onShared={onShared} /></div>
      </section>
    ) : null
    if (isDesktop) {
      return emptyNode ? (
        <div className={DESK_SPLIT + ' mt-4'}>
          <div className={DESK_COL + (focusMore ? ' hidden' : '')}>{emptyNode}</div>
          {more && <div className={DESK_COL}>{more}</div>}
        </div>
      ) : (
        <div className={DESK_COL + ' mt-4'}>
          {!focusMore && <LabelAction actionLabel="Tujuan baru" onAction={onAdd}>Tujuan</LabelAction>}
          {more}
        </div>
      )
    }
    return (
      <div>
        {emptyNode && <div className={focusMore ? 'hidden' : 'mt-4'}>{emptyNode}</div>}
        {/* Belum ada tujuan tapi sudah ada tabungan bersama: pintas tambah tetap harus ada. */}
        {!emptyNode && !focusMore && <LabelAction actionLabel="Tujuan baru" onAction={onAdd}>Tujuan</LabelAction>}
        {more}
      </div>
    )
  }

  const totalCard = (
    <div className={KCARD + ' p-5'}>
      <p className="m-0 text-[14px] text-muted">Terkumpul</p>
      <div className={fitSize(amount, AMOUNT_HERO) + ' mt-1 font-extrabold leading-[1.1] tracking-tight tabular-nums'}>{amount}</div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="text-[14px] text-muted">{goals.length} tujuan</span>
        {perMonth > 0 && (
          <span className="plan-pill bg-brand-100 text-brand-600">{rupiah(perMonth)} per bulan</span>
        )}
      </div>
    </div>
  )
  const warningNode = warning ? <p role="status" className="mb-0 mt-4 px-2 text-[13.5px] font-semibold leading-relaxed text-neg">{warning}</p> : null
  const goalsBlock = (
    <>
      <LabelAction actionLabel="Tujuan baru" onAction={onAdd}>Tujuan</LabelAction>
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
              <GoalTile icon={look.icon} tint={look.color} size={44} />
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
  )

  /* HP: urutan kartu tetap seperti semula. Desktop (lg): tujuan di kolom utama,
     total + peringatan (+ "Lainnya") di kolom kanan. */
  if (isDesktop) {
    return (
      <div className={DESK_SPLIT + ' mt-4'}>
        <div className={DESK_COL + (focusMore ? ' hidden' : '')}>
          {goalsBlock}
        </div>
        <div className={DESK_COL}>
          {!focusMore && totalCard}
          {!focusMore && warningNode}
          {more}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className={focusMore ? 'hidden' : 'mt-4'}>
        {totalCard}
        {warningNode}
        {goalsBlock}
      </div>
      {more}
    </div>
  )
}
