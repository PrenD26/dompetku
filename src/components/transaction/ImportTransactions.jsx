import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { ask } from '../../lib/view/confirm'
import { batalkanImpor, pesanBatal, ringkasBatal, saldoAwalLama } from '../../lib/impor/batal'
import { toast, useToastFrom } from '../../lib/view/toast'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { downloadCsv } from '../../lib/impor/csv'
import { rulesFromTransactions, suggestCategory } from '../../lib/finance/rules'
import { aturanSendiri } from '../../lib/finance/kategoriAturan'
import {
  readImportFile, finalizeRows, markDuplicates, dedupeKey,
  findTransferPairs, planSaldo, matchName,
  pairByRef, markPairDuplicates, splitPockets, planKantong,
} from '../../lib/impor/impor'
import {
  detectWalletFromLegal, enrichRows, headText, identifyWallet, matchWallet, revertAi,
} from '../../lib/impor/statementAi'
import { smartParse } from '../../lib/impor/bacaTabel'
import { bacaLayar, isGambar, pasangIsiSaldo, sidik, MAX_GAMBAR } from '../../lib/impor/layar'
import { asalBaris, gabungEdit } from '../../lib/impor/gabungEdit'
import MoneyInput from '../ui/MoneyInput'
import { gambarKeDataUrl } from '../../lib/impor/gambar'
import {
  prepareReconciliation, decideReconciliation, withReconInclude, pendingCandidates,
  highConfidencePending, confirmHighConfidence, setReconUseBankNote, rowStatementStatus,
  summaryReconciliation, findMissingFromStatement, statementBalanceCheck,
  remapFingerprint,
} from '../../lib/impor/rekonsiliasi'
import {
  emptyBatch, startBatch, isMulti, remaining, record, advance as advanceBatch, lastOk,
  current, susunBerkas, tambahBerkas,
} from '../../lib/impor/antrean'
import { bacaDraf, simpanDraf, hapusDraf, tandaiSusulan } from '../../lib/impor/draf'
import { cariSerupa, pakaiKategori } from '../../lib/impor/serupa'
import ImportSerupa from './ImportSerupa'
import { Sheet } from '../ui/PanelParts'
import { walletKind } from '../../lib/util/walletLogo'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'
import { planInduk } from '../../lib/finance/walletInduk'
import { walletKey } from '../../lib/util/walletDraft'
import { timeLabel } from '../../lib/util/dates'
import { aiOn } from '../../lib/view/avaraAi'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { KLABEL, KCARD } from '../layout/KelolaHead'
import Collapse from '../ui/Collapse'
import WalletMark from '../wallet/WalletMark'
import { akhirDariKepala } from '../../lib/finance/walletKartu'
import { PickerLayer } from '../wallet/WalletPick'
import { BottomSheet } from '../wallet/WalletSheets'

import {
  fmtDay, shortDate, chipCls, pickCls, PAGE, MODES,
  isPicked, rowEffect, pairOtherId, NEW, KIND_TEXT, makePending,
  releasePair, remapRow, rpcMissing, reconRpcMissing,
} from './importHelpers'
import { BatchChip, ImportSteps } from './ImportChrome'
import { ImportDoneStage, ImportSavingStage, ImportBusyStage, ImportPickStage, ImportPasswordStage } from './ImportStages'
import {
  tag, tagSoft, tagWarn, actPri, actSec, actGhost, confText, reconTag, tileFor,
} from './ImportReviewBits'
import {
  ImportBackBtn, ImportNewWalletForm, ImportWalletPick, ImportRowEdit,
} from './ImportSheets'

export default function ImportTransactions({
  accounts = [], categories = [], txs = [], rules = null, trades = [], investments = [], openings = [], takenNames = [],
  userId = null, online = true, initialFile = null, shared = null, onShared, askAi, onDone, onClose,
}) {
  const [stage, setStage] = useState(initialFile ? 'busy' : 'pick')
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [warnings, setWarnings] = useState([])
  const [fileName, setFileName] = useState('')
  const [account, setAccount] = useState('')
  const [unsigned, setUnsigned] = useState('pengeluaran')
  const [saldoMode, setSaldoMode] = useState('samakan')
  const [showAll, setShowAll] = useState(false)
  const [showWarn, setShowWarn] = useState(false)
  const [edit, setEdit] = useState(-1)
  const [showTime, setShowTime] = useState(false)
  useEffect(() => { setShowTime(false) }, [edit])
  const [progress, setProgress] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  /* PDF berpassword yang menunggu password: { file, wrong }. Password tidak disimpan di state ini. */
  const [pw, setPw] = useState(null)
  const [extra, setExtra] = useState([])        // wallet baru (belum/sudah dibuat) di luar `accounts`
  const [detected, setDetected] = useState(null) // wallet yang dikenali dari berkas: { id, name, kind, existing }
  const [pockets, setPockets] = useState(null)  // statement berkantong (Krom): daftar kantong, tiap kantong satu wallet
  const [aiInfo, setAiInfo] = useState(null)
  const [newFor, setNewFor] = useState(null)    // null | 'default' | indeks baris
  const [pickFor, setPickFor] = useState(null)  // daftar wallet berikon terbuka: null | 'default' | indeks baris
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState(null)
  const fileRef = useRef(null)
  const addRef = useRef(null)
  /* Bacaan screenshot yang sudah berhasil, dan antrean sebelum menambah screenshot (untuk kembali bila gagal). */
  const shotCache = useRef(new Map())
  const backRef = useRef(null)
  const [draft, setDraft] = useState(() => bacaDraf(userId))
  const [leaving, setLeaving] = useState(false)          // dialog "Keluar dari impor?"
  const [offer, setOffer] = useState(null)               // indeks baris yang kategorinya baru dipilih
  const [similarOpen, setSimilarOpen] = useState(false)
  const [actual, setActual] = useState('')               // saldo di aplikasi bank/e-wallet (opsional)
  const [fixOpening, setFixOpening] = useState(false)
  const autoRan = useRef(false)
  const sharedRan = useRef(0)
  const [masuk, setMasuk] = useState(null)   // berkas dari menu Bagikan yang menunggu keputusan soal draf
  /* Antrean berkas (lihat lib/impor/antrean.js). `batchRef` selalu terbaru, dipakai di dalam parse yang
     berjalan lintas render; `batch` hanya untuk menggambar layar. `syncing` = data aplikasi sedang dimuat
     ulang setelah menyimpan, jadi berkas berikutnya belum boleh dibaca (duplikat dan wallet barunya). */
  const [batch, setBatchState] = useState(emptyBatch)
  const batchRef = useRef(batch)
  const setBatch = (b) => { batchRef.current = b; setBatchState(b) }
  const [syncing, setSyncing] = useState(false)
  /* Layar membaca: { name, size, step (0..3), rows, bank, dup, pair }. */
  const [reading, setReading] = useState(null)
  /* Avara AI di latar: null | { done, all }. Nomor putaran menghentikan putaran lama
     (berkas diganti, Lewati, panel ditutup); hasilnya yang terlambat dibuang. */
  const [aiRun, setAiRun] = useState(null)
  const aiId = useRef(0)
  const parseId = useRef(0)
  const prevLinesRef = useRef([])
  const [history, setHistory] = useState([])
  const [showMatched, setShowMatched] = useState(false)
  const [showMissing, setShowMissing] = useState(false)
  const [noteConfirm, setNoteConfirm] = useState(-1)
  /* Panel ditutup: hentikan Avara AI. parseId sengaja tidak dinaikkan di sini (StrictMode menjalankan
     cleanup sekali saat mount, padahal berkas awal sudah mulai dibaca). */
  useEffect(() => () => { aiId.current++ }, [])
  const seenKeys = useMemo(() => new Set((txs || []).map(dedupeKey)), [txs])
  const aiCount = useMemo(() => ({
    noted: rows.filter((r) => r.noteAi).length,
    categorized: rows.filter((r) => r.categoryAi).length,
  }), [rows])

  const walletList = useMemo(
    () => [...accounts, ...extra.filter((w) => !accounts.some((a) => a.id === w.id))],
    [accounts, extra]
  )
  const isTaken = (name) => {
    const k = walletKey(name)
    return takenNames.some((n) => walletKey(n) === k) || walletList.some((w) => walletKey(w.name) === k)
  }
  const defaultAccount = useMemo(() => {
    const tunai = accounts.find((a) => a.kind === 'tunai')
    return (tunai ?? accounts[0])?.id ?? ''
  }, [accounts])

  useEffect(() => { setAccount((v) => v || defaultAccount) }, [defaultAccount])

  const stopAi = () => { aiId.current++; setAiRun(null) }

  /* Hasil satu paket Avara AI diterapkan ke baris yang sedang diperiksa. Baris dicocokkan lewat `_k`, bukan
     indeks. Keterangan yang sudah diubah pengguna dan kategori yang sudah terisi tidak ditimpa. */
  const applyAi = (base, patches) => {
    if (!patches.length) return
    const byKey = new Map(patches.map((p) => [base[p.i]?._k, { p, orig: base[p.i] }]))
    setRows((rs) => rs.map((r) => {
      const hit = byKey.get(r._k)
      if (!hit) return r
      let o = r
      if (hit.p.note && !r.noteAi && r.note === hit.orig.note) o = { ...o, rawNote: r.note, note: hit.p.note, noteAi: true }
      if (hit.p.category_id && !o.category_id) o = { ...o, category_id: hit.p.category_id, categoryGuessed: true, categoryAi: true }
      /* Impor lama dengan AI menyimpan keterangan yang sudah rapi: cek duplikat lagi dengan keterangan baru. */
      if (o !== r && o.noteAi && o.include && !o.duplicate && seenKeys.has(dedupeKey(o))) {
        const key = dedupeKey(o)
        const found = (txs || []).find((t) => t && t.id && !t.pending && dedupeKey(t) === key)
        o = { ...o, duplicate: true, include: false }
        if (o.recon) {
          o.recon = {
            ...o.recon, status: 'matched', decision: 'match', auto: true, confidence: 'tinggi',
            txId: found?.id || null, aiDuplicate: true,
          }
        }
      }
      return o
    }))
  }

  const startAi = async (base) => {
    const id = ++aiId.current
    const live = () => id === aiId.current
    setAiRun({ done: 0, all: 0 })
    const res = await enrichRows(base, {
      categories, online, invoke: askAi, today: new Date().toLocaleDateString('en-CA'),
      shouldStop: () => !live(),
      onChunk: (patches, prog) => {
        if (!live()) return
        applyAi(base, patches)
        setAiRun(prog)
      },
    })
    if (!live()) return
    setAiRun(null)
    setAiInfo(res.failed || res.skipped ? { failed: res.failed, skipped: res.skipped } : null)
  }

  /* Ulangi pencocokan setelah wallet baris berubah. Keputusan pengguna pada baris yang
     wallet-nya tetap dipertahankan; baris yang pindah wallet dicocokkan ulang dari awal.
     Baris yang tadinya dipasangkan ke catatan lama dilepas karena arah wallet-nya berubah. */
  const reconcileNow = (list, wallets = walletList, prev = list) => {
    const keyOf = (r, i) => r?._k ?? `i${i}`
    const prevByKey = new Map()
    prev.forEach((r, i) => { if (r) prevByKey.set(keyOf(r, i), r) })
    const cleaned = list.map((r, i) => {
      const old = prevByKey.get(keyOf(r, i))
      if (!old) return r
      if (old.account_id === r.account_id) {
        /* Baris yang sudah diputuskan dicocokkan ulang sebagai baris belum diputuskan
           (include dikembalikan) lalu keputusan lamanya dipasang lagi di bawah. */
        if (old.recon?.status === 'candidate' && old.recon.decision) {
          let next = r
          if (next.pair?.source === 'existing') next = { ...next, pair: null, pairedWith: undefined }
          if (next.include === false) next = { ...next, include: true }
          return next
        }
        return r
      }
      if (r.pairedInto != null) return r
      let next = { ...r, include: true }
      if (next.pair?.source === 'existing') next = { ...next, pair: null, pairedWith: undefined }
      if (next.pair?.source === 'file') return next
      const dup = seenKeys.has(dedupeKey(next))
      return { ...next, duplicate: dup, include: !dup }
    })
    const next = prepareReconciliation({
      rows: cleaned, txs, trades, accounts: wallets, previousLines: prevLinesRef.current, investments, meta,
    }).rows
    const targetOf = (rec) => (rec?.kind === 'trade' ? rec.tradeId : (rec?.transfer?.txId ?? rec?.txId ?? null))
    return next.map((r, i) => {
      const old = prevByKey.get(keyOf(r, i))
      if (!old || old.account_id !== r.account_id) return r
      const prevRec = old.recon
      if (!prevRec?.decision || r.recon?.status !== 'candidate') return r
      if (prevRec.decision === 'match') {
        if (prevRec.kind !== r.recon.kind || targetOf(prevRec) !== targetOf(r.recon)) return r
        return decideReconciliation([r], 0, 'match', { useBankNote: prevRec.useBankNote })[0]
      }
      if (prevRec.decision === 'new' || prevRec.decision === 'ignore') {
        return decideReconciliation([r], 0, prevRec.decision)[0]
      }
      return r
    })
  }

  const fetchPreviousLines = async (pool, list) => {
    const realPool = pool.filter((a) => a?.id && !String(a.id).startsWith('baru:'))
    const dates = list.map((r) => r.date).filter(Boolean).sort()
    if (!realPool.length || !dates.length) return []
    try {
      let q = supabase.from('statement_lines')
        .select('fingerprint,status,tx_id,trade_id')
        .in('account_id', realPool.map((a) => a.id))
        .gte('occurred_on', dates[0]).lte('occurred_on', dates[dates.length - 1])
      if (userId) q = q.eq('user_id', userId)
      const { data, error } = await q
      return !error && Array.isArray(data) ? data : []
    } catch { return [] }
  }

  const parse = async (file, password) => {
    const run = ++parseId.current
    const stale = () => run !== parseId.current
    /* Menambah screenshot: baris, wallet, dan pilihan yang sedang diperiksa dipertahankan. */
    const keep = backRef.current ? { rows, account, extra, aiStopped: !!aiRun } : null
    stopAi()
    setReading({ name: file.name || 'berkas', size: file.size, step: 0 })
    setStage('busy')
    setError('')
    setProgress('')
    try {
      const ai = aiOn() && online && typeof askAi === 'function'
      /* Pembaca lokal dulu; bila susunan berkas belum dikenal: susunan bank yang pernah dipelajari, lalu
         Avara AI (hasilnya dicocokkan dengan saldo/ringkasan bank sebelum dipakai). */
      if (file.gambar && !ai) throw new Error('Membaca screenshot butuh Avara AI menyala dan internet.')
      const doc = file.gambar ? { src: 'layar' } : await readImportFile(file, { password })
      if (stale()) return
      const res = file.gambar ? await bacaLayar(file.gambar, {
        invoke: askAi, toDataUrl: gambarKeDataUrl, today: new Date().toLocaleDateString('en-CA'), cache: shotCache.current,
        onProgress: (done, all) => { if (stale()) throw new Error('batal'); setReading((r) => ({ ...r, via: 'layar', prog: { done, all } })) },
      }) : await smartParse(doc, {
        opts: { fallbackKind: unsigned },
        ai: { enabled: ai, invoke: askAi },
        profiles: online ? {
          find: async (prints) => {
            if (!prints.length) return []
            const { data, error } = await supabase.from('impor_profil').select('profil')
              .in('fp', prints.slice(0, 60)).order('dibuat', { ascending: false }).limit(10)
            if (error) throw error
            return (data || []).map((d) => d.profil)
          },
          save: async (layout) => {
            const { error } = await supabase.from('impor_profil').upsert({ fp: layout.fp, profil: layout }, { onConflict: 'fp,dibuat_oleh' })
            if (error) throw error
          },
        } : {},
        onStage: (via, prog) => { if (!stale()) setReading((r) => ({ ...r, via, prog: prog || null })) },
      })
      if (stale()) return
      setReading((r) => ({ ...r, step: 1, rows: res.rows.length }))

      /* Wallet dari berkas. Nama di kolom "wallet" yang belum ada dibuatkan wallet baru; kepala dokumen
         ("SeaBank", "GoPay", …) menentukan wallet bawaan bagi baris yang tidak menyebut wallet. Wallet yang
         sudah ada dipakai; yang belum ada hanya disiapkan, dibuat saat menyimpan. */
      const known = accounts
      const made = new Map((keep?.extra || []).map((w) => [w.id, w]))
      const takenNow = (name) => {
        const k = walletKey(name)
        return takenNames.some((n) => walletKey(n) === k) || known.some((a) => walletKey(a.name) === k)
      }
      const prepare = (name, kind) => {
        const w = makePending(name, kind)
        if (!made.has(w.id) && !takenNow(name)) made.set(w.id, w)
        return made.get(w.id) || null
      }
      for (const r of res.rows) {
        const n = String(r.wallet_name || '').trim()
        if (n && !matchName(known, n)) prepare(n)
      }
      const found = await identifyWallet(headText(res.head || []), { enabled: ai, online, invoke: askAi })
      if (stale()) return

      /* Statement berkantong (Krom): tiap kantong jadi wallet sendiri ("Krom · Tumbas Rokok"). Nama bank untuk
         awalannya dari kepala dokumen, atau dari baris "PT … Bank" di kaki halaman bila namanya hanya logo. */
      const bankFound = found || (doc.src === 'pdf' ? detectWalletFromLegal(doc.pages) : null)
      let rowsIn = res.rows
      let pocketList = null
      const sp = splitPockets(res.rows, res.meta, { bank: bankFound?.name || '' })
      if (sp.split) {
        const list = sp.pockets.map((p) => {
          const have = known.find((a) => walletKey(a.name) === walletKey(p.walletName))
          const w = have || prepare(p.walletName, bankFound?.kind || 'bank')
          return w ? { ...p, accountId: w.id } : null
        })
        if (list.every(Boolean)) { rowsIn = sp.rows; pocketList = list }
      }

      let target = null
      let info = null
      if (found && !pocketList) {
        const have = matchWallet(known, found.name)
        target = have || prepare(found.name, found.kind)
        /* 4 digit terakhir dari kepala MENTAH (sebelum disamarkan) di perangkat ini; hanya 4 digit yang dipakai. */
        if (target) info = { id: target.id, name: have?.name || found.name, kind: found.kind, existing: !!have, akhir: akhirDariKepala(res.head || [], found.kind) }
      }
      setDetected(info)
      setPockets(pocketList)
      setReading((r) => ({ ...r, step: 2, bank: info?.name || (pocketList && bankFound?.name) || null }))
      const pool = [...known, ...made.values()]
      /* Berkas ke-2 dst. di antrean tidak mewarisi wallet bawaan berkas sebelumnya. */
      const fallbackAccount = pocketList ? pocketList[0].accountId : (target?.id || (batchRef.current.i > 0 ? '' : account) || defaultAccount)
      if (keep) setAccount(keep.account)
      else if (target) setAccount(target.id)
      else if (pocketList) setAccount(pocketList[0].accountId)
      setExtra([...made.values()])

      const fin = finalizeRows(rowsIn, {
        accounts: pool,
        categories,
        fallbackAccount: keep?.account || fallbackAccount,
        fallbackCategory: '',
      })
      /* Aturan merchant dari riwayat hanya MENGISI baris yang masih kosong.
         Kolom "kategori" di berkas dan nama kategori di keterangan tetap
         menang; baris hasil tebakan ditandai supaya bisa diperiksa. */
      const learned = [...aturanSendiri(rules), ...rulesFromTransactions(txs)]
      const catById = new Map(kategoriPilihan(categories).map((c) => [c.id, c]))
      const withCat = fin.map((r) => {
        if (r.category_id || !r.note || r.kind === 'transfer') return r
        const id = suggestCategory(r.note, r.kind, learned)
        const cat = id ? catById.get(id) : null
        if (!cat || cat.kind !== r.kind) return r
        return { ...r, category_id: id, categoryGuessed: true }
      })
      /* Pemindahan saldo antar kantong dipasangkan lewat kode referensi SEBELUM mencari duplikat, supaya kedua
         sisinya tidak dinilai sendiri-sendiri. */
      const isi = pasangIsiSaldo(pairByRef(withCat, pool), pool, txs)
      const withRef = isi.rows
      const withDup = markPairDuplicates(markDuplicates(withRef, txs), txs)
      const withPairs = findTransferPairs(withDup, txs, pool)
      let ready = withPairs.map((r) => (
        r.kind === 'transfer' && !r.pair ? { ...r, kind: 'pengeluaran', wasTransfer: true } : r
      ))

      ready = ready.map((r, i) => ({ ...r, _k: i, asal: asalBaris(r) }))
      setReading((r) => ({ ...r, step: 3, dup: ready.filter((x) => x.duplicate).length, pair: ready.filter((x) => x.pair).length }))

      /* Riwayat mutasi yang pernah disimpan: baris yang sudah dicocokkan/diabaikan tidak
         ditanyakan lagi saat statement yang sama diimpor ulang. Bila migrasi belum jalan,
         pembacaan gagal dan dianggap belum ada riwayat. */
      const previousLines = await fetchPreviousLines(pool, ready)
      if (stale()) return
      prevLinesRef.current = previousLines

      const metaNow = res.meta ?? null
      const recon = prepareReconciliation({
        rows: ready, txs, trades, accounts: pool, previousLines,
        investments, meta: metaNow,
      })
      setAiInfo(null)
      const merged = keep ? gabungEdit(keep.rows, recon.rows) : { rows: recon.rows, fresh: [] }
      setRows(merged.rows)
      setMeta(metaNow)
      setWarnings([...(res.warnings || []), ...isi.warnings])
      setFileName(file.name || 'berkas')
      setShowAll(recon.rows.length <= 200)
      if (!keep) { setSaldoMode('samakan'); setActual(''); setFixOpening(false) }
      setResult(null)
      setEdit(-1)
      setNewFor(null)
      setPickFor(null)
      setProgress('')
      backRef.current = null
      setOffer(null)
      setStage('review')
      /* Avara AI terakhir, SETELAH duplikat, pasangan transfer, dan kandidat rekonsiliasi dicari
         (semuanya bergantung pada keterangan asli bank), dan di latar: layar periksa sudah terbuka. */
      /* Saat menambah: hanya baris baru (plus yang belum sempat dirapikan) yang dikirim ke AI. */
      const fresh = new Set(merged.fresh)
      const forAi = keep
        ? merged.rows.filter((r, i) => fresh.has(i) || (keep.aiStopped && !r.noteAi && !r.diubah))
        : merged.rows
      if (ai && forAi.length) startAi(forAi)
    } catch (e) {
      if (stale()) return
      setProgress('')
      const msg = e?.message || 'Gagal membaca berkas.'
      if (e?.code === 'PDF_PASSWORD' || e?.code === 'PDF_PASSWORD_SALAH') {
        /* Antrean berhenti di berkas ini sampai password diisi atau berkas dilewati. */
        setReading(null)
        setPw({ file, wrong: e.code === 'PDF_PASSWORD_SALAH' })
        setStage('password')
        return
      }
      /* Gagal saat menambah screenshot: daftar yang sedang diperiksa tetap ada. */
      if (backRef.current) {
        setError(msg)
        return backToReview()
      }
      if (isMulti(batchRef.current)) {
        /* Berkas yang gagal dibaca tidak menghentikan antrean: dicatat, lalu lanjut ke berikutnya. */
        setError(`${file.name || 'Berkas'}: ${msg}`)
        return nextFile({ name: file.name || 'berkas', status: 'gagal', reason: msg })
      }
      setError(msg)
      setStage('pick')
    }
  }

  useEffect(() => {
    if (!initialFile || autoRan.current) return
    autoRan.current = true
    begin([initialFile])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile])

  /* Riwayat statement terakhir di layar pilih berkas (hanya bila tabelnya sudah ada). */
  useEffect(() => {
    if (stage !== 'pick' || !online) return
    let alive = true
    let q = supabase.from('statement_imports')
      .select('id,file_name,period_from,period_to,line_count,matched_count,imported_count,ignored_count,created_at')
      .order('created_at', { ascending: false }).limit(5)
    if (userId) q = q.eq('user_id', userId)
    Promise.resolve(q).then(({ data, error }) => {
      if (alive && !error && Array.isArray(data)) setHistory(data)
    }).catch(() => {})
    return () => { alive = false }
  }, [stage, online, userId])

  /* Hapus semua transaksi yang dibuat satu kali impor (fungsi database `batalkan_impor`). */
  const batalkan = async ({ id, file, imported }) => {
    const ya = await ask(pesanBatal({ file, imported }), { title: 'Batalkan impor?', confirm: 'Batalkan impor', danger: true })
    if (!ya) return false
    const r = await batalkanImpor(supabase, id)
    if (!r.ok) { toast.error(r.pesan); return false }
    toast.success(ringkasBatal(r.res))
    setHistory((h) => h.filter((x) => x.id !== id))
    Promise.resolve(onDone?.()).catch(() => {})
    return true
  }

  const pickFile = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    begin(files)
  }

  /* Semua screenshot yang dipilih sekaligus = SATU berkas (digabung jadi satu daftar). */
  const begin = (files) => {
    const b = startBatch(susunBerkas(files, isGambar))
    if (!b.files.length) return
    backRef.current = null
    setBatch(b)
    parse(b.files[0])
  }

  const backToReview = () => {
    setBatch(backRef.current)
    backRef.current = null
    setReading(null)
    setStage('review')
  }

  /* Tombol "Tambah" di layar periksa. */
  const addFiles = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    tambah(files)
  }
  const tambah = (files) => {
    const before = batchRef.current
    const { batch: next, ulang } = tambahBerkas(before, files, isGambar)
    if (next === before) return
    if (!ulang) {
      setBatch(next)
      toast.success(`${next.files.length - before.files.length} berkas masuk antrean, dibaca setelah yang ini disimpan`)
      return
    }
    const file = current(next)
    if (file.gambar.length > MAX_GAMBAR) return setError(`Maksimal ${MAX_GAMBAR} screenshot sekali impor.`)
    backRef.current = before
    setBatch(next)
    parse(file)
  }

  /* Berkas dari menu Bagikan. Layar periksa: screenshot ditambahkan (editan tetap), dokumen masuk antrean. Sedang membaca atau menyimpan: ditolak.
     Ada draf tersimpan: tanya dulu, karena impor baru akan menimpanya. */
  useEffect(() => {
    if (!shared || sharedRan.current === shared.token) return
    sharedRan.current = shared.token
    onShared?.()
    if (stage === 'review') return tambah(shared.files)
    if ((stage !== 'pick' && stage !== 'done') || syncing) {
      toast.error('Impor lain masih diproses. Bagikan lagi setelah selesai.')
      return
    }
    if (stage === 'done') reset()
    if (bacaDraf(userId)) setMasuk(shared.files)
    else begin(shared.files)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared])

  /* Catat hasil berkas yang baru selesai (kalau ada), lalu baca berkas berikutnya. Di ujung antrean:
     ada yang berhasil → layar selesai (ringkasan semua berkas), kalau tidak → kembali ke pilih berkas. */
  const nextFile = (entry = null) => {
    let b = batchRef.current
    if (entry) b = record(b, entry)
    if (remaining(b) > 0) {
      b = advanceBatch(b)
      setBatch(b)
      setAccount(defaultAccount)
      parse(b.files[b.i])
      return
    }
    setBatch(b)
    const ok = lastOk(b.log)
    if (ok?.result) { setResult(ok.result); setStage('done') }
    else { setBatch(emptyBatch()); setStage('pick') }
  }
  const skipFile = () => { stopAi(); hapusDraf(userId); setDraft(null); nextFile({ name: fileName, status: 'lewati' }) }
  const skipLocked = () => {
    const name = pw?.file?.name || 'berkas'
    setPw(null)
    if (isMulti(batchRef.current)) nextFile({ name, status: 'lewati', reason: 'PDF berpassword' })
    else { setBatch(emptyBatch()); setStage('pick') }
  }
  const openLocked = (password) => {
    const file = pw?.file
    setPw(null)
    if (file) parse(file, password)
  }

  const patch = (i, p) => {
    /* Kategori yang dipilih sendiri ditandai, lalu ditawarkan ke baris serupa. */
    const picked = 'category_id' in p
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p, diubah: { ...r.diubah, ...p }, ...(picked && { categoryPicked: !!p.category_id, categoryAi: false }) } : r)))
    if (picked) setOffer(p.category_id ? i : null)
  }

  const changeDefaultAccount = (id, wallets = walletList) => {
    if (id === NEW) return openNew('default')
    setAccount(id)
    setRows((rs) => reconcileNow(rs.map((r) => (r.accountMatched ? r : { ...r, account_id: id })), wallets, rs))
  }

  const openNew = (target) => { setNewFor(target); setNewName(''); setNewKind(null) }
  const closeNew = () => { setNewFor(null); setNewName(''); setNewKind(null) }
  const assignWallet = (target, id, wallets = walletList) => {
    if (target === 'default') changeDefaultAccount(id, wallets)
    else setRows((rs) => reconcileNow(rs.map((r, j) => (j === target ? { ...r, account_id: id, accountMatched: true } : r)), wallets, rs))
  }
  const setDecision = (idx, decision, opts) => {
    setNoteConfirm(-1)
    setRows((rs) => decideReconciliation(rs, idx, decision, opts))
  }
  /* Wallet dipilih (atau dibuat): daftar wallet menutup. Dari kartu wallet seluruh lembar ikut menutup;
     dari lembar ubah baris, isinya kembali ke formulir baris. */
  const addNew = () => {
    const name = newName.replace(/\s+/g, ' ').trim().slice(0, 30)
    if (!name) return
    const same = walletList.find((w) => walletKey(w.name) === walletKey(name))
    if (same) { assignWallet(newFor, same.id); closeNew(); setPickFor(null); return }
    if (isTaken(name)) return setError('Nama itu dipakai wallet yang diarsipkan. Pulihkan wallet itu atau pakai nama lain.')
    const w = makePending(name, newKind || walletKind(name))
    setExtra((e) => [...e, w])
    assignWallet(newFor, w.id, [...walletList, w])
    closeNew()
    setPickFor(null)
  }
  const flipKind = (id, kind) => setExtra((e) => e.map((w) => (w.id === id ? { ...w, kind } : w)))

  /* Lembar bawah: ubah satu baris, atau (dari kartu wallet) pilih wallet tujuan. Seluruh lembar satu entri
     riwayat, jadi tombol back perangkat menutupnya. Isinya dirender dari `held.data` (potret terakhir) supaya
     tetap utuh selama animasi turun. */
  const sheetOpen = edit >= 0 || pickFor === 'default'
  const held = useHeldPanel(sheetOpen ? { edit, pickFor, newFor } : null)
  const closeSheet = () => { setEdit(-1); setPickFor(null); closeNew() }
  useViewLayer(sheetOpen, closeSheet, 'baris')

  const similar = offer == null ? [] : cariSerupa(rows, offer)
  const showOffer = !sheetOpen && similar.some((j) => !rows[j].categoryPicked)
  const applySimilar = (ids) => {
    setRows((rs) => pakaiKategori(rs, ids, rs[offer].category_id))
    setSimilarOpen(false)
    setOffer(null)
  }
  const closeSimilar = () => { setSimilarOpen(false); setOffer(null) }
  useViewLayer(similarOpen, closeSimilar, 'baris')

  /* Hasil periksa disimpan otomatis, jadi tetap ada walau aplikasi tertutup atau panel ditutup. */
  const draftData = () => ({
    rows, meta, warnings, fileName, account, saldoMode, unsigned, extra, detected, pockets, actual, fixOpening,
    shots: (current(batchRef.current)?.gambar || []).map((f) => ({
      name: f.name, size: f.size, lastModified: f.lastModified, out: shotCache.current.get(sidik(f)),
    })),
    count: rows.filter(isPicked).length,
  })
  const saveDraft = () => simpanDraf(userId, draftData(), txs)
  useEffect(() => {
    if (stage === 'review' && rows.some((r) => !r.imported)) saveDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, rows, account, saldoMode, extra, actual, fixOpening])

  /* Tombol back perangkat di layar periksa membuka dialog, bukan membuang daftar. */
  useViewLayer(stage === 'review' && !leaving, () => setLeaving(true))

  const keepDraft = () => {
    if (!saveDraft()) return setError('Draf tidak bisa disimpan di HP ini. Penyimpanan penuh atau diblokir.')
    setLeaving(false)
    reset()
    setDraft(bacaDraf(userId))
  }
  const discardDraft = () => {
    hapusDraf(userId)
    setDraft(null)
  }

  const resumeDraft = async () => {
    const d = bacaDraf(userId)
    if (!d) return setDraft(null)
    stopAi()
    const run = ++parseId.current
    setReading({ name: d.fileName || 'draf', size: 0, step: 2 })
    setStage('busy')
    /* Wallet yang waktu itu belum ada bisa saja sudah dibuat; wallet yang sudah dihapus diganti. */
    const idMap = new Map()
    const pending = (d.extra || []).filter((w) => {
      const have = accounts.find((a) => walletKey(a.name) === walletKey(w.name))
      if (have) idMap.set(w.id, have.id)
      return !have && w.pending
    })
    const pool = [...accounts, ...pending]
    const ids = new Set(pool.map((a) => a.id))
    const moved = d.rows.map((r) => {
      const m = idMap.size ? remapRow(r, idMap) : r
      return ids.has(m.account_id) ? m : { ...m, account_id: defaultAccount }
    })
    const list = tandaiSusulan(moved, d.sudah, txs)
    prevLinesRef.current = await fetchPreviousLines(pool, list)
    if (run !== parseId.current) return
    const to = (id) => idMap.get(id) || id
    setExtra(pending)
    setAccount(ids.has(to(d.account)) ? to(d.account) : defaultAccount)
    setRows(reconcileNow(list, pool, list))
    setMeta(d.meta ?? null)
    setWarnings(d.warnings || [])
    setFileName(d.fileName || 'draf')
    setDetected(d.detected ? { ...d.detected, id: to(d.detected.id) } : null)
    setPockets(d.pockets ? d.pockets.map((p) => ({ ...p, accountId: to(p.accountId) })) : null)
    setSaldoMode(d.saldoMode || 'samakan')
    setUnsigned(d.unsigned || 'pengeluaran')
    setShowAll(list.length <= 200)
    setAiInfo(null); setResult(null); setEdit(-1); setOffer(null); setReading(null)
    setActual(d.actual || ''); setFixOpening(!!d.fixOpening)
    /* Berkas aslinya tidak disimpan, tetapi bacaan screenshot iya: cukup untuk digabung dengan gambar baru. */
    const shots = (d.shots || []).filter((x) => x.out)
    const gambar = shots.map((x) => ({ name: x.name, size: x.size, lastModified: x.lastModified, type: 'image/png' }))
    gambar.forEach((f, i) => shotCache.current.set(sidik(f), shots[i].out))
    setBatch(startBatch([gambar.length ? { name: d.fileName, gambar } : { name: d.fileName }]))
    setStage('review')
  }

  const changeUnsigned = (kind) => {
    setUnsigned(kind)
    setRows((rs) => rs.map((r) => (r.kindGuessed ? { ...r, kind } : r)))
  }

  const changeKind = (i, kind) => setRows((list) => {
    const rs = list.map((r, j) => (j === i ? { ...r, diubah: { ...r.diubah, kind } } : r))
    if (kind !== 'transfer' && rs[i]?.pair) return releasePair(rs, i).map((r, j) => (j === i ? { ...r, kind, kindGuessed: false, categoryGuessed: false } : r))
    return rs.map((r, j) => (j === i ? { ...r, kind, kindGuessed: false, categoryGuessed: false, category_id: '' } : r))
  })

  const picked = rows.filter(isPicked)
  const total = picked.reduce((s, r) => s + Number(r.amount || 0), 0)
  const dupCount = rows.filter((r) => r.duplicate).length
  /* Satu pasangan = satu transaksi transfer, jadi barisnya dihitung unik. */
  const pairCount = new Set(rows.filter((r) => r.pair).map((r) => r.pair)).size
  const guessed = rows.some((r) => r.kindGuessed)
  /* `parseImportFile` mengembalikan `{ meta: { awal, akhir, … } }` — sudah
     ringkasan saldonya sendiri, bukan lagi dibungkus `saldo`. */
  const saldoMeta = meta?.saldo ?? meta ?? null

  /* Wallet yang dicocokkan: wallet yang menerima baris terbanyak. Berkas
     e-statement biasanya menyebut wallet di kolomnya sendiri, jadi pilihan
     "Wallet tujuan" hanya dipakai untuk baris yang tidak menyebut wallet. */
  const destId = useMemo(() => {
    const count = new Map()
    for (const r of picked) count.set(r.account_id, (count.get(r.account_id) || 0) + 1)
    let best = account
    let max = 0
    for (const [id, n] of count) if (n > max) { max = n; best = id }
    return best
  }, [picked, account])
  const wallet = useMemo(() => {
    const found = walletList.find((a) => a.id === destId)
    if (!found) return undefined
    /* `account_balances` tidak membawa opening_balance, padahal `planSaldo`
       menghitung saldo sekarang dari angka itu. Ambil dari daftar `openings`. */
    if (found.opening_balance != null) return found
    const row = openings.find((o) => o.id === destId)
    return row ? { ...found, opening_balance: row.opening_balance } : found
  }, [walletList, openings, destId])

  /* Baris yang mengubah saldo: yang akan disimpan, plus baris yang digabung ke
     transaksi transfer lama (`existing`) — transaksi lama itu berubah menjadi
     transfer, jadi efeknya tetap terjadi walau tidak ada baris baru. */
  const balanceRows = useMemo(
    () => rows.filter((r) => isPicked(r) || r.pair?.source === 'existing'),
    [rows]
  )

  const plan = useMemo(() => {
    if (!meta || pockets) return null
    try {
      return planSaldo({ mode: saldoMode, meta, accountId: destId, account: wallet, txs, trades, rows: balanceRows })
    } catch (e) {
      return {
        opening: null,
        openingNow: null,
        before: Number(wallet?.balance ?? 0),
        after: Number(wallet?.balance ?? 0),
        delta: 0,
        warnings: [e?.message || 'Rincian saldo tidak terbaca.'],
        failed: true,
      }
    }
  }, [meta, pockets, saldoMode, destId, wallet, txs, trades, balanceRows])

  /* Statement berkantong: saldo dihitung per wallet kantong, lalu dijumlahkan untuk kartu di atas. */
  const kantongPlans = useMemo(() => {
    if (!pockets) return null
    const full = walletList.map((a) => (a.opening_balance != null
      ? a
      : { ...a, opening_balance: openings.find((o) => o.id === a.id)?.opening_balance ?? 0 }))
    try {
      return planKantong({ mode: saldoMode, pockets, rows: balanceRows, accounts: full, txs, trades })
    } catch (e) {
      return pockets.map((p) => ({
        id: p.accountId, name: p.walletName, pocket: p.name, akhir: p.akhir, opening: null, openingNow: 0,
        before: 0, after: 0, delta: 0, selisih: 0, pending: false, failed: true,
        warnings: [e?.message || 'Rincian saldo tidak terbaca.'],
      }))
    }
  }, [pockets, saldoMode, walletList, openings, balanceRows, txs, trades])
  const bankLabel = pockets
    ? (pockets[0].bank ? `${pockets[0].bank} · ${pockets.length} kantong` : `${pockets.length} kantong`)
    : ''
  const sumKantong = (key) => (kantongPlans || []).reduce((s, k) => s + (Number(k[key]) || 0), 0)

  const before = kantongPlans ? sumKantong('before') : Number(plan?.before ?? wallet?.balance ?? 0)
  /* Berkas tanpa saldo (screenshot, CSV tanpa kolom saldo): saldo setelah impor = saldo sekarang + baris dipilih. */
  const noMeta = !meta && !pockets
  const movement = noMeta ? balanceRows.reduce((s, r) => s + (r.account_id === destId ? rowEffect(r, destId) : 0), 0) : 0
  const predicted = before + movement
  const gap = noMeta && actual !== '' ? Number(actual) - predicted : null
  const fixing = fixOpening && !!gap
  const after = kantongPlans ? sumKantong('after')
    : noMeta ? predicted + (fixing ? gap : 0) : Number(plan?.after ?? before)
  const delta = kantongPlans ? after - before : Number(plan?.delta ?? (after - before))
  const saldoWarnings = kantongPlans ? kantongPlans.flatMap((k) => k.warnings || []) : (plan?.warnings || [])
  const openingNow = plan?.openingNow ?? Number(wallet?.opening_balance ?? openings.find((o) => o.id === destId)?.opening_balance ?? 0)

  const saldoTotals = useMemo(() => {
    let masuk = 0
    let keluar = 0
    /* Berkantong: total seluruh statement; perpindahan antar kantong tidak dihitung sebagai masuk/keluar. */
    if (pockets) {
      for (const r of balanceRows) {
        if (r.pair) continue
        const n = Number(r.amount) || 0
        if (r.kind === 'pemasukan') masuk += n
        else keluar += n
      }
      return { masuk, keluar }
    }
    for (const r of balanceRows) {
      if (r.account_id !== destId) continue
      const e = rowEffect(r, destId)
      if (e > 0) masuk += e
      else keluar += -e
    }
    return { masuk, keluar }
  }, [balanceRows, destId, pockets])

  const fullWallets = useMemo(
    () => walletList.map((a) => (a.opening_balance != null
      ? a
      : { ...a, opening_balance: openings.find((o) => o.id === a.id)?.opening_balance ?? 0 })),
    [walletList, openings]
  )
  const reconSummary = useMemo(() => summaryReconciliation(rows), [rows])
  const pendingRecon = useMemo(() => pendingCandidates(rows), [rows])
  const highPending = useMemo(() => highConfidencePending(rows), [rows])
  const candidateItems = useMemo(
    () => rows.map((r, idx) => ({ r, idx })).filter((x) => x.r.recon?.status === 'candidate'),
    [rows]
  )
  const autoMatchedItems = useMemo(
    () => rows.map((r, idx) => ({ r, idx })).filter((x) => x.r.recon
      && ['matched', 'trade', 'transfer'].includes(x.r.recon.status)
      && x.r.recon.status !== 'previous'),
    [rows]
  )
  const missingItems = useMemo(
    () => findMissingFromStatement({ txs, rows, accounts: fullWallets, meta }),
    [txs, rows, fullWallets, meta]
  )
  const balanceChecks = useMemo(() => {
    if (!meta) return []
    if (pockets?.length) {
      const out = []
      for (const p of pockets) {
        const acc = fullWallets.find((a) => a.id === p.accountId)
        const tanggal = p.tanggal ?? saldoMeta?.tanggal ?? null
        if (p.akhir == null || !tanggal) continue
        const chk = statementBalanceCheck({
          accountId: p.accountId, account: acc, txs, trades, rows,
          meta: { saldo: { akhir: p.akhir, tanggal } }, cutoff: tanggal,
        })
        if (chk) out.push({ ...chk, name: p.name })
      }
      return out
    }
    const chk = statementBalanceCheck({ accountId: destId, account: wallet, txs, trades, rows, meta })
    return chk ? [{ ...chk, name: wallet?.name || 'wallet' }] : []
  }, [meta, pockets, fullWallets, destId, wallet, txs, trades, rows, saldoMeta])

  /* Pilihan massal hanya menyentuh baris baru yang memang akan diimpor; kandidat harus diputuskan
     satu per satu (kecuali sudah dipilih "catat baru"). */
  const selectableIdx = useMemo(() => {
    const set = new Set()
    rows.forEach((r, i) => {
      if (r.pairedInto != null || r.pair?.source === 'existing') return
      const rec = r.recon
      if (!rec || rec.status === 'new') { set.add(i); return }
      if (rec.status === 'candidate' && rec.decision === 'new') set.add(i)
    })
    return set
  }, [rows])
  const allSelected = selectableIdx.size > 0 && [...selectableIdx].every((i) => rows[i].include)
  const toggleAll = () => {
    const next = !allSelected
    setRows((rs) => {
      let out = rs
      for (let i = 0; i < out.length; i++) {
        if (!selectableIdx.has(i)) continue
        out = withReconInclude(out, i, next)
      }
      return out
    })
  }

  /* Langkah saldo kini satu layar dengan daftar transaksi, jadi tombol utama langsung menyimpan. */
  const save = () => {
    if (aiRun) return setError('Tunggu Avara AI selesai merapikan, atau ketuk Lewati.')
    if (!rows.length) return setError('Belum ada baris yang bisa disimpan.')
    if (pendingRecon.length) {
      return setError(`Masih ada ${pendingRecon.length} baris yang perlu diputuskan: "Ini sama", "Bukan, catat baru", atau "Abaikan".`)
    }
    if (!online) return setError('Impor butuh internet.')
    setEdit(-1)
    doImport()
  }

  const doImport = async () => {
    if (!online) return setError('Impor butuh internet.')
    const pendingNow = pendingCandidates(rows)
    if (pendingNow.length) return setError(`Masih ada ${pendingNow.length} baris yang perlu diputuskan.`)
    const chosen = rows.filter(isPicked)
    if (!chosen.length && !rows.length) return setError('Belum ada baris yang bisa disimpan.')
    const planNow = fixing ? { opening: openingNow + gap } : plan
    setStage('saving')
    setProgress('Menyiapkan…')

    /* Wallet baru dibuat PERTAMA dan hanya yang benar-benar dipakai baris terpilih (atau jadi tujuan
       penyesuaian saldo). Gagal di sini = belum ada yang tersimpan sama sekali. */
    const used = new Set()
    for (const r of chosen) {
      used.add(r.account_id)
      if (r.pair) { used.add(r.pair.fromAccountId); used.add(r.pair.toAccountId) }
    }
    for (const r of rows) {
      if (r.pair?.source === 'existing') { used.add(r.pair.fromAccountId); used.add(r.pair.toAccountId) }
    }
    if (saldoMode !== 'tetap' || fixing) used.add(destId)
    if (pockets && saldoMode !== 'tetap') pockets.forEach((p) => used.add(p.accountId))
    /* Wallet kantong baru dibuat langsung dengan saldo awal hasil rencana saldo. */
    const openingFor = (id) => {
      if (!kantongPlans || saldoMode === 'tetap') return 0
      const k = kantongPlans.find((p) => p.id === id)
      return k && Number.isFinite(k.opening) ? Math.round(k.opening) : 0
    }
    const toMake = extra.filter((w) => w.pending && used.has(w.id))
    const idMap = new Map()
    if (toMake.length) {
      setProgress('Membuat wallet baru…')
      const newRows = toMake.map((w) => ({
        name: w.name, kind: w.kind, opening_balance: openingFor(w.id),
      }))
      const { data, error: err } = await supabase.from('accounts').insert(newRows).select('id, name')
      if (err || !data?.length) {
        setStage('review')
        setError(`Wallet baru gagal dibuat: ${err?.message || 'tidak ada balasan dari server'}`)
        return
      }
      toMake.forEach((w, i) => {
        const row = data.find((d) => d.name === w.name) ?? data[i]
        if (row?.id) idMap.set(w.id, row.id)
      })
      if (idMap.size !== toMake.length) {
        setStage('review')
        setError('Wallet baru gagal dibuat: balasan server tidak lengkap.')
        onDone?.()
        return
      }
      setExtra((e) => e.map((w) => (idMap.has(w.id) ? { ...w, id: idMap.get(w.id), pending: false } : w)))
      setRows((rs) => rs.map((r) => remapRow(r, idMap)))
      setAccount((a) => idMap.get(a) || a)
    }
    const real = (id) => (id && idMap.get(id)) || id
    const realOrNull = (id) => {
      if (!id) return null
      const mapped = real(id)
      return String(mapped).startsWith('baru:') ? null : mapped
    }
    const destReal = real(destId)

    /* Setiap baris baru dapat id tetap supaya riwayat statement bisa langsung menautkannya. */
    const newTxIds = new Map()
    const payload = []
    rows.forEach((r, idx) => {
      if (!isPicked(r)) return
      const transfer = r.pair
      const id = crypto.randomUUID()
      newTxIds.set(idx, id)
      payload.push({
        id,
        kind: transfer ? 'transfer' : (r.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'),
        account_id: real(transfer ? transfer.fromAccountId : r.account_id),
        to_account_id: transfer ? real(transfer.toAccountId) : null,
        category_id: transfer ? null : (r.category_id || null),
        amount: Math.round(Number(r.amount)),
        note: (r.note || '').trim() || null,
        occurred_on: r.date,
        occurred_time: r.time || null,
      })
    })
    /* Transaksi lama yang jadi pasangan diubah MENJADI transfer. Baris pasangan
       berstatus `include:false` (tidak ikut disimpan), jadi yang dipindai adalah
       seluruh `rows`, bukan `chosen`. */
    const pairs = rows
      .filter((r) => r.pair?.source === 'existing' && r.pair.txId)
      .map((r) => ({ id: r.pair.txId, account_id: real(r.pair.fromAccountId), to_account_id: real(r.pair.toAccountId) }))
    const setOpening = (saldoMode !== 'tetap' || fixing) && !planNow?.failed && Number.isFinite(planNow?.opening)
    const opening = setOpening ? Math.round(Number(planNow.opening)) : null

    /* Tautan transaksi untuk tiap baris statement: baris baru memakai id yang baru dibuat,
       baris cocok memakai transaksi/trade lama, baris pasangan ikut transaksi pasangannya. */
    const rowTxId = new Map()
    rows.forEach((r, idx) => {
      if (newTxIds.has(idx)) { rowTxId.set(idx, newTxIds.get(idx)); return }
      const rec = r.recon || {}
      const id = rec.txId || (r.pair?.source === 'existing' ? r.pair.txId : null)
      if (id) rowTxId.set(idx, id)
    })
    rows.forEach((r, idx) => {
      if (r.pairedInto != null && rowTxId.has(r.pairedInto)) rowTxId.set(idx, rowTxId.get(r.pairedInto))
    })
    const knownTx = new Set((txs || []).filter((t) => t && t.id && !t.pending).map((t) => t.id))
    for (const id of newTxIds.values()) knownTx.add(id)
    const knownTrade = new Set((trades || []).filter((t) => t && t.id).map((t) => t.id))
    const statementLines = rows.map((r, idx) => {
      const rec = r.recon || {}
      const parentPicked = r.pairedInto == null || isPicked(rows[r.pairedInto] || {})
      const status = parentPicked ? rowStatementStatus(r) : 'ignored'
      const ignored = status === 'ignored'
      const linkedTx = ignored ? null : (rowTxId.get(idx) || null)
      const txId = linkedTx && knownTx.has(linkedTx) ? linkedTx : null
      const tradeId = status === 'trade' && rec.tradeId && knownTrade.has(rec.tradeId) ? rec.tradeId : null
      const bankNote = String(r.rawNote ?? r.note ?? '').trim() || null
      const useNote = !!rec.useBankNote && status !== 'trade' && status !== 'transfer'
        && rec.kind !== 'trade' && rec.kind !== 'transfer' && !!txId && !!bankNote
      return {
        fingerprint: remapFingerprint(rec.fingerprint || '', idMap),
        occurred_on: r.date || null,
        amount: r.amount != null && Number.isFinite(Number(r.amount)) ? Math.round(Number(r.amount)) : null,
        kind: r.kind || null,
        account_id: realOrNull(r.account_id),
        note: bankNote,
        balance: r.saldo != null && Number.isFinite(Number(r.saldo)) ? Math.round(Number(r.saldo)) : null,
        status: status === 'trade' && !tradeId ? 'ignored' : status,
        tx_id: txId,
        trade_id: tradeId,
        update_note: useNote,
      }
    })
    const dates = rows.map((r) => r.date).filter(Boolean).sort()
    const importPayload = {
      id: crypto.randomUUID(),
      wallet_id: pockets ? null : (realOrNull(destId) || null),
      file_name: fileName || null,
      period_from: dates[0] || null,
      period_to: dates[dates.length - 1] || null,
      closing_balance: saldoMeta?.akhir != null && Number.isFinite(Number(saldoMeta.akhir))
        ? Math.round(Number(saldoMeta.akhir)) : null,
      line_count: rows.length,
      matched_count: statementLines.filter((l) => ['matched', 'transfer', 'trade'].includes(l.status)).length,
      imported_count: statementLines.filter((l) => l.status === 'imported').length,
      ignored_count: statementLines.filter((l) => l.status === 'ignored').length,
    }

    /* Wallet kantong yang sudah ada: saldo awalnya disesuaikan setelah transaksi masuk. */
    const newIds = new Set(toMake.map((w) => w.id))
    const reopen = kantongPlans && saldoMode !== 'tetap'
      ? kantongPlans.filter((k) => !newIds.has(k.id) && !k.failed && Number.isFinite(k.opening)
        && Math.round(k.opening) !== Math.round(k.openingNow))
      : []
    const applyReopen = async () => {
      for (const k of reopen) {
        const { error: err } = await supabase.from('accounts')
          .update({ opening_balance: Math.round(k.opening) })
          .eq('id', real(k.id))
        if (err) return `Transaksi sudah tersimpan, tetapi saldo awal ${k.name} gagal diperbarui: ${err.message}`
      }
      /* Kartu wallet: 4 digit terakhir dari statement mengisi wallet tujuan HANYA bila isiannya masih kosong
         (tidak pernah menimpa isian pengguna). Diam-diam: migrasi kartu_wallet belum jalan tidak boleh
         menggagalkan impor yang sudah tersimpan. */
      if (detected?.akhir && detected.kind !== 'tunai' && destId === detected.id) {
        await supabase.from('accounts').update({ kartu_akhir: detected.akhir }).eq('id', real(detected.id)).is('kartu_akhir', null)
      }
      const bank = pockets?.[0]?.bank
      /* Kantong menunjuk wallet induknya (kantong utama statement, atau wallet bernama bank yang sudah ada).
         Per baris dan diam-diam: migrasi kantong_induk_id belum dijalankan, atau server menolak (mis. wallet
         itu sudah punya kantong), tidak boleh menggagalkan impor yang sudah tersimpan. */
      if (pockets) {
        const plan = planInduk(pockets.map((p) => ({ id: real(p.accountId), name: p.name })),
          walletList.map((a) => ({ ...a, id: real(a.id) })), bank || '')
        for (const id of plan?.kantongIds || []) {
          await supabase.from('accounts').update({ induk_id: plan.mainId }).eq('id', id).is('induk_id', null)
        }
      }
      return ''
    }

    /* Cadangan bila migrasi rekonsiliasi belum jalan: simpan riwayat statement dan tautan
       sebisanya setelah transaksi utama berhasil. Kegagalannya tidak membatalkan impor. */
    const persistLegacyRecon = async () => {
      try {
        const { error: impErr } = await supabase.from('statement_imports').insert(importPayload)
        if (impErr) return
        const lineRows = statementLines.map((l) => ({
          import_id: importPayload.id,
          fingerprint: l.fingerprint,
          occurred_on: l.occurred_on,
          amount: l.amount,
          kind: l.kind,
          account_id: l.account_id,
          note: l.note,
          balance: l.balance,
          status: l.status,
          tx_id: l.tx_id,
          trade_id: l.trade_id,
        }))
        for (let i = 0; i < lineRows.length; i += 200) {
          const { error } = await supabase.from('statement_lines').insert(lineRows.slice(i, i + 200))
          if (error) break
        }
        const nowIso = new Date().toISOString()
        for (const l of statementLines) {
          if (!l.tx_id) continue
          const patch = {}
          if (['matched', 'transfer', 'imported'].includes(l.status)) {
            patch.reconciled_at = nowIso
            patch.reconciled_ref = l.fingerprint
          }
          if (l.update_note && l.note) patch.note = l.note
          if (!Object.keys(patch).length) continue
          const { error } = await supabase.from('transactions').update(patch).eq('id', l.tx_id)
          if (error && /reconciled_/.test(error.message || '')) break
        }
      } catch { /* diamkan: jalur lama tetap menyimpan transaksi */ }
    }

    const finish = (count, updated) => {
      discardDraft()
      /* Rincian untuk layar selesai: pemasukan, pengeluaran, dan transfer dihitung terpisah. */
      const sums = { inc: { n: 0, sum: 0 }, out: { n: 0, sum: 0 }, tr: { n: 0, sum: 0 } }
      for (const r of chosen) {
        const a = Number(r.amount) || 0
        const g = r.pair ? sums.tr : r.kind === 'pemasukan' ? sums.inc : sums.out
        g.n++
        g.sum += a
      }
      const days = chosen.map((r) => r.date).filter(Boolean).sort()
      const reconNow = summaryReconciliation(rows)
      const res = {
        count, updated, total, before, after, ...sums,
        importId: importPayload.id, imported: importPayload.imported_count, file: fileName,
        matched: reconNow.matched, trades: reconNow.trades, ignored: reconNow.ignored,
        from: days[0] || '', to: days[days.length - 1] || '',
        wallet: kantongPlans ? bankLabel : (wallet?.name || 'wallet'),
        kind: kantongPlans ? 'bank' : wallet?.kind, mode: fixing ? 'samakan' : saldoMode,
        opened: setOpening || (!!kantongPlans && saldoMode !== 'tetap'), created: idMap.size,
      }
      setResult(res)
      setBatch(record(batchRef.current, { name: fileName, status: 'ok', count, wallet: res.wallet, result: res }))
      setStage('done')
      toast.success(count > 0 ? `${count} transaksi berhasil diimpor` : 'Rekonsiliasi berhasil disimpan')
      /* Berkas berikutnya menunggu data dimuat ulang selesai (tombol Lanjut nonaktif selama itu). */
      setSyncing(true)
      Promise.resolve(onDone?.()).catch(() => {}).finally(() => setSyncing(false))
    }

    /* Baris yang sudah terlanjur masuk saat gagal di tengah ditandai supaya
       percobaan berikutnya tidak menyimpannya dua kali. */
    const markDone = (done) => {
      if (!done) return
      let n = 0
      setRows((rs) => rs.map((r) => {
        if (!isPicked(r)) return r
        return n++ < done ? { ...r, include: false, imported: true } : r
      }))
    }

    /* Jalur utama: satu panggilan, satu transaksi database. Baris baru, transfer
       lama, saldo awal, riwayat statement, tautan, dan pembaruan keterangan
       opsional masuk bersamaan atau tidak sama sekali. Pemeriksa "saldo tidak
       boleh minus" tidak berlaku untuk impor (riwayat bank memang bisa dimulai
       dari wallet bersaldo 0). */
    setProgress(`Menyimpan ${payload.length} transaksi…`)
    const { error: reconErr } = await supabase.rpc('simpan_rekonsiliasi', {
      p_rows: payload,
      p_pairs: pairs,
      p_account: setOpening ? destReal : null,
      p_opening: opening,
      p_import: importPayload,
      p_lines: statementLines,
    })
    if (!reconErr) {
      /* Saldo awal sebelum impor, disimpan supaya Batalkan impor bisa mengembalikannya. Diam-diam: kolomnya
         baru ada setelah migrasi `batalkan_impor`, dan kegagalannya tidak boleh menggagalkan impor yang tersimpan. */
      const lama = saldoAwalLama([
        ...(setOpening ? [{ id: destReal, lama: openingNow, baru: opening }] : []),
        ...reopen.map((k) => ({ id: real(k.id), lama: k.openingNow, baru: k.opening })),
      ])
      if (lama.length) {
        try { await supabase.from('statement_imports').update({ saldo_awal_lama: lama }).eq('id', importPayload.id) } catch { /* diamkan */ }
      }
      const msg = await applyReopen()
      if (msg) {
        markDone(payload.length)
        setStage('review')
        setError(msg)
        onDone?.()
        return
      }
      return finish(payload.length, pairs.length)
    }
    if (!reconRpcMissing(reconErr)) {
      setStage('review')
      setError(`Gagal menyimpan, belum ada transaksi yang masuk: ${reconErr.message}`)
      if (idMap.size) onDone?.()
      return
    }

    /* Database belum menjalankan migrasi rekonsiliasi: simpan transaksi lewat
       `impor_transaksi` bila ada, lalu simpan riwayat/tautan sebisanya. */
    const { error: rpcErr } = await supabase.rpc('impor_transaksi', {
      p_rows: payload,
      p_pairs: pairs,
      p_account: setOpening ? destReal : null,
      p_opening: opening,
    })
    if (!rpcErr) {
      await persistLegacyRecon()
      const msg = await applyReopen()
      if (msg) {
        markDone(payload.length)
        setStage('review')
        setError(msg)
        onDone?.()
        return
      }
      return finish(payload.length, pairs.length)
    }
    if (!rpcMissing(rpcErr)) {
      setStage('review')
      setError(`Gagal menyimpan, belum ada transaksi yang masuk: ${rpcErr.message}`)
      if (idMap.size) onDone?.()
      return
    }

    /* Cadangan bila migrasi `impor_transaksi` belum dijalankan: cara lama, per
       200 baris. Di sini pemeriksa saldo masih aktif. */
    setProgress(`Menyimpan 0/${chosen.length}...`)
    let done = 0
    for (let i = 0; i < payload.length; i += 200) {
      const chunk = payload.slice(i, i + 200)
      const { error: err } = await supabase.from('transactions').insert(chunk)
      if (err) {
        setStage('review')
        setError(`Gagal menyimpan setelah ${done} transaksi: ${err.message}`)
        markDone(done)
        if (done || idMap.size) onDone?.()
        return
      }
      done += chunk.length
      setProgress(`Menyimpan ${done}/${payload.length}...`)
    }

    let updated = 0
    for (const p of pairs) {
      const { error: err } = await supabase.from('transactions')
        .update({ kind: 'transfer', account_id: p.account_id, to_account_id: p.to_account_id })
        .eq('id', p.id)
      if (err) {
        markDone(done)
        setStage('review')
        setError(`Transaksi sudah tersimpan, tetapi transfer lama gagal ditandai: ${err.message}`)
        onDone?.()
        return
      }
      updated++
    }

    /* Saldo awal paling akhir: kalau ada yang gagal di atas, opening_balance
       tetap seperti sebelumnya sehingga saldo tidak "melompat" sendiri. */
    if (setOpening) {
      const { error: err } = await supabase.from('accounts')
        .update({ opening_balance: opening })
        .eq('id', destReal)
      if (err) {
        markDone(done)
        setStage('review')
        setError(`Transaksi sudah tersimpan, tetapi saldo awal wallet gagal diperbarui: ${err.message}`)
        onDone?.()
        return
      }
    }

    await persistLegacyRecon()

    const reMsg = await applyReopen()
    if (reMsg) {
      markDone(done)
      setStage('review')
      setError(reMsg)
      onDone?.()
      return
    }

    finish(done, updated)
  }

  const template = () => downloadCsv(
    'contoh-impor-avara.csv',
    ['tanggal', 'jenis', 'keterangan', 'kategori', 'wallet', 'jumlah', 'saldo'],
    [
      [new Date().toLocaleDateString('en-CA'), 'pengeluaran', 'Makan siang', 'Makan', walletList[0]?.name || 'Tunai', '25000', '975000'],
      [new Date().toLocaleDateString('en-CA'), 'pemasukan', 'Gaji', 'Gaji', walletList[0]?.name || 'Tunai', '5000000', '5975000'],
    ]
  )

  const reset = () => {
    stopAi()
    prevLinesRef.current = []
    setRows([]); setMeta(null); setWarnings([]); setFileName(''); setDetected(null); setPockets(null); setAiInfo(null); setNewFor(null); setPickFor(null)
    setSaldoMode('samakan'); setEdit(-1); setResult(null); setShowAll(false); setShowWarn(false)
    setShowMatched(false); setShowMissing(false); setNoteConfirm(-1)
    setBatch(emptyBatch())
    setOffer(null); setSimilarOpen(false); setLeaving(false); setActual(''); setFixOpening(false)
    setStage('pick')
  }
  /* Layar sesudah memilih berkas: membaca, menyimpan, selesai. */
  if (stage === 'done') {
    return (
      <ImportDoneStage
        result={result}
        batch={batch}
        syncing={syncing}
        onClose={onClose}
        onReset={reset}
        onNextFile={nextFile}
        onUndo={async () => {
          if (await batalkan({ id: result?.importId, file: result?.file, imported: result?.imported })) {
            setResult((r) => ({ ...r, dibatalkan: true }))
          }
        }}
      />
    )
  }
  if (stage === 'saving') {
    return <ImportSavingStage progress={progress} picked={picked} wallet={wallet} />
  }
  if (stage === 'password' && pw) {
    return (
      <ImportPasswordStage
        name={pw.file?.name}
        wrong={pw.wrong}
        batch={batch}
        onSubmit={openLocked}
        onSkip={skipLocked}
      />
    )
  }
  if (stage === 'busy') {
    return (
      <ImportBusyStage
        reading={reading}
        batch={batch}
        online={online}
        askAi={askAi}
        onCancel={() => {
          parseId.current++
          if (backRef.current) return backToReview()
          setReading(null); setBatch(emptyBatch()); setStage('pick')
        }}
      />
    )
  }
  if (stage === 'pick') {
    return (
      <>
        <ImportPickStage
          online={online}
          fileRef={fileRef}
          history={history}
          onUndo={(h) => batalkan({ id: h.id, file: h.file_name, imported: h.imported_count })}
          onClose={onClose}
          onPickFile={pickFile}
          onTemplate={template}
          draft={draft}
          onResume={resumeDraft}
          onDiscard={discardDraft}
        />
        {masuk && (
          <PickerLayer>
            <Sheet dialog above title="Ada draf impor" onClose={() => setMasuk(null)}>
              {(close) => (
                <div>
                  <p className="mb-0 mt-2 text-[14px] leading-snug text-muted">
                    Membaca berkas baru akan mengganti draf yang tersimpan.
                  </p>
                  <button className={pillBtn + ' mt-4 w-full !min-h-12'} onClick={() => close(() => { setMasuk(null); resumeDraft() })}>Buka draf dulu</button>
                  <button className={pillBtn2 + ' mt-2 w-full !min-h-12 !bg-[var(--alert-bg)] !text-neg'}
                          onClick={() => close(() => { const files = masuk; setMasuk(null); discardDraft(); begin(files) })}>Ganti dengan berkas baru</button>
                  <button type="button" className="mt-1 min-h-11 w-full cursor-pointer text-[15px] font-bold text-brand-600" onClick={() => close(() => setMasuk(null))}>
                    Batal
                  </button>
                </div>
              )}
            </Sheet>
          </PickerLayer>
        )}
      </>
    )
  }

  const visible = showAll ? rows : rows.slice(0, PAGE)
  /* Satu layar: wallet + tiga cara mencocokkan saldo + daftar transaksi. */
  const deltaSign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const walletName = wallet?.name || 'Wallet tidak dikenal'
  const openingText = fixing
    ? `Saldo awal wallet jadi ${rupiah(openingNow + gap)}`
    : kantongPlans
    ? (saldoMode === 'tetap' ? 'Saldo awal tiap kantong tetap' : 'Saldo awal tiap kantong disesuaikan dengan statement')
    : saldoMode === 'tetap' || plan?.opening == null
      ? `Saldo awal wallet tetap ${rupiah(openingNow)}`
      : `Saldo awal wallet jadi ${rupiah(plan.opening)}`

  const otherNameOf = (r) => (r.pair
    ? (r.pairedWith || walletList.find((a) => a.id === pairOtherId(r))?.name || 'wallet lain')
    : '')

  const sd = held.data
  const sView = !sd ? null : sd.newFor != null ? 'new' : sd.pickFor != null ? 'wallet' : 'edit'
  const SHEET_LABEL = { edit: 'Ubah transaksi', wallet: 'Pilih wallet', new: 'Wallet baru' }
  const SHEET_DEPTH = { edit: 0, wallet: 1, new: 2 }

  return (
    <div data-import-stage="review" className="mx-auto w-full max-w-md">
      <KelolaHead title="Periksa & cocokkan" onBack={() => setLeaving(true)} />
      <p className="mb-0 mt-1 flex items-center gap-1.5 truncate text-[13px] text-muted">
        <Icon name="file" size={14} className="shrink-0" />
        <b className="truncate text-ink">{fileName}</b>
        <span aria-hidden="true">·</span>
        <span className="shrink-0">{rows.length} baris terbaca</span>
      </p>
      {isMulti(batch) && <BatchChip i={batch.i} n={batch.files.length} onSkip={skipFile} />}

      <ImportSteps at={1} />

      {warnings.length > 0 && (
        <div className="mt-4 rounded-2xl bg-[var(--warn-bg)] p-3 text-xs text-[var(--amber)]">
          <button className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 text-left font-bold"
                  onClick={() => setShowWarn((v) => !v)} aria-expanded={showWarn}>
            <span>{warnings.length} catatan berkas</span>
            <Icon name="chevron-down" size={16}
                  className={'transition-transform ' + (showWarn ? 'rotate-180' : '')} />
          </button>
          <Collapse open={showWarn}>
            <ul className="mb-0 mt-1 max-h-32 list-disc overflow-y-auto pl-4 text-[11.5px]">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </Collapse>
        </div>
      )}

      {/* WALLET */}
      <section aria-label="Wallet tujuan" data-saldo={destId} data-before={before} data-after={after} data-delta={delta}
               data-opening={plan?.opening ?? openingNow} data-detected={detected ? (detected.existing ? 'ada' : 'baru') : undefined}
               className="relative mt-4 overflow-hidden rounded-card border border-line bg-white p-5">
        <div className="hero-wash" aria-hidden="true" />
        <div className="relative">
          {kantongPlans ? (
            <>
              <div className="flex items-center gap-3">
                <WalletMark name={pockets[0].bank || bankLabel} kind="bank" size={48} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[20px] font-extrabold">{pockets[0].bank || 'Kantong'}</div>
                  <div className="text-[13px] text-muted">{pockets.length} kantong, masing-masing jadi wallet sendiri</div>
                </div>
              </div>

              <div className="mt-5">
                <div className="text-[14px] text-muted">Total saldo setelah impor</div>
                <div className="mt-1 text-[38px] font-extrabold leading-tight tracking-tight tabular-nums" data-saldo-predicted>
                  {rupiah(after)}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px]">
                  <span className={'inline-flex h-8 items-center rounded-full bg-brand-100 px-3 font-extrabold tabular-nums '
                    + (delta < 0 ? 'text-neg' : 'text-brand-600')} data-saldo-delta>
                    {deltaSign}{rupiah(Math.abs(delta))}
                  </span>
                  <span className="text-muted">dari {rupiah(before)} sekarang</span>
                </div>
              </div>

              <ul className="m-0 mt-4 list-none p-0" data-kantong>
                {kantongPlans.map((k) => (
                  <li key={k.id} className="flex items-center gap-3 border-t border-line py-3">
                    <WalletMark name={pockets[0].bank || k.name} kind="bank" size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold">{k.pocket}{k.pending ? ' · baru' : ''}</div>
                      <div className="truncate text-[12.5px] tabular-nums text-muted">
                        Akhir statement {k.akhir == null ? '—' : rupiah(k.akhir)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <b className="block text-[15px] tabular-nums">{rupiah(k.after)}</b>
                      {k.selisih === 0
                        ? <span className="text-[11.5px] font-bold text-pos">Cocok</span>
                        : <span className="text-[11.5px] font-bold text-neg">Selisih {rupiah(Math.abs(k.selisih))}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
          <>
          <div className="flex items-center gap-3">
            <WalletMark name={walletName} kind={wallet?.kind || detected?.kind} size={48} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[20px] font-extrabold">{walletName}{wallet?.pending ? ' · baru' : ''}</div>
            </div>
            <button type="button" onClick={() => setPickFor('default')} aria-haspopup="dialog" aria-label="Ganti wallet tujuan"
                    className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-line bg-white px-5 text-[15px] font-bold">
              Ganti
            </button>
          </div>

          {detected?.akhir && wallet?.id === detected.id && !wallet?.kartu_akhir && (
            <p className="m-0 mt-3 text-xs text-muted">
              4 digit terakhir {'\u2022\u2022\u2022\u2022'} {detected.akhir} dari statement akan diisi ke kartu wallet ini.
            </p>
          )}
          {wallet?.pending && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
              <span>Belum ada di daftarmu, dibuat saat menyimpan. Jenis:</span>
              {Object.entries(KIND_TEXT).map(([k, text]) => (
                <button key={k} type="button" aria-pressed={wallet.kind === k} onClick={() => flipKind(wallet.id, k)}
                        className={chipCls + ' !px-2.5 !py-1 ' + (wallet.kind === k ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
                  {text}
                </button>
              ))}
            </div>
          )}

          <div className="mt-5">
            <div className="text-[14px] text-muted">Saldo setelah impor</div>
            <div className="mt-1 text-[38px] font-extrabold leading-tight tracking-tight tabular-nums" data-saldo-predicted>
              {rupiah(after)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px]">
              <span className={'inline-flex h-8 items-center rounded-full bg-brand-100 px-3 font-extrabold tabular-nums '
                + (delta < 0 ? 'text-neg' : 'text-brand-600')} data-saldo-delta>
                {deltaSign}{rupiah(Math.abs(delta))}
              </span>
              <span className="text-muted">dari {rupiah(before)} sekarang</span>
            </div>
          </div>
          </>
          )}

          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl bg-[var(--chip2)] px-4 py-4" data-saldo-meta>
            {[
              ['Saldo awal statement', saldoMeta?.awal, ''],
              ['Saldo akhir statement', saldoMeta?.akhir, ''],
              ['Total masuk', saldoTotals.masuk, '+'],
              ['Total keluar', saldoTotals.keluar, '−'],
            ].map(([text, value, sign]) => (
              <div key={text} className="min-w-0">
                <div className="text-[13px] text-muted">{text}</div>
                <b className={'block truncate text-[16px] tabular-nums ' + (sign === '+' ? 'text-pos' : sign === '−' ? 'text-neg' : '')}>
                  {value == null ? '—' : sign + rupiah(value)}
                </b>
              </div>
            ))}
          </div>
        </div>
      </section>

      {noMeta && (
        <section aria-label="Cek saldo" className="mt-3 rounded-card border border-line bg-white p-4" data-balance-check>
          <label className="block text-[14px] font-bold" htmlFor="impor-saldo">
            Saldo {walletName} di aplikasinya sekarang <span className="font-normal text-muted">(opsional)</span>
          </label>
          <div className="mt-2"><MoneyInput id="impor-saldo" value={actual} onChange={setActual} placeholder="Isi untuk mengecek" /></div>
          {gap === 0 && <p className="mb-0 mt-2 text-[13px] font-bold text-pos">Cocok dengan hitungan Avara.</p>}
          {!!gap && (
            <>
              <p className="mb-0 mt-2 text-[13px] text-[var(--amber)]">
                Selisih <b>{rupiah(Math.abs(gap))}</b>: saldo di aplikasi {gap > 0 ? 'lebih besar' : 'lebih kecil'} dari
                hitungan Avara ({rupiah(predicted)}). Mungkin ada transaksi terlewat atau saldo awal wallet belum benar.
              </p>
              <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-[13.5px] font-bold">
                <input type="checkbox" className="h-[22px] w-[22px] accent-[var(--a500)]" checked={fixOpening}
                       onChange={(e) => setFixOpening(e.target.checked)} />
                Samakan lewat saldo awal wallet
              </label>
            </>
          )}
        </section>
      )}

      {saldoMeta?.valid === false && (
        <p className="mb-0 mt-3 rounded-2xl bg-[var(--warn-bg)] px-3 py-2.5 text-[12px] text-[var(--amber)]" data-saldo-warning>
          {saldoMeta.sumber === 'ringkasan'
            ? 'Total di ringkasan bank tidak cocok dengan jumlah baris terbaca — cek apakah ada transaksi terlewat.'
            : `Saldo di berkas tidak nyambung di ${saldoMeta.tidakCocok ?? 0} baris — cek kolom dan urutan tanggal dulu.`}
        </p>
      )}

      {/* REKONSILIASI DENGAN CATATAN AVARA */}
      <section aria-label="Cocokkan dengan catatan Avara" className="mt-6" data-recon>
        <h2 className="m-0 text-xl font-extrabold tracking-tight">Cocokkan dengan catatan Avara</h2>
        <p className="mb-0 -mt-1 text-[13px] text-muted">
          Pencocokan memakai nominal, wallet, tanggal, dan keterangan. AI tidak menentukan cocok atau tidak.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2" data-recon-summary>
          {[
            ['Sudah cocok', reconSummary.matched, 'text-pos'],
            ['Perlu dicek', pendingRecon.length, pendingRecon.length ? 'text-[var(--amber)]' : 'text-ink'],
            ['Baris baru', picked.length, 'text-brand-600'],
          ].map(([text, count, tone]) => (
            <div key={text} className="rounded-box border border-line bg-white px-3 py-2.5">
              <div className="text-[12px] text-muted">{text}</div>
              <div className={'mt-0.5 text-[22px] font-extrabold leading-none tabular-nums ' + tone}>{count}</div>
            </div>
          ))}
        </div>
        {highPending.length > 0 && (
          <button type="button" data-recon-bulk
                  onClick={() => { setNoteConfirm(-1); setRows((rs) => confirmHighConfidence(rs)) }}
                  className={pillBtn2 + ' mt-3 w-full !min-h-11 !text-[14px]'}>
            <Icon name="check" size={16} /> Cocokkan {highPending.length} kandidat yang yakin
          </button>
        )}
        {pendingRecon.length > 0 && (
          <p className="mb-0 mt-2 text-[12.5px] text-[var(--amber)]" data-recon-pending>
            {pendingRecon.length} baris perlu keputusanmu
            {highPending.length > 0 ? ` (${highPending.length} bisa dicocokkan sekaligus)` : ''}.
            Kandidat lain diputuskan satu per satu sebelum menyimpan.
          </p>
        )}
        {reconSummary.previous > 0 && (
          <p className="mb-0 mt-2 text-[12.5px] text-muted" data-recon-previous>
            {reconSummary.previous} baris pernah diproses dan tidak ditanyakan lagi.
          </p>
        )}

        {candidateItems.map(({ r, idx }) => {
          const rec = r.recon
          const cand = rec.candidate || {}
          const w = walletList.find((a) => a.id === r.account_id)
          const dec = rec.decision
          const isTrade = rec.kind === 'trade'
          const isTransfer = rec.kind === 'transfer' || !!rec.transfer
          const bankNote = String(r.rawNote ?? r.note ?? '').trim()
          const targetNote = String(cand.note || '').trim()
          const candTitle = isTrade
            ? (cand.kind === 'jual' ? 'Penjualan investasi' : 'Pembelian investasi')
            : isTransfer ? 'Catatan transfer di wallet lain' : 'Catatan Avara yang mirip'
          const candLine = isTrade
            ? `${cand.note || 'Investasi'}${cand.date ? ` · ${shortDate(cand.date)}` : ''}`
            : isTransfer
              ? `${cand.from_account || 'wallet'} → ${cand.to_account || 'wallet'}${cand.date ? ` · ${shortDate(cand.date)}` : ''}`
              : `${cand.note || '(tanpa keterangan)'}${cand.date ? ` · ${shortDate(cand.date)}` : ''}${cand.from_account ? ` · ${cand.from_account}` : ''}`
          const decLabel = dec === 'match'
            ? (isTrade ? 'Ditandai sudah tercatat sebagai investasi.'
              : isTransfer ? 'Dipasangkan sebagai transfer dengan catatan lama.' : 'Dicocokkan dengan catatan Avara.')
            : dec === 'new' ? 'Akan dicatat sebagai transaksi baru.'
              : dec === 'ignore' ? 'Baris ini diabaikan.' : ''
          const plus = r.kind === 'pemasukan'
          return (
            <article key={idx} data-recon-candidate={idx} className="mt-3 rounded-card border border-line bg-white p-4">
              <div className="flex items-start gap-3">
                <IconTile soft icon={isTrade ? 'av-invest' : isTransfer ? 'av-transfer' : 'search'}
                          tint={isTrade ? 'blue' : isTransfer ? 'blue' : 'accent'} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] font-bold">{r.note || '(tanpa keterangan)'}</span>
                    <b className={'shrink-0 text-[15px] tabular-nums ' + (plus ? 'text-pos' : 'text-ink')}>
                      {plus ? '+' : '−'}{rupiah(r.amount)}
                    </b>
                  </div>
                  <div className="truncate text-[12.5px] text-muted">
                    {shortDate(r.date)} · {w?.name || 'wallet'}{r.time ? ` · ${timeLabel(r.time)}` : ''}
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-2xl bg-[var(--inset)] px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-muted">{candTitle}</div>
                    <div className="mt-0.5 break-words text-[13.5px] font-bold text-ink">{candLine}</div>
                  </div>
                  <span className={rec.confidence === 'tinggi' ? tagSoft : tagWarn}>
                    {confText(rec.confidence)}{rec.ambiguous ? ' · ambigu' : ''}
                  </span>
                </div>
                {!isTrade && !isTransfer && cand.from_account && (
                  <div className="mt-0.5 text-[12.5px] text-muted">{cand.from_account}</div>
                )}
              </div>

              {dec === 'match' && !isTrade && !isTransfer && bankNote && bankNote !== targetNote && (
                <div className="mt-3 rounded-2xl bg-[var(--chip2)] px-3 py-2.5 text-[12.5px]" data-bank-note-optin>
                  {rec.useBankNote ? (
                    <>
                      <div className="font-bold text-ink">Keterangan memakai keterangan bank</div>
                      <div className="mt-0.5 break-words text-muted">"{bankNote}"</div>
                      <button type="button" className="mt-1 min-h-9 cursor-pointer text-[12.5px] font-extrabold text-brand-600 underline"
                              onClick={() => setRows((rs) => setReconUseBankNote(rs, idx, false))}>
                        Pakai keterangan Avara
                      </button>
                    </>
                  ) : noteConfirm === idx ? (
                    <>
                      <div className="font-bold text-ink">Ganti keterangan transaksi Avara?</div>
                      <div className="mt-1 break-words text-muted">Avara: "{targetNote || '(tanpa keterangan)'}"</div>
                      <div className="break-words text-muted">Bank: "{bankNote}"</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className={actPri}
                                onClick={() => { setRows((rs) => setReconUseBankNote(rs, idx, true)); setNoteConfirm(-1) }}>
                          Ya, ganti
                        </button>
                        <button type="button" className={actSec} onClick={() => setNoteConfirm(-1)}>Batal</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="break-words text-muted">Keterangan Avara: "{targetNote || '(tanpa keterangan)'}"</div>
                      <button type="button" className="mt-1 min-h-9 cursor-pointer text-[12.5px] font-extrabold text-brand-600 underline"
                              onClick={() => setNoteConfirm(idx)}>
                        Pakai keterangan bank
                      </button>
                    </>
                  )}
                </div>
              )}

              {!dec ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={actPri} data-recon-match={idx} onClick={() => setDecision(idx, 'match')}>
                    {isTrade ? 'Sudah tercatat' : isTransfer ? 'Ini transfer yang sama' : 'Ini sama'}
                  </button>
                  <button type="button" className={actSec} data-recon-new={idx} onClick={() => setDecision(idx, 'new')}>
                    Bukan, catat baru
                  </button>
                  <button type="button" className={actGhost} data-recon-ignore={idx} onClick={() => setDecision(idx, 'ignore')}>
                    Abaikan
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-ink">{decLabel}</span>
                  <button type="button" className={actSec} data-recon-reset={idx} onClick={() => setDecision(idx, 'reset')}>
                    Ubah
                  </button>
                </div>
              )}
              {dec === 'match' && !isTrade && !isTransfer && (
                <p className="mb-0 mt-2 text-[11.5px] text-muted">
                  Keterangan transaksi Avara tidak diubah otomatis.
                </p>
              )}
            </article>
          )
        })}

        {autoMatchedItems.length > 0 && (
          <div className="mt-3 overflow-hidden rounded-card border border-line bg-white" data-recon-matched>
            <button type="button"
                    className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 px-4 text-left"
                    onClick={() => setShowMatched((v) => !v)} aria-expanded={showMatched}>
              <span className="text-[14px] font-extrabold">Sudah cocok otomatis ({autoMatchedItems.length})</span>
              <Icon name="chevron-down" size={18}
                    className={'shrink-0 text-muted transition-transform ' + (showMatched ? 'rotate-180' : '')} />
            </button>
            <Collapse open={showMatched}>
              <ul className="m-0 list-none border-t border-line p-0">
                {autoMatchedItems.map(({ r, idx }) => {
                  const st = rowStatementStatus(r)
                  const label = st === 'trade' ? 'sudah tercatat sebagai investasi' : st === 'transfer' ? 'transfer' : 'sudah ada'
                  const plus = r.kind === 'pemasukan'
                  return (
                    <li key={idx} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-bold">{r.note || '(tanpa keterangan)'}</div>
                        <div className="truncate text-[12px] text-muted">
                          {shortDate(r.date)}{r.rawNote && r.rawNote !== r.note ? ` · ${r.rawNote}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={'text-[13.5px] font-extrabold tabular-nums ' + (plus ? 'text-pos' : 'text-ink')}>
                          {plus ? '+' : '−'}{rupiah(r.amount)}
                        </div>
                        <div className="text-[11px] font-bold text-brand-600">{label}</div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Collapse>
          </div>
        )}

        {missingItems.length > 0 && (
          <div className="mt-3 overflow-hidden rounded-card border border-line bg-white" data-recon-missing>
            <button type="button"
                    className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 px-4 text-left"
                    onClick={() => setShowMissing((v) => !v)} aria-expanded={showMissing}>
              <span className="text-[14px] font-extrabold">Ada di Avara, tidak ada di mutasi ({missingItems.length})</span>
              <Icon name="chevron-down" size={18}
                    className={'shrink-0 text-muted transition-transform ' + (showMissing ? 'rotate-180' : '')} />
            </button>
            <Collapse open={showMissing}>
              <div className="border-t border-line px-4 pb-3 pt-2">
                <p className="mb-2 text-[11.5px] text-muted">
                  Hanya informasi. Bisa karena tunai, wallet lain, atau di luar periode; tidak ada yang diubah.
                </p>
                <ul className="m-0 max-h-56 list-none overflow-y-auto p-0">
                  {missingItems.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-bold">{t.note || '(tanpa keterangan)'}</div>
                        <div className="text-[11.5px] text-muted">{shortDate(t.occurred_on)}</div>
                      </div>
                      <div className="shrink-0 text-[13px] font-extrabold tabular-nums">
                        {t.kind === 'pemasukan' ? '+' : '−'}{rupiah(t.amount)}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Collapse>
          </div>
        )}

        {balanceChecks.length > 0 && (
          <div className="mt-3" data-recon-balance>
            <div className={KLABEL + ' !mt-3'}>Cek saldo akhir periode</div>
            {balanceChecks.map((b, i) => (
              <div key={i} className={KCARD + ' px-4 py-3'}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-bold">{b.name}</div>
                    <div className="text-[12.5px] text-muted">Per {shortDate(b.cutoff)}</div>
                  </div>
                  {b.diff === 0
                    ? <span className={tagSoft}>cocok</span>
                    : <span className={tagWarn}>selisih {b.diff > 0 ? '+' : '−'}{rupiah(Math.abs(b.diff))}</span>}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[13px] tabular-nums">
                  <span className="text-muted">Saldo akhir mutasi</span>
                  <b>{rupiah(b.statementClosing)}</b>
                </div>
                <div className="flex items-center justify-between gap-2 text-[13px] tabular-nums">
                  <span className="text-muted">Saldo Avara per tanggal itu</span>
                  <b>{rupiah(b.avaraAtCutoff)}</b>
                </div>
              </div>
            ))}
            <p className="mb-0 mt-2 px-1 text-[11.5px] text-muted">
              Memakai saldo awal wallet yang sekarang, sebelum penyesuaian saldo di bawah.
            </p>
          </div>
        )}
      </section>

      {/* TIGA CARA MENCOCOKKAN SALDO */}
      <section aria-label="Cara mencocokkan saldo">
        <h2 className={KLABEL}>Cara mencocokkan saldo</h2>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Cara mencocokkan saldo">
          {MODES.map(([key, title, desc, icon]) => {
            const on = saldoMode === key
            return (
              <button key={key} type="button" role="radio" aria-checked={on} data-mode={key}
                      onClick={() => setSaldoMode(key)}
                      className={'relative flex min-h-[124px] cursor-pointer flex-col items-start gap-2.5 rounded-box border-2 p-3 text-left '
                        + (on ? 'border-brand-500 bg-brand-100' : 'border-line bg-white')}>
                <span aria-hidden="true"
                      className={'grid h-10 w-10 place-items-center rounded-xl '
                        + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                  <Icon name={icon} size={20} />
                </span>
                <span className="text-[13px] font-extrabold leading-[17px]">{title}</span>
                <span className="sr-only">{desc}</span>
                <span aria-hidden="true"
                      className={'absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full border-2 '
                        + (on ? 'border-brand-500 bg-brand-500 text-white' : 'border-line')}>
                  {on && <Icon name="check" size={12} />}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mb-0 mt-3 px-1 text-[14px] font-extrabold text-brand-600" aria-live="polite" data-saldo-opening>{openingText}</p>
        {saldoWarnings.length > 0 && (
          <ul className="mb-0 mt-2 list-disc rounded-2xl bg-[var(--warn-bg)] py-2 pl-7 pr-3 text-[11.5px] text-[var(--amber)]">
            {saldoWarnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        )}
      </section>

      {/* CARA MEMBACA BERKAS */}
      {guessed && (
        <div className="mt-4 rounded-card border border-line bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="text-[15px]">Nominal tanpa tanda dianggap</span>
            <div className="flex gap-2">
              {[['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan']].map(([v, text]) => (
                <button key={v} type="button" onClick={() => changeUnsigned(v)} aria-pressed={unsigned === v}
                        className={pickCls(unsigned === v)}>
                  {text}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRANSAKSI */}
      <section aria-label="Daftar transaksi" className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-xl font-extrabold tracking-tight">Transaksi</h2>
          <button className="-mr-2 min-h-11 cursor-pointer px-2 text-sm font-extrabold text-brand-600" onClick={toggleAll}>
            {allSelected ? 'Kosongkan pilihan' : 'Pilih semua'}
          </button>
        </div>
        <p className="mb-0 -mt-1 text-[13px] tabular-nums text-muted">
          {picked.length} dipilih{dupCount ? ` · ${dupCount} duplikat` : ''}{pairCount ? ` · ${pairCount} transfer` : ''}
        </p>

        {aiRun && (
          <div className="mt-3 rounded-2xl bg-brand-100 p-3 text-xs" data-ai-running>
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-brand-500 border-t-transparent motion-reduce:animate-none" />
                <span className="min-w-0">
                  <b>Avara AI</b> merapikan keterangan{aiRun.all ? ` ${aiRun.done}/${aiRun.all} baris` : ''}…
                </span>
              </span>
              <button className="shrink-0 cursor-pointer font-bold text-brand-600 underline" onClick={stopAi}>
                Lewati
              </button>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/70">
              <div className="h-full rounded-full bg-brand-500 transition-[width] duration-500 motion-reduce:transition-none"
                   style={{ width: `${aiRun.all ? Math.max(6, (aiRun.done / aiRun.all) * 100) : 6}%` }} />
            </div>
            <p className="mb-0 mt-1.5 text-[11.5px] text-muted">Kamu bisa mulai memeriksa. Baris yang sudah kamu ubah tidak ditimpa.</p>
          </div>
        )}

        {!aiRun && (aiInfo || aiCount.noted > 0 || aiCount.categorized > 0) && (
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-brand-100 p-3 text-xs" data-ai-info>
            <Icon name="ai" size={16} className="mt-0.5 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              {(aiCount.noted > 0 || aiCount.categorized > 0) && (
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 leading-[18px]">
                    <b>Avara AI</b> merapikan {aiCount.noted} keterangan
                    {aiCount.categorized > 0 ? ` dan mengisi ${aiCount.categorized} kategori` : ''}. Cek sebelum menyimpan.
                  </span>
                  <button className="shrink-0 cursor-pointer font-bold text-brand-600 underline"
                          onClick={() => { setRows((rs) => revertAi(rs)); setAiInfo(null) }}>
                    Kembalikan
                  </button>
                </div>
              )}
              {aiInfo?.failed && (
                <p className={'mb-0 text-[11.5px] text-[var(--amber)] ' + (aiCount.noted > 0 || aiCount.categorized > 0 ? 'mt-1.5' : '')}>
                  Sebagian baris gagal dirapikan Avara AI; dipakai apa adanya.
                </p>
              )}
              {aiInfo?.skipped > 0 && (
                <p className="mb-0 mt-1.5 text-[11.5px] text-muted">
                  {aiInfo.skipped} baris lewat batas rapikan otomatis; dipakai apa adanya.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-3 overflow-hidden rounded-card border border-line bg-white">
          {visible.map((r, i) => {
            const idx = i
            const merged = r.pairedInto != null
            const off = !r.include
            const otherName = otherNameOf(r)
            const plus = r.pair ? r.pair.fromAccountId !== r.account_id : r.kind === 'pemasukan'
            const newDay = i === 0 || r.date !== visible[i - 1].date
            return (
              <div key={`${r.date}-${r.amount}-${i}`} data-row-kind={r.pair ? 'transfer' : r.kind}>
                {newDay && (
                  <div className={'px-4 pb-1.5 pt-3.5 text-xs font-extrabold uppercase tracking-[0.06em] text-muted ' + (i ? 'border-t border-line' : '')}>
                    {fmtDay(r.date)}
                  </div>
                )}
                <div className={'border-line ' + (i && !newDay ? 'border-t' : '')}>
                  <div className="flex items-start gap-2.5 px-4 py-3">
                    {merged ? (
                      <span aria-hidden="true" className="-my-1 -ml-3 -mr-1.5 h-11 w-11 shrink-0" />
                    ) : r.pair?.source === 'existing' ? (
                      <span aria-hidden="true" className="-my-1 -ml-3 -mr-1.5 grid h-11 w-11 shrink-0 place-items-center text-brand-600">
                        <Icon name="av-transfer" size={14} />
                      </span>
                    ) : r.recon?.status === 'previous' ? (
                      <span aria-hidden="true" className="-my-1 -ml-3 -mr-1.5 grid h-11 w-11 shrink-0 place-items-center text-muted">
                        <Icon name="lock" size={14} />
                      </span>
                    ) : (
                      <label className="-my-1 -ml-3 -mr-1.5 grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
                        <input type="checkbox" checked={r.include}
                               onChange={(e) => setRows((rs) => withReconInclude(rs, idx, e.target.checked))}
                               className="peer sr-only" aria-label={`Sertakan ${r.note || 'baris ini'}`} />
                        <span aria-hidden="true"
                              className="grid h-[22px] w-[22px] place-items-center rounded-md border-2 border-muted/50 text-white peer-checked:border-brand-500 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 [&_svg]:opacity-0 peer-checked:[&_svg]:opacity-100">
                          <Icon name="check" size={14} />
                        </span>
                      </label>
                    )}
                    {tileFor(r, categories)}
                    <button className="min-w-0 flex-1 cursor-pointer text-left"
                            onClick={() => !merged && r.recon?.status !== 'previous' && setEdit(idx)}
                            aria-haspopup="dialog" disabled={merged || r.recon?.status === 'previous'}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={'truncate text-[15px] font-bold ' + (off ? 'text-muted' : '')}>{r.note || '(tanpa keterangan)'}</span>
                        <b className={'shrink-0 text-[15px] tabular-nums ' + (off ? 'text-muted' : plus ? 'text-pos' : 'text-ink')}>
                          {plus ? '+' : '−'}{rupiah(r.amount)}
                        </b>
                      </div>
                      <div className="truncate text-[13px] text-muted">
                        {r.pair ? `Transfer ↔ ${otherName}` : (categories.find((c) => c.id === r.category_id)?.name || 'Tanpa kategori')}
                        {r.time ? ` · ${timeLabel(r.time)}` : ''}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 empty:hidden">
                        {r.categoryGuessed && <span className={tagSoft}>kategori ditebak</span>}
                        {r.pair && !merged && (
                          <span role="button" tabIndex={0} data-pair={otherName}
                                aria-label={`Lepas pasangan transfer ${otherName}`}
                                title={`Lepas pasangan transfer ${otherName}`}
                                onClick={(e) => { e.stopPropagation(); setRows((rs) => releasePair(rs, idx)) }}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setRows((rs) => releasePair(rs, idx)) } }}
                                className={tagSoft + ' cursor-pointer gap-1'}>
                            Transfer ↔ {otherName}<Icon name="x" size={10} />
                          </span>
                        )}
                        {merged && <span className={tagSoft}>digabung ke baris #{r.pairedInto + 1}</span>}
                        {r.pair?.source === 'existing' && <span className={tagWarn}>digabung ke catatan lama</span>}
                        {reconTag(r)}
                        {r.duplicate && !(r.recon && r.recon.status === 'matched') && <span className={tagWarn}>sudah ada</span>}
                        {r.wasTransfer && <span className={tagSoft}>transfer? periksa</span>}
                        {r.kindGuessed && <span className={tagWarn}>jenis ditebak</span>}
                        {r.noteAi && <span className={tagSoft}>dirapikan AI</span>}
                        {r.imported && <span className={tag + ' bg-[var(--ok-bg)] text-pos'}>tersimpan</span>}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
          {!showAll && rows.length > PAGE && (
            <button className="min-h-[52px] w-full cursor-pointer border-t border-line text-sm font-extrabold text-brand-600"
                    onClick={() => setShowAll(true)}>
              Tampilkan {rows.length - PAGE} baris lainnya
            </button>
          )}
        </div>
      </section>

      <button type="button" data-import-add onClick={() => addRef.current?.click()} disabled={!online}
              className={pillBtn2 + ' mt-3 w-full !min-h-12'}>
        <Icon name="plus" size={16} /> {current(batch)?.gambar ? 'Tambah screenshot atau berkas' : 'Tambah berkas lain'}
      </button>
      {current(batch)?.gambar && (
        <p className="mb-0 mt-2 text-center text-[12px] text-muted">
          Screenshot baru digabung ke daftar ini. Centang dan editanmu tetap.
        </p>
      )}
      <input ref={addRef} type="file" multiple
             accept=".csv,.pdf,.xlsx,image/*,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
             className="hidden" onChange={addFiles} />

      {/* AKSI: menempel di dasar layar, selalu terlihat saat daftar digulir. Padding bawah KelolaFrame dimatikan di
          `styles/impor.css`, jadi bilah tidak ikut naik saat gulir mentok; `-mx-3` membuatnya selebar layar. */}
      <div className="sticky bottom-0 z-10 -mx-3 mt-5 flex items-center gap-3 border-t border-line bg-white px-4 pb-[max(0.75rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))] pt-3"
           data-import-bar>
        {showOffer && (
          <div role="status" data-offer
               className="absolute inset-x-3 bottom-full mb-3 flex items-center gap-2 rounded-box bg-ink py-3 pl-4 pr-2 text-[var(--surface)] shadow-lg">
            <span className="min-w-0 flex-1 text-[13.5px] leading-snug">
              Ada {similar.length} baris lain <b>{rows[offer].note}</b>. Pakai {categories.find((c) => c.id === rows[offer].category_id)?.name} juga?
            </span>
            <button type="button" className="min-h-11 shrink-0 cursor-pointer rounded-full bg-[var(--surface)] px-4 text-[14px] font-extrabold text-brand-600"
                    onClick={() => (similar.length === 1 ? applySimilar(similar) : setSimilarOpen(true))}>
              {similar.length === 1 ? 'Terapkan' : 'Pilih'}
            </button>
            <button type="button" aria-label="Tutup tawaran" className="grid h-11 w-9 shrink-0 cursor-pointer place-items-center" onClick={() => setOffer(null)}>
              <Icon name="x" size={14} />
            </button>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-extrabold tabular-nums">
            {picked.length} transaksi baru{pendingRecon.length > 0 ? ` · ${pendingRecon.length} perlu dicek` : ''}
          </div>
          <div className="truncate text-[13.5px] tabular-nums text-muted">Saldo jadi {rupiah(after)}</div>
        </div>
        <button className={pillBtn + ' !min-h-[52px] shrink-0 !px-6 !text-[16px]'}
                disabled={!rows.length || pendingRecon.length > 0 || !online || !!aiRun} onClick={save}>
          <Icon name="check" size={18} />
          {aiRun ? 'Menunggu AI…' : pendingRecon.length > 0 ? `Putuskan ${pendingRecon.length} baris` : 'Simpan impor'}
        </button>
      </div>

      {similarOpen && offer != null && (
        <PickerLayer>
          <BottomSheet label="Baris serupa" layer="z-[55]" onClose={closeSimilar}>
            <ImportSerupa rows={rows} ids={similar} source={rows[offer]} categories={categories}
                          onApply={applySimilar} onClose={closeSimilar} />
          </BottomSheet>
        </PickerLayer>
      )}

      {leaving && (
        <PickerLayer>
          <Sheet dialog above title="Keluar dari impor?" onClose={() => setLeaving(false)}>
            {(close) => (
              <div data-leave>
                <p className="mb-0 mt-2 text-[14px] leading-snug text-muted">
                  {picked.length} transaksi belum disimpan.{remaining(batch) > 0 ? ' Berkas lain di antrean tidak ikut disimpan.' : ''}
                </p>
                <button className={pillBtn + ' mt-4 w-full !min-h-12'} onClick={() => close(keepDraft)}>Simpan sebagai draf</button>
                <button className={pillBtn2 + ' mt-2 w-full !min-h-12 !bg-[var(--alert-bg)] !text-neg'}
                        onClick={() => close(() => { discardDraft(); setLeaving(false); reset() })}>Buang</button>
                <button type="button" className="mt-1 min-h-11 w-full cursor-pointer text-[15px] font-bold text-brand-600" onClick={() => close()}>
                  Lanjut periksa
                </button>
              </div>
            )}
          </Sheet>
        </PickerLayer>
      )}

      {/* LEMBAR BAWAH: ubah baris / pilih wallet / wallet baru. Lewat portal ke <body> (lihat WalletPick). */}
      {held.mounted && sd && (
        <PickerLayer>
          <BottomSheet label={SHEET_LABEL[sView]} layer="z-[55]" onClose={closeSheet} closing={held.closing}
                       contentKey={sView} depth={SHEET_DEPTH[sView]}>
            {sView === 'new' && (
              <>
                <div className="mb-4 flex items-center gap-2.5">
                  <ImportBackBtn onClick={closeNew} />
                  <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Wallet baru</h3>
                </div>
                <ImportNewWalletForm
                  newName={newName} setNewName={setNewName}
                  newKind={newKind} setNewKind={setNewKind}
                  onAdd={addNew} onClose={closeNew}
                />
              </>
            )}
            {sView === 'wallet' && (
              <ImportWalletPick
                target={sd.pickFor}
                account={account}
                rows={rows}
                walletList={walletList}
                onAssign={assignWallet}
                onClosePick={() => setPickFor(null)}
                onOpenNew={openNew}
              />
            )}
            {sView === 'edit' && (
              <ImportRowEdit
                idx={sd.edit}
                row={rows[sd.edit]}
                categories={categories}
                walletList={walletList}
                otherName={otherNameOf(rows[sd.edit] || {})}
                showTime={showTime}
                setShowTime={setShowTime}
                onPatch={patch}
                onChangeKind={changeKind}
                onClose={() => setEdit(-1)}
                onExclude={() => { setRows((rs) => withReconInclude(rs, sd.edit, false)); setEdit(-1) }}
                onOpenWalletPick={(i) => setPickFor(i)}
              />
            )}
          </BottomSheet>
        </PickerLayer>
      )}
    </div>
  )
}
