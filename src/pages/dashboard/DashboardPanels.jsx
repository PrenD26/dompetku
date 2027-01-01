/* Isi lembar/panel Dashboard (Modal + semua cabang `panel === ...`). Dipindah dari `Dashboard.jsx`
   tanpa mengubah perilaku: ia tidak punya state sendiri, semua nilai dan fungsi datang lewat props
   dengan nama yang sama seperti di Dashboard. Kunci `key` pada Modal tetap di akar sini. */
import { supabase } from '../../lib/data/supabase'
import { clearQueue } from '../../lib/data/offline'
import Modal from '../../components/ui/Modal'
import AddWallet from '../../components/wallet/AddWallet'
import AddCategory from '../../components/category/AddCategory'
import AddTransaction from '../../components/transaction/AddTransaction'
import BatchReview from '../../components/transaction/BatchReview'
import ScanReceipt from '../../components/transaction/ScanReceipt'
import ImportTransactions from '../../components/transaction/ImportTransactions'
import WalletBalance from '../../components/wallet/WalletBalance'
import CocokSaldo from '../../components/wallet/CocokSaldo'
import Manage from '../../components/settings/Manage'
import ConfirmRecurring from '../../components/transaction/ConfirmRecurring'
import KelolaFrame from '../../components/layout/KelolaFrame'
import ScrollSeed from '../../components/layout/ScrollSeed'
import Settings from '../../components/settings/Settings'
import SearchPanel from '../../components/transaction/SearchPanel'
import { saveLesson } from '../../lib/chat/voiceLearn'
import { votePayload } from '../../lib/chat/voiceKamus'
import { saveWords } from '../../lib/chat/voiceWords'
import { shareOn } from '../../lib/view/avaraAi'
import WealthSources from '../../components/wallet/WealthSources'
import DebtReceivable from '../../components/debt/DebtReceivable'
import WalletDetail from '../../components/wallet/WalletDetail'
import { navTransition } from '../../lib/view/vt'
import { rapikanIsi } from '../../lib/scan/isiStruk'
import { KELOLA_FULL, PANEL_LABEL } from './panelMeta'

export default function DashboardPanels({
  accName, kelompok, accounts, archived, avatar,
  base, batch, budgetMap, catIcon, catName, categoryPrefill, close, closing,
  confirmItem, confirmTitle, debtVoice, editTx, everyWallet,
  focusDebt, fromMenu, fromOrigin, goBack, groupNow, groupParts,
  holdings, importFile, shared, setShared, invName, investTotal, kelolaTab,
  leaveTransfer, load, menuPage, menuY, name, needOnline, online,
  openFromSearch, openImport, openRencana, onOpenTransactions, panel, panelOrigin, panelOriginEl,
  profileSummary, remove, rules, saldoWallet, saved, scanPrefill, searchFilter, searchQuery,
  session, setConfirmItem, setDebtVoice, setFocusDebt, setPanel, setScanPrefill, setSearchFilter,
  setSearchQuery, settingsPage, signOut, sortedTxs, total,
  userId, view, walletPrefill, wealthNet, wealthTotal,
  bulkDelete, bulkCategory, duplicateFromSearch,
}) {
  return (
    <Modal key={panel === 'cari' || panel === 'scan' ? panel : 'panel'}
           closing={closing} full={panel === 'transaksi' || panel === 'edit' || KELOLA_FULL.has(panel)}
           still={panel === 'transaksi' || panel === 'edit'}
           label={PANEL_LABEL[panel] || 'Panel'} onClose={panel === 'edit' ? goBack : panel === 'transaksi' ? leaveTransfer : close}
           origin={fromOrigin ? panelOrigin : null}
           originEl={fromOrigin ? panelOriginEl : null}>
      {/* Semua panel berbagi satu scroller: panel baru mulai dari gulir 0 (Pengaturan: posisi tersimpan). */}
      <ScrollSeed key={panel} y={panel === 'menu' ? menuY.current : 0} />
      <KelolaFrame on={KELOLA_FULL.has(panel) && panel !== 'menu'}>
                        {panel === 'cari' && (
        <SearchPanel txs={sortedTxs} trades={view.trades} investments={view.investments}
                     accName={accName} kelompok={kelompok} catName={catName} catIcon={catIcon} invName={invName} userId={userId}
                     initialQuery={searchQuery} onQueryChange={setSearchQuery}
                     initialFilter={searchFilter} onFilterChange={setSearchFilter}
                     onOpen={openFromSearch} onClose={close}
                     categories={base.categories} onBulkDelete={bulkDelete} onBulkCategory={bulkCategory}
                     onDuplicate={duplicateFromSearch} />
      )}
                        {panel === 'edit' && editTx && (
        <AddTransaction userId={userId} accounts={accounts} categories={base.categories} rules={rules}
                        budgets={budgetMap} txs={sortedTxs} debts={view.debts || []} tx={editTx} reload={load} onSaved={saved} onClose={goBack}
                        onDelete={() => remove(editTx)} />
      )}
                {panel === 'kekayaan' && (
        <WealthSources total={wealthTotal} saldo={total} accounts={accounts} holdings={holdings}
                       investTotal={investTotal} groupNow={groupNow} groupCount={groupParts.length}
                       net={wealthNet.net} receivable={wealthNet.receivable} payable={wealthNet.payable}
                       snapshots={base.snapshots}
                       onClose={close} />
      )}
                         {panel === 'wallets' && <WalletDetail total={total} accounts={accounts} onClose={close} />}
      {panel === 'menu' && (
        <Settings user={session.user} name={name} avatar={avatar} online={online}
                  summary={profileSummary} accounts={accounts} categories={base.categories}
                  wrapped={{ txs: view.txs, categories: base.categories, snapshots: base.snapshots, wealthNow: wealthTotal, groupNow }}
                  rules={rules} lastAccountId={sortedTxs[0]?.account_id}
                  closing={closing} initialScroll={menuY.current}
                  initialPage={settingsPage || menuPage.current}
                  onChanged={load}
                  onDataChanged={async () => { clearQueue(userId); await load() }}
                  onSignOut={signOut} onClose={close}
                  /* Baris Kelola membuka panel lain; kembali dari sana mendarat di Pengaturan (`fromMenu`). */
                  onOpen={(key, y = 0, from = 'main', extra = null) => {
                    const buka = () => {
                      /* Anggaran dan Tabungan kini tinggal di halaman Rencana. */
                      if (key === 'anggaran' || key === 'tujuan') {
                        navTransition('push', () => openRencana({ sub: key === 'tujuan' ? 'tabungan' : 'anggaran' }))
                        return
                      }
                      fromMenu.current = true
                      menuPage.current = from
                      menuY.current = y
                      /* Catat dari notifikasi: form Catat terisi usulan; boleh offline karena simpan masuk antrean. */
                      if (key === 'catat-notif') { navTransition('push', () => { setScanPrefill(extra); setPanel('transaksi') }); return }
                      navTransition('push', () => (key === 'impor' ? openImport() : setPanel(key)))
                    }
                    if (key === 'catat-notif') buka()
                    else needOnline(buka)()
                  }} />
      )}
      {panel === 'wallet' && (
        <AddWallet accounts={everyWallet} defaultName={walletPrefill?.name || ''} defaultKind={walletPrefill?.kind || 'bank'}
                   onSaved={() => saved('wallet')} onClose={close} />
      )}
      {panel === 'kategori' && (
        <AddCategory categories={base.categories}
                     defaultName={categoryPrefill?.name || ''}
                     defaultKind={categoryPrefill?.kind || 'pengeluaran'}
                     onSaved={() => saved('kategori')} onClose={close} />
      )}
      {panel === 'scan' && (
        <ScanReceipt onClose={close} categories={base.categories} accounts={accounts}
          askAi={(body) => supabase.functions.invoke('baca-struk', { body }).then(async ({ data, error }) => {
            if (error) {
              /* Galat non-2xx membawa isi JSON dari fungsinya: ambil kode dan alasannya untuk layar hasil scan. */
              let why = ''
              try {
                const j = await error.context?.json?.()
                why = [j?.error, j?.status, j?.detail].filter(Boolean).join(' · ')
              } catch { /* isi bukan JSON */ }
              throw new Error(why || error.message || 'gagal')
            }
            return data
          })}
          onDone={(r) => {
            const text = `${r.merchant || ''} ${r.text || ''}`
            const income = /(gaji|salary|take\s*home|penghasilan|tunjangan|upah)/i.test(text)
            /* Hasil Avara AI (jenis, kategori, catatan rincian, wallet tunai) dipakai bila ada dan lolos
               validasi; selain itu tebakan lokal seperti sebelumnya. */
            const kind = r.kind || (income ? 'pemasukan' : 'pengeluaran')
            const guess = base.categories.find((c) => !c.archived_at && !c.sistem && c.kind === kind && c.name
              && text.toLowerCase().includes(c.name.toLowerCase()))
            setScanPrefill({
              kind,
              amount: r.amount || '',
              date: r.date || '',
              time: r.time || '',
              note: r.note || r.merchant || '',
              noteLama: r.noteLama || '',
              isiStruk: rapikanIsi(r.items),
              categoryId: r.categoryId || guess?.id || '',
              ...(r.accountId ? { accountId: r.accountId } : {}),
              hint: r.ai?.status === 'ok'
                ? `Diisi dari scan struk dan ${r.ai.mode === 'vision' ? 'dibaca' : 'dirapikan'} Avara AI. Periksa dulu sebelum menyimpan.`
                : 'Diisi dari scan struk. Periksa dulu sebelum menyimpan.',
            })
            /* Scan bukan lingkaran: jangan warisi origin panel Catat yang
               mungkin masih tersisa dari pembukaan sebelumnya. */
            setPanel('transaksi')
          }} />
      )}
      {panel === 'transaksi' && (
        <AddTransaction userId={userId} accounts={accounts} categories={base.categories} rules={rules}
                        budgets={budgetMap} txs={sortedTxs} prefill={scanPrefill} reload={load} onSaved={saved} onClose={leaveTransfer}
                        onLearn={(learn, payload) => {
                          saveLesson(userId, learn.key, payload)
                          saveWords(userId, learn.terms, payload)
                          /* Suara anonim ke kosakata bersama: hanya kata + jenis + kategori umum. */
                          const vote = votePayload(learn, payload, base.categories, { share: shareOn() })
                          if (vote && navigator.onLine) supabase.rpc('kamus_suara_pilih', vote).then(() => {}, () => {})
                        }} />
      )}
      {panel === 'batch' && batch && (
        <BatchReview userId={userId} items={batch.items} heard={batch.heard}
                     accounts={accounts} categories={base.categories}
                     rules={rules} lastAccountId={sortedTxs[0]?.account_id}
                     onSaved={saved} onClose={close} />
      )}
      {panel === 'impor' && (
        <ImportTransactions accounts={accounts} categories={base.categories} rules={rules} txs={sortedTxs}
                            trades={base.trades} investments={base.investments} openings={base.openings}
                            userId={userId} online={online}
                            takenNames={everyWallet.map((w) => w.name)}
                            askAi={(body) => supabase.functions.invoke('baca-statement', { body }).then(({ data, error }) => {
                              if (error) throw error
                              return data
                            })}
                            initialFile={importFile} shared={shared} onShared={() => setShared(null)}
                            onDone={load} onClose={goBack} />
      )}
      {panel === 'cocok-saldo' && (
        <CocokSaldo userId={userId} accounts={accounts} categories={base.categories} online={online}
                    onSaved={() => { close(); load() }} onClose={close} />
      )}
      {panel === 'saldo' && saldoWallet && (
        <WalletBalance account={everyWallet.find((w) => w.id === saldoWallet.id) ?? saldoWallet}
                       userId={userId} categories={base.categories}
                       txs={sortedTxs} trades={base.trades} online={online}
                       onSaved={() => { close(); load() }} onClose={close} />
      )}
      {panel === 'kelola' && (
        <Manage accounts={accounts} archived={archived} categories={base.categories} userId={userId}
                initialTab={kelolaTab.current} reload={load} onClose={goBack}
                txs={sortedTxs} trades={view.trades} online={online}
                onOpenTransactions={onOpenTransactions} />
      )}
      {panel === 'hutang-piutang' && (
        <DebtReceivable accounts={everyWallet} debts={view.debts || []} userId={userId} focusDebt={focusDebt}
                        voice={debtVoice} reload={load}
                        onClose={() => { setFocusDebt(null); setDebtVoice(null); goBack() }} />
      )}
      {panel === 'konfirmasi' && confirmItem && (
        <ConfirmRecurring item={confirmItem}
                          wallet={everyWallet.find((w) => w.id === confirmItem.account_id)}
                          title={confirmTitle} onSaved={saved}
                          onClose={() => { close(); setConfirmItem(null) }} />
      )}
      </KelolaFrame>
    </Modal>
  )
}
