/* Jalur perintah suara Dashboard: memahami ucapan, membuka panel/form yang tepat,
   dan menjawab pertanyaan. Dipindah dari `Dashboard.jsx` tanpa mengubah perilaku;
   semua state, data, dan navigasi tetap milik Dashboard dan masuk lewat parameter. */
import { simulasiSpec } from '../../lib/finance/simulasi'
import { supabase } from '../../lib/data/supabase'
import { toast } from '../../lib/view/toast'
import { aturanError, aturanTabelHilang, insertRule } from '../../lib/data/kategoriAturanDb'
import { rapikanKata } from '../../lib/finance/kategoriAturan'
import { aiOn } from '../../lib/view/avaraAi'
import { splitWake, aiRoute, VOICE_EXAMPLE } from '../../lib/chat/voiceWake'
import { applyAliases, readAliases, saveAlias } from '../../lib/chat/voiceAlias'
import { cariAnswer } from '../../lib/chat/voiceCari'
import { followChips, askVoice } from '../../lib/chat/voiceAsk'
import { parseDebtVoice } from '../../lib/chat/voiceDebt'
import { parseMenuVoice } from '../../lib/chat/voiceMenu'
import { parseVoice, parseVoiceBatch } from '../../lib/chat/voiceCapture'
import { askNiat, needsNiat } from '../../lib/chat/voiceNiat'
import { noteHit, readLessons, recallLesson } from '../../lib/chat/voiceLearn'
import { kamusStale, readKamus, refreshKamus, withLearn } from '../../lib/chat/voiceKamus'
import { guessLocal, readWords } from '../../lib/chat/voiceWords'
import { CONTEXT_MS, askRapi, needsRapi, recallRapi, saveRapi } from '../../lib/chat/voiceRapi'
import { askTanya, historyFor, readTanya, runPlan, usesTanya } from '../../lib/chat/voiceTanya'

export function useVoiceFlow({
  userId, accounts, base, view, goals, balances, sortedTxs, rules, catName, accName,
  voiceAnswer, setVoiceAnswer, setCategoryPrefill, setWalletPrefill, openRencana,
  setDebtVoice, setError, setScanPrefill, setSearchQuery, setPanel,
  niatSeq, lastTurn, turns, openVoiceMenu, onEdit, remove, bulkCategory, startVoice, tapVoice,
  setBatch, setFocusDebt, simulasiCtx,
}) {
  /* Hasil mikrofon. Pertanyaan yang dikenal dijawab dengan kartu kecil, perintah catat membuka
     form Catat lewat jalur `prefill` yang sama dengan Duplikat dan Scan struk (tidak pernah
     langsung menyimpan), dan ucapan biasa tetap menjadi kata kunci Cari.

     Koreksi yang pernah diketuk pengguna diterapkan lebih dulu ("biri" → BRI), sehingga
     ucapan berikutnya tidak perlu diklarifikasi lagi. Nama yang ambigu/tak terbaca
     mengembalikan kartu berisi chip pilihan (`kind: 'clarify'`). */
  const onVoice = async (t, { skipRapi = false } = {}) => {
    /* Pengguna TIDAK wajib menyebut "Hai Avara": semua ucapan lewat jalur lokal dulu, dan AI hanya
       dipanggil bila tak ada yang memahaminya (lihat `aiRoute`). Kalaupun disebut, kata pemanggil
       dibuang lebih dulu supaya tidak ikut masuk ke catatan atau kata kunci Cari. */
    const { wake, text: spoken } = splitWake(t)
    /* Kosakata bersama diperbarui di latar belakang (maksimal sehari sekali, tanpa menunggu). */
    const kamus = readKamus()
    if (kamusStale(kamus) && navigator.onLine) refreshKamus((fn) => supabase.rpc(fn))
    if (wake && !spoken) {
      setVoiceAnswer({ title: 'Avara AI', value: 'Aku mendengarkan', detail: `Lanjutkan kalimatnya, mis. "${VOICE_EXAMPLE}".` })
      return
    }
    const heardText = applyAliases(spoken, readAliases(userId), { accounts, categories: base.categories }).text
    const turn = lastTurn.current && Date.now() - lastTurn.current.at < CONTEXT_MS ? lastTurn.current : null
    const prevQ = turn?.q ?? ''
    /* Satu konteks untuk parser lokal, dipakai saat AI gagal maupun untuk pertanyaan balik AI. */
    const voiceCtx = {
      accounts,
      categories: base.categories,
      txs: view.txs,
      budgets: base.budgets,
      payday: base.profile?.payday_day,
      debts: view.debts || [],
      goals,
      recurring: base.recurring || [],
      investments: view.investments || [],
      trades: view.trades || [],
      gtx: base.gtx || [],
      balances,
      simulasi: simulasiCtx,
    }

    /* Kalimat yang tidak sepele dipahami Avara AI: pertanyaan spontan dijawab lewat alat di HP
       (`voiceTanya`), selain itu AI hanya merapikan kalimatnya untuk parser lokal. Ingatan rapian
       tidak dipakai untuk Tanya AI (rencananya bergantung pada riwayat). Perintah menu, chip saran,
       dan kalimat yang sudah jelas langsung ke parser. Gagal/offline/AI mati → kalimat asli. */
    let said = heardText
    let fresh = null
    let planAnswer = null
    const seqStart = ++niatSeq.current
    const isChip = followChips(turn?.follow?.type).some((c) => c.text === heardText)
    if (!skipRapi && !isChip && !simulasiSpec(heardText) && !parseMenuVoice(heardText) && needsRapi(heardText, prevQ, { accounts, categories: base.categories })) {
      const aiReady = aiOn() && navigator.onLine
      const viaTanya = aiReady && usesTanya(heardText)
      const known = viaTanya ? null : recallRapi(userId, heardText, prevQ)
      if (known) {
        said = known
        noteHit(userId)
      } else if (aiReady) {
        setVoiceAnswer({ title: 'Memahami ucapan', value: 'Sebentar…', detail: 'Avara AI memahami kalimatmu.', loading: true, heard: heardText })
        const invoke = (body) =>
          supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
            if (error) throw error
            return data
          })
        const planCtx = {
          accounts, categories: base.categories, txs: view.txs, payday: base.profile?.payday_day,
          trades: view.trades || [], grupGroups: base.categoryGroups || [], grupMap: base.categoryGroupMap || [],
        }
        if (viaTanya) {
          const raw = await askTanya(heardText, { turns: turns.current, accounts, categories: base.categories, txs: view.txs }, invoke)
          if (seqStart !== niatSeq.current) return
          const got = readTanya(raw, { text: heardText, prevQ, history: historyFor(turns.current), accounts, categories: base.categories })
          if (got?.plan?.jenis === 'tanya_balik') {
            /* Pertanyaan balik AI bukan jalan buntu: coba parser lokal dulu. */
            planAnswer = askVoice(heardText, voiceCtx, undefined, turn?.follow ?? voiceAnswer?.follow)
              ?? runPlan(got.plan, planCtx, new Date(), turn?.follow ?? voiceAnswer?.follow)
          } else if (got?.plan) {
            planAnswer = runPlan(got.plan, planCtx, new Date(), turn?.follow ?? voiceAnswer?.follow)
          } else if (got?.rapi) {
            fresh = got.rapi
            said = fresh.text
          }
        } else {
          fresh = await askRapi(heardText, { prevQ, accounts, categories: base.categories }, invoke)
          if (seqStart !== niatSeq.current) return
          if (fresh) said = fresh.text
        }
        setVoiceAnswer(null)
      }
    }
    if (planAnswer) {
      const understood = planAnswer.understood && planAnswer.understood !== spoken ? planAnswer.understood : ''
      setVoiceAnswer({ ...planAnswer, heard: spoken, understood, asked: heardText })
      return
    }
    /* Diingat hanya bila parser lokal memahami hasil rapian. */
    const learn = () => { if (fresh) saveRapi(userId, heardText, fresh.text, { prevQ, usedContext: fresh.usedContext }) }

    /* Perintah buka menu dikenali lokal (tanpa AI/token), sebelum pertanyaan dan
       catatan — "buka menu anggaran" bukan pertanyaan anggaran. */
    const menu = parseMenuVoice(said)
    if (menu) { learn(); setVoiceAnswer(null); openVoiceMenu(menu); return }

    const a = askVoice(said, voiceCtx, undefined, turn?.follow ?? voiceAnswer?.follow)
    if (a) learn()
    if (a?.kind === 'newCategory') {
      setCategoryPrefill({ name: a.name, kind: a.categoryKind || 'pengeluaran' })
      setVoiceAnswer(null)
      setPanel('kategori')
      return
    }
    if (a?.kind === 'newWallet') {
      setWalletPrefill({ name: a.name, kind: a.walletKind || 'bank' })
      setVoiceAnswer(null)
      setPanel('wallet')
      return
    }
    if (a?.kind === 'newBudget') {
      setVoiceAnswer(null)
      openRencana({ sub: 'anggaran', budgetPrefill: { name: a.name, amount: a.amount } })
      return
    }
    if (a?.kind === 'editTx') {
      setVoiceAnswer(null)
      onEdit(a.tx)
      return
    }
    /* Tampilkan apa yang didengar mikrofon (`spoken`) dan, bila berbeda, bagaimana Avara memahaminya
       (`understood`: setelah koreksi, perapi AI, dan perapi ejaan), supaya salah dengar langsung terlihat. */
    if (a) {
      const understood = a.understood || (said !== spoken ? said : '')
      setVoiceAnswer({ ...a, heard: a.heard || spoken, understood: understood && understood !== (a.heard || spoken) ? understood : '', asked: said })
      return
    }

    const d = parseDebtVoice(said, { accounts, debts: view.debts || [] })
    if (d) {
      if (d.kind === 'debtCreate' || d.kind === 'debtPay') {
        learn()
        setFocusDebt(null)
        setVoiceAnswer(null)
        setDebtVoice(d)
        setPanel('hutang-piutang')
        return
      }
      setError(d.error)
      return
    }

    const vctx = { accounts, categories: base.categories, rules, lastAccountId: sortedTxs[0]?.account_id }
    const vctxWithDebts = (c) => ({ ...c, debts: view.debts || [] })
    const today = new Date().toLocaleDateString('en-CA')
    const b = parseVoiceBatch(said, vctx, today)
    if (b) {
      if (b.kind !== 'error') learn()
      if (b.kind === 'batch') { setBatch(b); setVoiceAnswer(null); setPanel('batch'); return }
      if (b.kind === 'clarify') { setVoiceAnswer(b); return }
      setError(b.error)
      return
    }

    const r = parseVoice(said, vctx, today)
    if (r.kind !== 'search' && r.kind !== 'error') learn()
    if (r.kind === 'clarify') { setVoiceAnswer(r); return }
    if (r.kind === 'error') { setError(r.error); return }
    if (r.kind !== 'search') { setScanPrefill(r.prefill); setPanel('transaksi'); return }

    /* Dipahami di HP sebelum AI, tanpa token dan tanpa internet (juga bila AvaraAI dimatikan):
       1. kalimat serupa yang pernah kamu simpan,
       2. peran kata: kata kunci jenis (beli, gaji), kata → kategori milikmu, dan kosakata bersama
          (kopi → Makan & Minum); nominal, tanggal, wallet, dan catatan dibaca parser biasa.
       Form tetap terbuka untuk diperiksa; koreksimu di form memperbarui pelajarannya. */
    if (needsNiat(said, r, { wake: true })) {
      const memo = recallLesson(said, readLessons(userId), vctx, today)
      const guess = memo ? null : guessLocal(said, { words: readWords(userId), kamus, wake, anywhere: true }, vctx, today)
      const hit = memo?.prefill ?? (guess && withLearn(guess.prefill, said, vctxWithDebts(vctx), today))
      if (hit) {
        noteHit(userId)
        setVoiceAnswer(null)
        setScanPrefill(hit)
        setPanel('transaksi')
        return
      }
    }

    /* Tidak dikenali parser lokal, pelajaran, maupun kebiasaan suara: baru sekarang AI dilibatkan,
       bila ucapannya layak (`needsNiat`: ada nominal, perintah buat data, atau kalimat hutang) dan
       AvaraAI menyala. Selain itu pencarian berjalan seperti biasa (tanpa token).
       Gagal/timeout/tak masuk akal → kembali ke pencarian; pesan hanya muncul bila pengguna
       memang menyapa AvaraAI, selebihnya diam-diam (ia tidak merasa memanggil AI). */
    const route = aiRoute({ wake, enabled: aiOn(), text: said, result: r })
    if (route === 'local') { showCari(r.query, spoken); return }
    if (route === 'off') {
      setVoiceAnswer({
        title: 'Avara AI mati',
        value: 'Belum diaktifkan',
        detail: 'Nyalakan di Profil → Pengaturan → Avara AI, atau ucapkan perintah catat seperti biasa.',
      })
      return
    }

    const seq = ++niatSeq.current
    setVoiceAnswer({
      title: 'Memahami ucapan',
      value: 'Sebentar…',
      detail: 'Menerjemahkan kalimat ke isian form.',
    })
    const n = await askNiat(said, vctx, today, (body) =>
      supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
        if (error) throw error
        return data
      }))
    if (seq !== niatSeq.current) return
    setVoiceAnswer(null)

    if (n?.kind === 'catat') {
      /* Pola kalimat dibawa di prefill; baru diingat setelah form ini disimpan. */
      setScanPrefill(withLearn(n.prefill, said, vctxWithDebts(vctx), today))
      setPanel('transaksi')
      return
    }
    if (n?.kind === 'debtCreate' || n?.kind === 'debtPay') {
      setFocusDebt(null)
      setDebtVoice(n)
      setPanel('hutang-piutang')
      return
    }
    if (n?.kind === 'newCategory') {
      setCategoryPrefill({ name: n.name, kind: n.categoryKind || 'pengeluaran' })
      setPanel('kategori')
      return
    }
    if (n?.kind === 'newWallet') {
      setWalletPrefill({ name: n.name, kind: n.walletKind || 'bank' })
      setPanel('wallet')
      return
    }
    if (n?.kind === 'newBudget') {
      openRencana({ sub: 'anggaran', budgetPrefill: { name: n.name, amount: n.amount } })
      return
    }
    if (n?.kind === 'error') { setError(n.error); return }
    if (n?.kind === 'unsupported') {
      if (!wake) { showCari(r.query, spoken); return }
      setVoiceAnswer({
        title: 'Avara AI',
        value: 'Belum bisa membantu',
        detail: 'Aku membantu mencatat transaksi, hutang/piutang, serta membuat kategori, wallet, dan anggaran. Untuk transaksi sebutkan juga nominalnya.',
      })
      return
    }
    /* AvaraAI dipanggil tetapi tidak menghasilkan isian yang bisa dipakai (jaringan, kunci, atau
       keluaran tidak masuk akal): beri tahu, lalu tampilkan pencarian seperti biasa. */
    if (wake) toast.info('Avara AI belum bisa memahami kalimat ini, jadi ditampilkan sebagai pencarian.', { id: 'avaraai-fail', duration: 4000 })
    showCari(r.query, spoken)
  }

  /* Pindah kategori massal dari suara: opsional membuat aturan kategori dulu (supaya transaksi berikutnya ikut),
     lalu memakai jalur ubah-kategori-massal Riwayat (online saja, ada Urungkan). */
  const pindahMassal = async (a, denganAturan) => {
    if (denganAturan) {
      const { error } = await insertRule({ kind: a.catKind, keyword: rapikanKata(a.keyword), categoryId: a.categoryId })
      if (error?.code === '23505') toast.info('Aturan untuk kata ini sudah ada', { id: 'aturan:ada', duration: 3000 })
      else if (error && !aturanTabelHilang(error)) setError(aturanError(error))
    }
    await bulkCategory(a.rows, a.categoryId)
  }

  /* Ketukan chip klarifikasi: koreksi diingat untuk ucapan berikutnya, lalu pilihan
     itu langsung dipakai (jawabannya sudah dihitung / prefill-nya sudah siap).
     "Tetap catat" pada klarifikasi catat membuka form apa adanya. */
  const pickVoice = (opt) => {
    const a = voiceAnswer
    setVoiceAnswer(null)
    if (!a) return
    if (a.kind === 'deleteTx') {
      if (opt?.id === 'hapus') remove(a.tx)
      return
    }
    if (a.kind === 'bulkCategory') {
      if (opt?.id === 'pindah' || opt?.id === 'pindah_aturan') pindahMassal(a, opt.id === 'pindah_aturan')
      return
    }
    if (a.kind === 'txPick') {
      if (opt?.answer) setVoiceAnswer(opt.answer)
      return
    }
    if (a.batch) {
      if (opt) { saveAlias(userId, a.heard, opt.kind, opt.id); onVoice(a.text, { skipRapi: true }) }
      return
    }
    if (!opt) {
      if (a.prefill) { setScanPrefill(a.prefill); setPanel('transaksi') }
      return
    }
    /* `scope` (mis. "Semua waktu") hanya melebarkan jawaban, bukan koreksi kata: tidak diingat. */
    if (opt.kind !== 'scope') saveAlias(userId, a.heard, opt.kind, opt.id)
    if (opt.answer?.kind === 'editTx') { onEdit(opt.answer.tx); return }
    if (opt.answer) { setVoiceAnswer(opt.answer); return }
    if (opt.prefill) { setScanPrefill(opt.prefill); setPanel('transaksi') }
  }

  /* Pencarian suara: ada hasil → kartu ringkas (ucapan, filter, jumlah, tiga teratas); tanpa hasil
     atau tanpa kata kunci → panel Cari seperti dulu, karena panel itulah yang menampilkan keadaan
     kosong, saran, dan hasil yang mirip. */
  const showCari = (query, heard) => {
    const a = cariAnswer(query, { txs: sortedTxs, trades: view.trades, investments: view.investments, accName, catName, heard })
    if (a) { setVoiceAnswer(a); return }
    setSearchQuery(query)
    setPanel('cari')
  }
  /* Tombol di kartu hasil pencarian: buka panel Cari penuh, atau dengarkan lagi (seperti ketuk singkat). */
  const actVoice = (act) => {
    const a = voiceAnswer
    setVoiceAnswer(null)
    if (!a) return
    if (act.id === 'open') { setSearchQuery(a.query); setPanel('cari'); return }
    if (act.id === 'again') { startVoice(null); tapVoice() }
  }
  return { onVoice, pickVoice, actVoice }
}
