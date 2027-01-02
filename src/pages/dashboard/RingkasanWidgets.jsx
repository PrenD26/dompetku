/* Kartu Ringkasan yang bisa diatur: `renderWidget` menggambar satu kartu, `renderItem`
   membungkusnya bila kartu itu tumpukan. Urutan, ukuran, dan tumpukannya diputuskan
   `plan()` di lib/ringkasan.js. Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku. */
import KesehatanTile from '../../components/ringkasan/KesehatanTile'
import { dayLabel } from '../../lib/util/dates'
import { card } from '../../lib/view/ui'
import { WIDGETS, sizeOf } from '../../lib/finance/ringkasan'
import CycleCard from '../../components/budget/CycleCard'
import CashflowCard from '../../components/budget/CashflowCard'
import SaranCard from '../../components/budget/SaranCard'
import BudgetChart from '../../components/budget/BudgetChart'
import WealthHero from '../../components/wallet/WealthHero'
import DebtTile from '../../components/debt/DebtTile'
import GoalCard from '../../components/budget/GoalCard'
import BersamaTile from '../../components/group/BersamaTile'
import { BorosTile, BulanTile, CatatTile, CepatTile, InvestasiTile, JatahTile, KategoriTile, LanggananTile, MingguTile, RasioTile, TagihanTile } from '../../components/ringkasan/Tiles'
import { PrediksiTile, UangAmanTile } from '../../components/ringkasan/UangAmanCard'
import SceneTile from '../../components/ringkasan/SceneTile'
import WidgetBadge from '../../components/ringkasan/WidgetBadge'
import DashWallets from '../../components/wallet/DashWallets'
import CardStack from '../../components/wallet/CardStack'
import TxRow from '../../components/transaction/TxRow'

export function createWidgetRenderer({
  isDesktop,
  setPanel, base, cashflow, cycleDays, cycleTotals, cycleNext, cycleInsights, status,
  runInsight, budgetPct, budgetLimit, budgetUsed, needOnline,
  wealthSeries, wealthTotal, wealthMonth, total, investTotal, groupNow, openPanelFrom,
  debtTile, goals, balances, layout, openGoalAlloc, groupParts, name, tagihan, openRencana,
  kategoriTop, changeTab, bulanIni, mingguIni, investTren, jatah, cepat, openQuickEntry,
  rasio, langganan, boros, kesehatan, rajin, openAdd, recent, accounts,
  accName, kelompok, catName, catIcon, onEdit, spendingPlan,
}) {
  const draw = (id, size) => {
    switch (id) {
      case 'aman':
        return <UangAmanTile plan={spendingPlan} />
      case 'prediksi':
        return <PrediksiTile plan={spendingPlan} />
      case 'siklus':
        /* Tanpa judul zona: judulnya membuat kartu ini lebih rendah dari kartu lain
           di tumpukan. Kartunya langsung (bukan dibungkus <section>) supaya `mt-3`
           kartu ikut dinolkan oleh `[&>*]:!mt-0` di tumpukan dan baris Ringkasan.
           Anggaran tidak lagi di sini: ia kartu cincin sendiri (`case 'anggaran'`). */
        return (
            <CycleCard
              panels={{
                'arus-kas': (
                  <CashflowCard embedded forecast={cashflow} onOpen={() => openRencana({ view: 'arus-kas' })}
                                days={cycleDays} flow={cycleTotals} next={cycleNext}
                                paydayDay={base.profile?.payday_day ?? null} />
                ),
              }} />
        )
      case 'saran':
        return (
          <SaranCard insights={cycleInsights} status={status} size={size}
                     onAction={runInsight} onOpen={() => openRencana({ modal: 'saran' })} />
        )
      case 'anggaran':
        return <BudgetChart pct={budgetPct} left={budgetLimit - budgetUsed} onOpen={needOnline(() => openRencana({ sub: 'anggaran' }))} />
      case 'kekayaan':
        /* Tanpa judul zona: kartunya sudah menulis "Total Kekayaan" sendiri. */
        return (
          <WealthHero series={wealthSeries} total={wealthTotal} change={wealthMonth}
                      saldo={total} investTotal={investTotal} groupNow={groupNow}
                      compact={size === 'compact'} onDetail={(e) => openPanelFrom(e.currentTarget, 'kekayaan')} />
        )
      case 'kesehatan':
        return <KesehatanTile data={kesehatan} onOpen={() => openRencana({ view: 'kesehatan' })} />
      case 'hutang':
        return <DebtTile split={debtTile} onOpen={() => setPanel('hutang-piutang')} />
      case 'tujuan':
        return (
          <GoalCard goals={goals} balances={balances} tujuanId={layout.tujuanId} size={size}
                    onOpen={() => openRencana({ sub: 'tabungan' })} onTransfer={openGoalAlloc} />
        )
      case 'bersama':
        return <BersamaTile total={groupNow} parts={groupParts} name={name}
                            onOpen={() => openRencana({ sub: 'tabungan' })} />
      case 'tagihan':
        return <TagihanTile bills={tagihan} onOpen={() => openRencana({ sub: 'anggaran', modal: 'recur' })} />
      case 'kategori':
        return <KategoriTile cats={kategoriTop} onOpen={() => changeTab('riwayat')} />
      case 'bulanan':
        return <BulanTile month={bulanIni} onOpen={() => changeTab('riwayat')} />
      case 'minggu':
        return <MingguTile week={mingguIni} onOpen={() => changeTab('riwayat')} />
      case 'portofolio':
        return <InvestasiTile total={investTotal} trend={investTren} onOpen={() => changeTab('investasi')} />
      case 'jatah':
        return <JatahTile allowance={jatah} onOpen={needOnline(() => openRencana({ sub: 'anggaran' }))} />
      case 'cepat':
        return <CepatTile items={cepat} onPick={openQuickEntry} />
      case 'rasio':
        return <RasioTile rate={rasio} onOpen={() => openRencana({ view: 'arus-kas' })} />
      case 'langganan':
        return <LanggananTile subs={langganan} onOpen={() => openRencana({ sub: 'anggaran', modal: 'recur' })} />
      case 'boros':
        return <BorosTile data={boros} onOpen={() => changeTab('riwayat')} />
      case 'catat':
        return <CatatTile streak={rajin} onOpen={openAdd} />
      case 'terbaru':
        return (
          <div className={'grid grid-cols-[minmax(0,1fr)] gap-4' + (isDesktop ? '' : ' md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]')}>
            {!isDesktop && <section className={card + ' hidden md:block'}>
              <h2 className="m-0 mb-1 font-bold">Wallet</h2>
              <DashWallets accounts={accounts} />
            </section>}

            <section className="wgt wgt-wide !pb-2.5">
              <div className="flex items-center justify-between">
                <h2 className="m-0 text-[16px] font-extrabold"><WidgetBadge name="struk" />Transaksi terbaru</h2>
                <button className="min-h-11 cursor-pointer px-1 text-[13px] font-bold text-brand-600" onClick={() => changeTab('riwayat')}>
                  Lihat semua
                </button>
              </div>
              {recent.length === 0 && <p className="text-sm text-muted">Belum ada transaksi.</p>}
              {recent.map((g) => (
                <div key={g.date} className="mt-3">
                  <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
                  <div>
                    {g.rows.map((t) => (
                      <TxRow key={t.id} x={t} accName={accName} kelompok={kelompok} catName={catName} catIcon={catIcon} onOpen={onEdit} round />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )
      default:
        return null
    }
  }

  /* Data dan tujuan ketuk untuk gaya Ilustrasi; widget di luar daftar ini selalu Bersih. */
  const scenes = {
    anggaran: () => ({ data: { pct: budgetPct, left: budgetLimit - budgetUsed }, onOpen: needOnline(() => openRencana({ sub: 'anggaran' })) }),
    hutang: () => ({ data: { split: debtTile }, onOpen: () => setPanel('hutang-piutang') }),
    bersama: () => ({ data: { total: groupNow, parts: groupParts }, onOpen: () => openRencana({ sub: 'tabungan', shared: true }) }),
    rasio: () => ({ data: { rate: rasio }, onOpen: () => openRencana({ view: 'arus-kas' }) }),
    langganan: () => ({ data: { subs: langganan }, onOpen: () => openRencana({ sub: 'anggaran', modal: 'recur' }) }),
    boros: () => ({ data: { boros }, onOpen: () => changeTab('riwayat') }),
    jatah: () => ({ data: { jatah }, onOpen: needOnline(() => openRencana({ sub: 'anggaran' })) }),
    tagihan: () => ({ data: { tagihan }, onOpen: () => openRencana({ sub: 'anggaran', modal: 'recur' }) }),
    kategori: () => ({ data: { kategori: kategoriTop }, onOpen: () => changeTab('riwayat') }),
    minggu: () => ({ data: { minggu: mingguIni }, onOpen: () => changeTab('riwayat') }),
    portofolio: () => ({ data: { total: investTotal, trend: investTren }, onOpen: () => changeTab('investasi') }),
    bulanan: () => ({ data: { bulan: bulanIni }, onOpen: () => changeTab('riwayat') }),
    tujuan: () => ({ data: { goals, balances, tujuanId: layout.tujuanId }, onOpen: () => openRencana({ sub: 'tabungan' }), onTransfer: openGoalAlloc }),
    catat: () => ({ data: { rajin }, onOpen: openAdd }),
  }
  const renderWidget = (id, size) => scenes[id]
    ? <SceneTile id={id} size={size} clean={draw(id, size)} {...scenes[id]()} />
    : draw(id, size)

  const renderItem = (it) => it.kind === 'stack'
    ? (
      <CardStack bleed={it.size !== 'half'} label={it.ids.map((id) => WIDGETS[id].label).join(', ')}
                 slides={it.ids.map((id) => ({ id, label: WIDGETS[id].label, node: renderWidget(id, sizeOf(layout, id) ?? 'full') }))} />
    )
    : renderWidget(it.id, it.size)
  return { renderWidget, renderItem }
}
