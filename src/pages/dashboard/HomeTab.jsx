/* Isi tab Ringkasan: zona "Hari ini", kartu yang bisa diatur, dan pintu masuk mode atur.
   Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku; semua state, data, dan
   navigasi tetap milik Dashboard dan masuk lewat satu objek `d`. */
import { useMemo } from 'react'
import Icon from '../../components/ui/Icon'
import { useIsDesktop } from '../../components/layout/OneHeader'
import { desktopRows } from '../../lib/finance/ringkasan'
import PendingCard from '../../components/transaction/PendingCard'
import DueCard from '../../components/budget/DueCard'
import { EditCanvas, EditEntry, HoldToEdit } from '../../components/budget/RingkasanEditor'
import { done } from '../../lib/view/toast'

export default function HomeTab({ d }) {
  const {
    editing, setEditing, changeLayout,
    queue, due, debtDue, urgentInsights, runInsight, accName, catName, invName,
    online, syncQueue, userId, load, retryItem, removeItem, setConfirmItem, setPanel, catIcon,
    needOnline, skipDue, setFocusDebt, lay, renderItem, selected, setSelId, hideWidget,
    moveWidget, moveTo, movable, rows,
  } = d

  /* Desktop: widget dipasang ke grid 12 kolom (lihat `desktopRows`); HP tetap memakai `rows`. */
  const isDesktop = useIsDesktop()
  const deskRows = useMemo(() => (isDesktop && !editing ? desktopRows(lay.shown) : []), [isDesktop, editing, lay.shown])
  const keyOf = (it) => (it.kind === 'stack' ? 'stack:' + it.ids.join('+') : it.id)

  return (
    <>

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

      {/* Kartu yang bisa diatur. Judul zona ("Siklus ini") ikut kartunya,
          jadi tetap masuk akal setelah urutan diubah. Di mode atur widget asli tetap
          tampil dengan kerangka atur (seret, sembunyikan, ketuk untuk ukuran). */}
      {editing && (
        <EditCanvas items={lay.shown} renderItem={renderItem} selected={selected}
                    onSelect={(id) => setSelId((cur) => (cur === id ? null : id))}
                    onHide={hideWidget}
                    onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                    onMoveTo={(id, to) => changeLayout((l) => moveTo(l, id, to, movable))} />
      )}

      {isDesktop && deskRows.map((row) => (
        <div key={row.items.map((x) => keyOf(x.it)).join('+')} className="mt-4 grid grid-cols-12 gap-4">
          {row.items.map(({ it, span }) => (
            <HoldToEdit key={keyOf(it)} onEdit={() => setEditing(true)}
                        className="flex min-w-0 [&>*]:!mt-0 [&>*]:w-full [&>*]:min-w-0" style={{ gridColumn: `span ${span}` }}>
              {renderItem(it)}
            </HoldToEdit>
          ))}
          {row.side.length > 0 && (
            <div className="flex min-w-0 flex-col gap-4" style={{ gridColumn: 'span 4' }}>
              {row.side.map((it) => (
                <HoldToEdit key={keyOf(it)} onEdit={() => setEditing(true)} className="flex min-w-0 flex-1 [&>*]:!mt-0 [&>*]:w-full [&>*]:min-w-0">
                  {renderItem(it)}
                </HoldToEdit>
              ))}
            </div>
          )}
        </div>
      ))}

      {!isDesktop && rows.map((row) => {
        const lead = row.items[0]
        const key = row.items.map((it) => (it.kind === 'stack' ? 'stack' : it.id)).join('+')
        const gap = 'mt-3'

        if (row.half) {
          return (
            <div key={key} className={gap + ' grid grid-cols-2 gap-3 lg:gap-4'}>
              {row.items.map((it) => (
                <HoldToEdit key={it.kind === 'stack' ? 'stack:' + it.ids.join('+') : it.id}
                            onEdit={() => setEditing(true)}
                            className="flex min-w-0 [&>*]:!mt-0">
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

      {!editing && <EditEntry onClick={() => setEditing(true)} />}
    </>
  )
}
