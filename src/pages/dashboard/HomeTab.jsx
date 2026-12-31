/* Isi tab Ringkasan: zona "Hari ini", kartu yang bisa diatur, dan pintu masuk mode atur.
   Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku; semua state, data, dan
   navigasi tetap milik Dashboard dan masuk lewat satu objek `d`. */
import Icon from '../../components/ui/Icon'
import { useIsDesktop } from '../../components/layout/OneHeader'
import { desktopItems, toRows } from '../../lib/finance/ringkasan'
import PendingCard from '../../components/transaction/PendingCard'
import DueCard from '../../components/budget/DueCard'
import { EditCanvas, EditEntry, HoldToEdit } from '../../components/budget/RingkasanEditor'
import { useState } from 'react'
import { done } from '../../lib/view/toast'
import AvaraWrappedModal from '../../components/ringkasan/AvaraWrappedModal'
import UangAmanCard from '../../components/ringkasan/UangAmanCard'

export default function HomeTab({ d }) {
  const {
    editing, setEditing, changeLayout,
    queue, due, debtDue, urgentInsights, runInsight, accName, catName, invName,
    online, syncQueue, userId, load, retryItem, removeItem, setConfirmItem, setPanel, catIcon,
    needOnline, skipDue, setFocusDebt, lay, renderItem, selected, setSelId, hideWidget,
    moveWidget, moveTo, movable, rows, renderWidget,
  } = d

  /* Desktop: konten utama (Total Kekayaan, Transaksi terbaru) di tengah, widget di kolom kanan.
     HP hanya punya daftar widget. */
  const [showWrapped, setShowWrapped] = useState(false)
  const isDesktop = useIsDesktop()
  const items = isDesktop ? desktopItems(lay.shown) : lay.shown
  const shownRows = isDesktop && !editing ? toRows(items) : rows
  const today = (
    <>
      {!editing && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowWrapped(true)}
            className="wgt flex w-full items-center justify-between !rounded-[24px] !px-4 !py-3 text-left"
            style={{ background: 'linear-gradient(135deg, #5e1b8a 0%, #e04e79 100%)', color: '#fff' }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Avara Wrapped {new Date().getFullYear()}</div>
              <div style={{ fontSize: 12, opacity: 0.88 }}>Lihat kilas balik keuanganmu tahun ini</div>
            </div>
            <span style={{ fontSize: 18 }}>→</span>
          </button>
        </div>
      )}
      <AvaraWrappedModal
        open={showWrapped}
        onClose={() => setShowWrapped(false)}
        txs={d.txs}
        categories={d.categories}
        snapshots={d.snapshots}
        wealthNow={d.wealthTotal}
        groupNow={d.groupNow}
      />
      {!editing && d.loaded && <UangAmanCard plan={d.spendingPlan} masked={d.masked} cycle={d.cycle} />}
      {!editing && (queue.length > 0 || due.length > 0 || debtDue.length > 0 || urgentInsights.length > 0) && (
        <section aria-label="Hari ini" className="rise-stagger mt-4 flex flex-col gap-2 [&>*]:!mt-0">
          {urgentInsights.map((item) => (
            <button key={item.id} type="button" onClick={() => runInsight(item)}
                    className="wgt wgt-warn flex w-full items-center gap-3 !rounded-[24px] !px-3.5 !py-3 text-left">
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[var(--amber)]">
                <Icon name="alert" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold leading-snug">{item.title}</span>
                <span className="mt-0.5 block text-[12.5px] font-medium leading-snug text-muted">{item.body}</span>
              </span>
              <Icon name="chevron-right" size={14} className="shrink-0 text-muted" />
            </button>
          ))}

          <PendingCard items={queue} accName={accName} catName={catName} invName={invName} online={online}
                       onSyncNow={() => syncQueue(userId).then(load)}
                       onRetry={(id) => { retryItem(userId, id); syncQueue(userId).then(load) }}
                       onRemove={async (id) => { await removeItem(userId, id); done('Catatan antrean dibuang') }} />

          <DueCard items={due} debts={debtDue} catName={catName} catIcon={catIcon}
                   onConfirm={(r) => needOnline(() => { setConfirmItem(r); setPanel('konfirmasi') })()}
                   onSkip={skipDue}
                   onPayDebt={(d) => needOnline(() => { setFocusDebt(d); setPanel('hutang-piutang') })()} />
        </section>
      )}

    </>
  )
  const widgets = (
    <>
      {/* Kartu yang bisa diatur. Judul zona ("Siklus ini") ikut kartunya,
          jadi tetap masuk akal setelah urutan diubah. Di mode atur widget asli tetap
          tampil dengan kerangka atur (seret, sembunyikan, ketuk untuk ukuran). */}
      {editing && (
        <EditCanvas items={items} renderItem={renderItem} selected={selected}
                    onSelect={(id) => setSelId((cur) => (cur === id ? null : id))}
                    onHide={hideWidget}
                    onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                    onMoveTo={(id, to) => changeLayout((l) => moveTo(l, id, to, movable))} />
      )}

      {shownRows.map((row) => {
        const lead = row.items[0]
        const key = row.items.map((it) => (it.kind === 'stack' ? 'stack' : it.id)).join('+')
        const gap = 'mt-3'

        if (row.half) {
          return (
            <div key={key} className={gap + ' grid grid-cols-2 gap-3 lg:gap-4'}>
              {row.items.map((it) => (
                <HoldToEdit key={it.kind === 'stack' ? 'stack:' + it.ids.join('+') : it.id}
                            onEdit={() => setEditing(true)}
                            className={'flex min-w-0 [&>*]:!mt-0' + (isDesktop ? ' [&>*]:w-full [&>*]:min-w-0' + (row.items.length === 1 ? ' col-span-2' : '') : '')}>
                  {renderItem(it)}
                </HoldToEdit>
              ))}
            </div>
          )
        }

        return (
          <HoldToEdit key={key} onEdit={() => setEditing(true)} className={gap + ' [&>*]:!mt-0'}>
            {renderItem(lead)}
          </HoldToEdit>
        )
      })}

    </>
  )

  if (!isDesktop) {
    return (
      <>
        {today}
        {widgets}
        {!editing && <EditEntry onClick={() => setEditing(true)} />}
      </>
    )
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-4 xl:pb-28 [&>*]:!mt-0">
        {today}
        {renderWidget('kekayaan', 'full')}
        {renderWidget('terbaru', '5')}
      </div>
      {/* Mulai xl kolom widget menempel dan punya gulir sendiri. Saat diatur ia ikut gulir halaman lagi,
          supaya gulir otomatis waktu menyeret widget tetap jalan dan tombol di tepi kartu tidak terpotong. */}
      <aside aria-label="Widget"
             className={'min-w-0 xl:pb-28 ' + (editing ? '' : 'xl:sticky xl:top-24 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:overscroll-contain xl:[scrollbar-width:thin]')}>
        {/* Di bawah xl kolom widget turun ke bawah konten utama, jadi judul dan tombolnya ada di sini. */}
        <div className="flex items-center justify-between xl:hidden">
          <h2 className="m-0 text-[20px] font-extrabold text-ink">Widget</h2>
          {!editing && <EditEntry onClick={() => setEditing(true)} />}
        </div>
        <div className="xl:[&>*:first-child]:!mt-0">{widgets}</div>
      </aside>
    </div>
  )
}
