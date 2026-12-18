import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { btn, input, label, pillBtn, pillBtn2 } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import { useHeldPanel } from '../../lib/view/panel'
import { useViewLayer } from '../../lib/view/history'
import { downloadCsv } from '../../lib/impor/csv'
import { rulesFromTransactions, suggestCategory } from '../../lib/finance/rules'
import {
  readImportFile, finalizeRows, markDuplicates, dedupeKey,
  findTransferPairs, planSaldo, matchName,
  pairByRef, markPairDuplicates, splitPockets, planKantong,
} from '../../lib/impor/impor'
import {
  detectWalletFromLegal, enrichRows, headText, identifyWallet, matchWallet, revertAi,
} from '../../lib/impor/statementAi'
import { smartParse } from '../../lib/impor/bacaTabel'
import {
  prepareReconciliation, decideReconciliation, withReconInclude, pendingCandidates,
  highConfidencePending, confirmHighConfidence, setReconUseBankNote, rowStatementStatus,
  summaryReconciliation, findMissingFromStatement, statementBalanceCheck,
  remapFingerprint, remapReconRow,
} from '../../lib/impor/rekonsiliasi'
import {
  emptyBatch, startBatch, isMulti, remaining, upcoming, record, advance as advanceBatch, lastOk, summary as batchSummary,
} from '../../lib/impor/antrean'
import { walletKind } from '../../lib/util/walletLogo'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'
import { planInduk } from '../../lib/finance/walletInduk'
import { walletKey } from '../../lib/util/walletDraft'
import { clock, timeLabel } from '../../lib/util/dates'
import { aiOn } from '../../lib/view/avaraAi'
import Icon, { hasIcon } from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import IconTile from '../ui/IconTile'
import KelolaHead, { KLABEL, KCARD, KROW, CatTile } from '../layout/KelolaHead'
import DateField from '../ui/DateField'
import MoneyInput from '../ui/MoneyInput'
import TimeWheel from '../ui/TimeWheel'
import AnimatedRupiah from '../ui/AnimatedRupiah'
import Collapse from '../ui/Collapse'
import WalletMark from '../wallet/WalletMark'
import { akhirDariKepala } from '../../lib/finance/walletKartu'
import { PickerLayer, ROW as SHEET_ROW } from '../wallet/WalletPick'
import { BottomSheet } from '../wallet/WalletSheets'

const fmtDay = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Tanpa tanggal'

const shortDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

const chipCls = 'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold'
/* Kapsul pilihan di kartu cara membaca berkas: terpilih = biru penuh, lainnya = biru lembut. */
const pickCls = (on) => 'min-h-10 cursor-pointer rounded-full px-3.5 text-[14px] font-bold '
  + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')
/* Pilihan jenis (segmen) di lembar bawah: terpilih = biru penuh, di atas alas biru sangat lembut. */
const segCls = (on) => 'min-h-12 flex-1 cursor-pointer rounded-xl text-[15px] font-extrabold ' + (on ? 'bg-brand-500 text-white' : 'text-ink')
const PAGE = 60
const MODES = [
  ['samakan', 'Samakan ke saldo akhir', 'Saldo awal wallet digeser agar cocok dengan saldo akhir.', 'sliders'],
  ['awal', 'Isi saldo awal dari berkas', 'Pakai saldo awal dari berkas, tanpa geser ke akhir.', 'play'],
  ['tetap', 'Jangan ubah saldo', 'Hanya transaksi ditambahkan; saldo awal wallet tetap.', 'lock'],
]

const isPicked = (r) =>
  Boolean(
    r.include && !r.pairedInto && r.pair?.source !== 'existing'
    && r.account_id && Number(r.amount) > 0 && r.date
  )

/* Efek satu baris impor terhadap saldo sebuah wallet. Baris berpasangan sudah
   menjadi satu transaksi transfer, jadi arahnya ditentukan sisi wallet-nya. */
const rowEffect = (r, accountId) => {
  const n = Number(r.amount) || 0
  if (r.pair) {
    if (r.pair.toAccountId === accountId && r.pair.fromAccountId === accountId) return 0
    if (r.pair.toAccountId === accountId) return n
    if (r.pair.fromAccountId === accountId) return -n
    return 0
  }
  return r.kind === 'pemasukan' ? n : -n
}

const pairOtherId = (r) => {
  const p = r?.pair
  if (!p) return ''
  return p.fromAccountId === r.account_id ? p.toAccountId : p.fromAccountId
}

const NEW = '__baru__'
const KIND_TEXT = { bank: 'Bank', ewallet: 'E-wallet' }

/* Wallet yang BELUM ada di database. Id-nya sementara (`baru:…`); wallet dibuat sungguhan saat menyimpan, jadi
   membatalkan impor tidak meninggalkan wallet kosong. Saldo awal 0 itu wajar: pengguna baru memang mulai dari
   nol, dan saldo awal yang sebenarnya dihitung lewat pilihan cara mencocokkan saldo. */
const makePending = (name, kind) => ({
  id: `baru:${walletKey(name)}`,
  name,
  kind: kind || walletKind(name),
  balance: 0,
  opening_balance: 0,
  pending: true,
})

/* Melepas satu pasangan transfer: pasangannya yang tadi disembunyikan
   (`pairedInto`) dikembalikan ke daftar sebagai baris biasa, dan baris yang
   tadinya menjadi transfer kembali ke arah aslinya (keluar/masuk). */
const releasePair = (rs, i) => {
  const row = rs[i]
  const partner = row?.pair?.partnerIndex
  const kind = row?.pair
    ? (row.account_id === row.pair.fromAccountId ? 'pengeluaran' : 'pemasukan')
    : row?.kind
  return rs.map((r, j) => {
    if (j === i) return { ...r, pair: null, pairedWith: undefined, kind, include: true }
    if (partner != null && j === partner) {
      return { ...r, pair: null, pairedWith: undefined, pairedInto: undefined, include: !r.duplicate }
    }
    return r
  })
}

/* Setelah wallet baru benar-benar dibuat, id sementaranya diganti id asli di semua baris
   (termasuk pasangan transfer dan sidik rekonsiliasi). */
const remapRow = (r, map) => remapReconRow(r, map)

const fileSize = (n) => {
  const b = Number(n) || 0
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(b / 1024))} KB`
}
const fileType = (name = '') => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || 'berkas').toUpperCase()

/* Langkah membaca berkas. Merapikan dengan Avara AI tidak di sini: berjalan di latar
   sesudah layar periksa terbuka, jadi pengguna tidak menunggu. */
const READ_STEPS = ['Membaca isi berkas', 'Mengenali bank atau e-wallet', 'Mencari duplikat dan transfer']

/* Penanda antrean (hanya bila berkas lebih dari satu): "Berkas 2 dari 3" dan, di layar periksa, Lewati. */
function BatchChip({ i, n, onSkip }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3" data-import-batch>
      <span className="rounded-full bg-brand-100 px-3 py-1 text-[13px] font-extrabold tabular-nums text-brand-600">
        Berkas {i + 1} dari {n}
      </span>
      {onSkip && (
        <button type="button" onClick={onSkip} className="min-h-10 cursor-pointer text-[13px] font-bold text-brand-600">
          Lewati berkas ini
        </button>
      )}
    </div>
  )
}

/* Tiga langkah impor di atas layar membaca, periksa, simpan, dan selesai. `at` = langkah yang sedang
   jalan (0 berkas, 1 periksa, 2 simpan); 3 = semuanya sudah selesai. */
const STEPS = ['Berkas', 'Periksa data', 'Simpan']
function ImportSteps({ at }) {
  return (
    <ol className="m-0 mt-4 grid list-none grid-cols-3 gap-1.5 p-0" aria-label="Langkah impor">
      {STEPS.map((text, i) => {
        const st = i < at ? 'done' : i === at ? 'now' : 'next'
        return (
          <li key={text} aria-current={st === 'now' ? 'step' : undefined}>
            <div className={'h-1 rounded-full ' + (st === 'next' ? 'bg-line' : 'bg-brand-500')} />
            <div className={'mt-1.5 flex items-center gap-1 text-xs '
              + (st === 'done' ? 'font-bold text-brand-600' : st === 'now' ? 'font-extrabold' : 'font-bold text-muted')}>
              {st === 'done' && <Icon name="check" size={12} />}{text}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* Saldo akhir di layar selesai: mulai dari saldo sebelum impor lalu bergerak ke saldo sesudahnya. */
function SaldoAfter({ before, after }) {
  const [v, setV] = useState(before)
  useEffect(() => {
    const t = setTimeout(() => setV(after), 450)
    return () => clearTimeout(t)
  }, [after])
  return <AnimatedRupiah value={v} data-saldo-after />
}

/* Fungsi RPC belum ada di database (migrasi belum dijalankan). */
const rpcMissing = (err) =>
  err?.code === 'PGRST202' || err?.code === '42883' || /impor_transaksi/.test(err?.message || '') && /could not find|does not exist/i.test(err?.message || '')
const reconRpcMissing = (err) =>
  err?.code === 'PGRST202' || err?.code === '42883' || /simpan_rekonsiliasi/.test(err?.message || '') && /could not find|does not exist/i.test(err?.message || '')

export default function ImportTransactions({
  accounts = [], categories = [], txs = [], trades = [], investments = [], openings = [], takenNames = [],
  userId = null, online = true, initialFile = null, askAi, onDone, onClose,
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
  const [extra, setExtra] = useState([])        // wallet baru (belum/sudah dibuat) di luar `accounts`
  const [detected, setDetected] = useState(null) // wallet yang dikenali dari berkas: { id, name, kind, existing }
  const [pockets, setPockets] = useState(null)  // statement berkantong (Krom): daftar kantong, tiap kantong satu wallet
  const [aiInfo, setAiInfo] = useState(null)
  const [newFor, setNewFor] = useState(null)    // null | 'default' | indeks baris
  const [pickFor, setPickFor] = useState(null)  // daftar wallet berikon terbuka: null | 'default' | indeks baris
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState(null)
  const fileRef = useRef(null)
  const autoRan = useRef(false)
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

  const parse = async (file) => {
    const run = ++parseId.current
    const stale = () => run !== parseId.current
    stopAi()
    setReading({ name: file.name || 'berkas', size: file.size, step: 0 })
    setStage('busy')
    setError('')
    setProgress('')
    try {
      const ai = aiOn() && online && typeof askAi === 'function'
      /* Pembaca lokal dulu; bila susunan berkas belum dikenal: susunan bank yang pernah dipelajari, lalu
         Avara AI (hasilnya dicocokkan dengan saldo/ringkasan bank sebelum dipakai). */
      const doc = await readImportFile(file)
      if (stale()) return
      const res = await smartParse(doc, {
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
      const made = new Map()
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
      if (target) setAccount(target.id)
      else if (pocketList) setAccount(pocketList[0].accountId)
      setExtra([...made.values()])

      const fin = finalizeRows(rowsIn, {
        accounts: pool,
        categories,
        fallbackAccount,
        fallbackCategory: '',
      })
      /* Aturan merchant dari riwayat hanya MENGISI baris yang masih kosong.
         Kolom "kategori" di berkas dan nama kategori di keterangan tetap
         menang; baris hasil tebakan ditandai supaya bisa diperiksa. */
      const learned = rulesFromTransactions(txs)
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
      const withRef = pairByRef(withCat, pool)
      const withDup = markPairDuplicates(markDuplicates(withRef, txs), txs)
      const withPairs = findTransferPairs(withDup, txs, pool)
      let ready = withPairs.map((r) => (
        r.kind === 'transfer' && !r.pair ? { ...r, kind: 'pengeluaran', wasTransfer: true } : r
      ))

      ready = ready.map((r, i) => ({ ...r, _k: i }))
      setReading((r) => ({ ...r, step: 3, dup: ready.filter((x) => x.duplicate).length, pair: ready.filter((x) => x.pair).length }))

      /* Riwayat mutasi yang pernah disimpan: baris yang sudah dicocokkan/diabaikan tidak
         ditanyakan lagi saat statement yang sama diimpor ulang. Bila migrasi belum jalan,
         pembacaan gagal dan dianggap belum ada riwayat. */
      let previousLines = []
      const realPool = pool.filter((a) => a?.id && !String(a.id).startsWith('baru:'))
      const dates = ready.map((r) => r.date).filter(Boolean).sort()
      if (realPool.length && dates.length) {
        try {
          let q = supabase.from('statement_lines')
            .select('fingerprint,status,tx_id,trade_id')
            .in('account_id', realPool.map((a) => a.id))
            .gte('occurred_on', dates[0]).lte('occurred_on', dates[dates.length - 1])
          if (userId) q = q.eq('user_id', userId)
          const { data, error } = await q
          if (!error && Array.isArray(data)) previousLines = data
        } catch { previousLines = [] }
      }
      if (stale()) return
      prevLinesRef.current = previousLines

      const metaNow = res.meta ?? null
      const recon = prepareReconciliation({
        rows: ready, txs, trades, accounts: pool, previousLines,
        investments, meta: metaNow,
      })
      setAiInfo(null)
      setRows(recon.rows)
      setMeta(metaNow)
      setWarnings(res.warnings || [])
      setFileName(file.name || 'berkas')
      setShowAll(recon.rows.length <= 200)
      setSaldoMode('samakan')
      setResult(null)
      setEdit(-1)
      setNewFor(null)
      setPickFor(null)
      setProgress('')
      setStage('review')
      /* Avara AI terakhir, SETELAH duplikat, pasangan transfer, dan kandidat rekonsiliasi dicari
         (semuanya bergantung pada keterangan asli bank), dan di latar: layar periksa sudah terbuka. */
      if (ai && recon.rows.length) startAi(recon.rows)
    } catch (e) {
      if (stale()) return
      setProgress('')
      const msg = e?.message || 'Gagal membaca berkas.'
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

  const pickFile = (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    begin(files)
  }

  const begin = (files) => {
    const b = startBatch(files)
    if (!b.files.length) return
    setBatch(b)
    parse(b.files[0])
  }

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
  const skipFile = () => { stopAi(); nextFile({ name: fileName, status: 'lewati' }) }

  const patch = (i, p) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)))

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

  const changeUnsigned = (kind) => {
    setUnsigned(kind)
    setRows((rs) => rs.map((r) => (r.kindGuessed ? { ...r, kind } : r)))
  }

  const changeKind = (i, kind) => setRows((rs) => {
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
  const after = kantongPlans ? sumKantong('after') : Number(plan?.after ?? before)
  const delta = kantongPlans ? after - before : Number(plan?.delta ?? (after - before))
  const saldoWarnings = kantongPlans ? kantongPlans.flatMap((k) => k.warnings || []) : (plan?.warnings || [])
  const openingNow = plan?.openingNow ?? Number(openings.find((o) => o.id === destId)?.opening_balance ?? 0)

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
    const planNow = plan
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
    if (saldoMode !== 'tetap') used.add(destId)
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
    const setOpening = saldoMode !== 'tetap' && !planNow?.failed && Number.isFinite(planNow?.opening)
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
        matched: reconNow.matched, trades: reconNow.trades, ignored: reconNow.ignored,
        from: days[0] || '', to: days[days.length - 1] || '',
        wallet: kantongPlans ? bankLabel : (wallet?.name || 'wallet'),
        kind: kantongPlans ? 'bank' : wallet?.kind, mode: saldoMode,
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
    setStage('pick')
  }

  /* Layar sesudah memilih berkas: membaca, menyimpan, selesai. Ketiganya berbagi kepala halaman dan
     bilah tiga langkah dengan layar periksa, jadi pindah antar layar terasa satu alur. */
  const stepCard = 'rounded-card border border-line bg-white'

  if (stage === 'done') {
    const r = result || {}
    const multi = isMulti(batch)
    const left = remaining(batch)
    const sum = batchSummary(batch.log)
    /* Berkas terakhir di antrean: layar selesai merangkum SEMUA berkas, bukan hanya berkas terakhir. */
    const totalMode = multi && left === 0
    const parts = [
      ['Pemasukan', r.inc, 'flow-in', 'green', '+', 'text-pos'],
      ['Pengeluaran', r.out, 'flow-out', 'red', '−', 'text-neg'],
      ['Transfer', r.tr, 'swap', 'blue', '', ''],
    ].filter(([, v]) => v?.n > 0)
    const span = r.from && r.to
      ? (r.from === r.to ? shortDate(r.from) : `${shortDate(r.from)} – ${shortDate(r.to)}`)
      : ''
    const openingNote = r.opened
      ? 'Saldo awal wallet disesuaikan dengan berkas.'
      : r.mode === 'tetap' ? 'Saldo awal wallet tidak diubah.' : ''
    return (
      <div data-import-stage="done" className="mx-auto w-full max-w-md">
        <KelolaHead title={multi && left > 0 ? `Berkas ${batch.i + 1} dari ${batch.files.length} selesai` : 'Impor selesai'} onBack={onClose} />
        <ImportSteps at={3} />

        <section className={stepCard + ' mt-4 px-5 pb-6 pt-7 text-center'} role="status">
          <svg className="imp-pop mx-auto block" width="76" height="76" viewBox="0 0 76 76" fill="none" aria-hidden="true">
            <circle cx="38" cy="38" r="37" style={{ fill: 'color-mix(in srgb, var(--pos) 16%, transparent)' }} />
            <circle className="imp-ring" cx="38" cy="38" r="35" stroke="var(--pos)" strokeWidth="3" strokeLinecap="round"
                    pathLength="1" transform="rotate(-90 38 38)" />
            <path className="imp-ring" style={{ animationDelay: '.5s' }} d="M24 39.5 L33.5 49 L52 28"
                  stroke="var(--pos)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
          </svg>
          <h2 className="m-0 mt-4 text-[26px] font-extrabold leading-tight tracking-tight tabular-nums">
            {totalMode
              ? `${sum.transaksi} transaksi diimpor`
              : r.count > 0 ? `${r.count} transaksi diimpor` : 'Rekonsiliasi tersimpan'}
          </h2>
          {totalMode ? (
            <p className="mb-0 mt-1.5 text-[14px] text-muted">
              dari <b className="text-ink">{sum.berkas} berkas</b>
              {sum.lewati > 0 && ` · ${sum.lewati} dilewati`}
              {sum.gagal > 0 && ` · ${sum.gagal} gagal dibaca`}
            </p>
          ) : (
            <p className="mb-0 mt-1.5 text-[14px] text-muted">
              ke wallet <b className="text-ink">{r.wallet}</b>
            </p>
          )}
          {!totalMode && span && <p className="mb-0 mt-0.5 text-[13px] text-muted">{span}</p>}
          {left > 0 && (
            <p className="mb-0 mt-3 text-[13px] text-muted">
              Berikutnya: <b className="text-ink">{upcoming(batch)?.name}</b>
            </p>
          )}
        </section>

        {totalMode && (
          <div className="imp-rise" style={{ animationDelay: '.45s' }}>
            <div className={KLABEL}>Semua berkas · saldo wallet sekarang</div>
            <div className={KCARD}>
              {batch.log.map((l) => (
                <div key={l.index} className={KROW}>
                  <IconTile soft icon={l.status === 'ok' ? 'check' : 'alert'}
                            tint={l.status === 'ok' ? 'green' : l.status === 'gagal' ? 'red' : 'slate'} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold">{l.name}</div>
                    <div className="truncate text-[12.5px] text-muted">
                      {l.status === 'ok' ? `${l.count} transaksi · ${l.wallet}` : l.status === 'lewati' ? 'Dilewati' : 'Gagal dibaca'}
                    </div>
                  </div>
                  {l.status === 'ok' && (
                    <div className="shrink-0 text-[14px] font-extrabold tabular-nums">{rupiah(l.result?.after ?? 0)}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {!totalMode && parts.length > 0 && (
          <div className="imp-rise" style={{ animationDelay: '.45s' }}>
            <div className={KLABEL}>Yang masuk ke catatan</div>
            <div className={KCARD}>
              {parts.map(([name, v, icon, tint, sign, tone]) => (
                <div key={name} className={KROW}>
                  <IconTile soft icon={icon} tint={tint} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold">{name}</div>
                    <div className="text-[12.5px] text-muted">{v.n} transaksi</div>
                  </div>
                  <div className={'shrink-0 text-[15px] font-extrabold tabular-nums ' + tone}>{sign}{rupiah(v.sum)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!totalMode && ((r.matched ?? 0) > 0 || (r.ignored ?? 0) > 0) && (
          <div className="imp-rise" style={{ animationDelay: '.5s' }} data-import-recon-result>
            <div className={KLABEL}>Rekonsiliasi</div>
            <div className={KCARD}>
              {[
                ['Sudah cocok dengan catatan', Math.max(0, (r.matched ?? 0) - (r.trades ?? 0)), 'check', 'green'],
                ['Sudah tercatat sebagai investasi', r.trades ?? 0, 'invest', 'blue'],
                ['Diabaikan', r.ignored ?? 0, 'x', 'slate'],
              ].filter(([, n]) => n > 0).map(([name, n, icon, tint]) => (
                <div key={name} className={KROW}>
                  <IconTile soft icon={icon} tint={tint} size={40} />
                  <div className="min-w-0 flex-1 text-[15px] font-bold">{name}</div>
                  <div className="shrink-0 text-[15px] font-extrabold tabular-nums">{n} baris</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!totalMode && (
        <div className="imp-rise" style={{ animationDelay: '.55s' }}>
          <div className={KLABEL}>Saldo setelah impor</div>
          <div className={KCARD + ' p-4'}>
            <div className="flex items-center gap-3">
              <WalletMark name={r.wallet || 'wallet'} kind={r.kind} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-bold">{r.wallet}</div>
                <div className="text-[12.5px] tabular-nums text-muted">Sebelumnya {rupiah(r.before ?? 0)}</div>
              </div>
            </div>
            <div className="mt-3 text-[30px] font-extrabold leading-none tracking-tight tabular-nums">
              <SaldoAfter before={Number(r.before) || 0} after={Number(r.after) || 0} />
            </div>
            {openingNote && <p className="mb-0 mt-2 text-[12.5px] text-muted">{openingNote}</p>}
          </div>

          {(r.created > 0 || r.updated > 0) && (
            <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
              {r.created > 0 && (
                <li className="flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[12.5px]" data-wallet-created>
                  <Icon name="wallet" size={16} className="mt-px shrink-0 text-brand-600" />
                  <span>{r.created === 1 ? 'Wallet baru' : `${r.created} wallet baru`} dibuat otomatis dari berkas.</span>
                </li>
              )}
              {r.updated > 0 && (
                <li className="flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[12.5px]">
                  <Icon name="swap" size={16} className="mt-px shrink-0 text-brand-600" />
                  <span>{r.updated} transfer digabung dengan catatan yang sudah ada, tidak dihitung dua kali.</span>
                </li>
              )}
            </ul>
          )}
        </div>
        )}

        {/* Bilah tombol dipaku ke dasar layar (bukan sticky): isi layar ini pendek, jadi sticky ikut naik saat digulir. */}
        <div className="h-24" aria-hidden="true" />
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white" data-import-bar>
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            {left > 0 ? (
              <>
                <button className={pillBtn2 + ' !min-h-[52px] shrink-0 !px-5 !text-[16px]'} onClick={onClose}>Berhenti</button>
                <button className={pillBtn + ' !min-h-[52px] flex-1 !text-[16px]'} disabled={syncing} onClick={() => nextFile()}>
                  {syncing ? 'Memuat data…' : `Lanjut ke berkas ${batch.i + 2} dari ${batch.files.length}`}
                </button>
              </>
            ) : (
              <>
                <button className={pillBtn2 + ' !min-h-[52px] shrink-0 !px-5 !text-[16px]'} onClick={reset}>Impor lagi</button>
                <button className={pillBtn + ' !min-h-[52px] flex-1 !text-[16px]'} onClick={onClose}>Selesai</button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (stage === 'saving') {
    const m = /(\d+)\s*\/\s*(\d+)/.exec(progress)
    const pct = m && Number(m[2]) > 0 ? Math.min(100, Math.round((Number(m[1]) / Number(m[2])) * 100)) : null
    return (
      <div data-import-stage="saving" className="mx-auto w-full max-w-md">
        <KelolaHead title="Menyimpan" />
        <ImportSteps at={2} />

        <section className={stepCard + ' mt-4 px-5 pb-6 pt-7 text-center'} role="status" aria-live="polite">
          <div className="relative mx-auto grid h-[76px] w-[76px] place-items-center">
            <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-[var(--chip)] border-t-brand-500 motion-reduce:animate-none" />
            {wallet
              ? <WalletMark name={wallet.name} kind={wallet.kind} size={40} />
              : <IconTile icon="wallet" tint="slate" size={40} />}
          </div>
          <p className="mb-0 mt-4 text-[20px] font-extrabold tabular-nums">{progress || 'Menyimpan…'}</p>
          <p className="mb-0 mt-1 text-[13.5px] text-muted">{picked.length} transaksi ke {wallet?.name || 'wallet'}</p>
          <div className="mx-auto mt-5 h-1.5 max-w-[220px] overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Kemajuan menyimpan"
               {...(pct != null ? { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct } : {})}>
            {pct != null
              ? <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(4, pct)}%` }} />
              : <div className="imp-indet h-full w-2/5 rounded-full bg-brand-500" />}
          </div>
        </section>

        <p className="mb-0 mt-3 flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[11.5px]">
          <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
          <span>Jangan tutup panel ini sampai selesai.</span>
        </p>
      </div>
    )
  }

  if (stage === 'busy') {
    const step = reading?.step ?? 0
    const found = reading?.rows
    const details = [
      found != null ? `${found} baris transaksi ditemukan`
        : reading?.via === 'ai' ? `Susunan belum dikenal, Avara AI membaca tabelnya${reading.prog?.all > 1 ? ` (${reading.prog.done}/${reading.prog.all})` : ''}`
          : reading?.via === 'profil' ? 'Memakai susunan bank yang sudah dikenal'
            : 'Mengambil tanggal, nominal, dan keterangan',
      step < 2 ? 'Dicocokkan dengan wallet yang sudah ada' : (reading?.bank ? reading.bank : 'Tidak dikenali, pakai wallet tujuan'),
      step < 3 ? 'Supaya tidak ada transaksi yang tercatat dua kali'
        : [reading?.dup ? `${reading.dup} duplikat` : 'Tanpa duplikat', reading?.pair ? `${reading.pair} baris transfer` : null].filter(Boolean).join(' · '),
    ]
    const aiNote = aiOn() && online && typeof askAi === 'function'
    const cancel = () => { parseId.current++; setReading(null); setBatch(emptyBatch()); setStage('pick') }
    return (
      <div data-import-stage="busy" className="mx-auto w-full max-w-md">
        <KelolaHead title="Membaca berkas" onBack={cancel} />
        {isMulti(batch) && <BatchChip i={batch.i} n={batch.files.length} />}
        <ImportSteps at={0} />

        <section className={stepCard + ' mt-4 p-4'} aria-label="Berkas yang dibaca">
          <div className="flex items-center gap-3">
            <IconTile icon="file" tint="accent" size={44} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{reading?.name || 'berkas'}</div>
              <div className="mt-0.5 text-xs text-muted">
                {fileType(reading?.name)}{reading?.size ? ` · ${fileSize(reading.size)}` : ''}
              </div>
            </div>
            {found != null && (
              <span className="imp-pop shrink-0 rounded-full bg-brand-100 px-3 py-1 text-[13px] font-extrabold tabular-nums text-brand-600">
                {found} baris
              </span>
            )}
          </div>
          {/* Pratinjau kosong: baris-baris transaksi yang sedang dibaca dari berkas. */}
          <div className="mt-4 flex flex-col gap-3.5" aria-hidden="true">
            {['62%', '48%', '71%', '55%'].map((w, i) => (
              <div key={i} className="flex items-center gap-3" style={{ opacity: 1 - i * 0.18 }}>
                <span className="imp-skel h-9 w-9 shrink-0 !rounded-xl" style={{ '--d': `${i * 0.14}s` }} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="imp-skel block h-3" style={{ width: w, '--d': `${i * 0.14}s` }} />
                  <span className="imp-skel block h-2.5 w-1/3" style={{ '--d': `${i * 0.14}s` }} />
                </div>
                <span className="imp-skel h-3 w-16 shrink-0" style={{ '--d': `${i * 0.14}s` }} />
              </div>
            ))}
          </div>
        </section>

        <ol className={stepCard + ' m-0 mt-3 list-none px-4 py-1'}>
          {READ_STEPS.map((t, i) => {
            const done = i < step
            const now = i === step
            return (
              <li key={t} className={'flex gap-3 py-3 ' + (i ? 'border-t border-line' : '')} aria-current={now ? 'step' : undefined}>
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
                  {done && (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-white">
                      <Icon name="check" size={14} />
                    </span>
                  )}
                  {now && <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-brand-500 border-t-transparent motion-reduce:animate-none" />}
                  {!done && !now && <span className="h-5 w-5 rounded-full border-2 border-line" />}
                </span>
                <span className="min-w-0">
                  <span className={'block text-sm font-bold ' + (done || now ? '' : 'text-muted')}>{t}</span>
                  <span className="mt-0.5 block text-xs text-muted">{details[i]}</span>
                </span>
              </li>
            )
          })}
        </ol>

        <p className="mb-0 mt-3 flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[11.5px]">
          <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
          <span>
            {aiNote
              ? 'Berkas dibaca di perangkatmu. Hanya bagian atas dokumen dan keterangan yang dikirim ke Avara AI.'
              : 'Berkas dibaca di perangkatmu dan tidak diunggah.'}
          </span>
        </p>

        <button className={pillBtn2 + ' mt-4 w-full !min-h-12'} onClick={cancel}>{isMulti(batch) ? 'Batalkan semua' : 'Batal'}</button>
      </div>
    )
  }

  if (stage === 'pick') {
    return (
      <div data-import-stage="pick" className="mx-auto w-full max-w-md">
        <KelolaHead title="Impor transaksi" onBack={onClose} />

        <div className="mt-4 rounded-card border-2 border-dashed border-[#B9C6E8] bg-white p-5 text-center">
          <IconTile icon="download" tint="accent" size={64} className="mx-auto" />
          <p className="mb-0 mt-4 text-[20px] font-extrabold">Pilih satu atau beberapa berkas e-statement</p>
          <div className="mt-3 flex justify-center gap-2">
            {['CSV', 'XLSX', 'PDF'].map((t) => (
              <span key={t} className="rounded-full bg-brand-100 px-3.5 py-1 text-[14px] font-bold text-brand-600">{t}</span>
            ))}
          </div>
          <button className={btn + ' mt-5 w-full !min-h-12 !rounded-full !text-[17px]'} onClick={() => fileRef.current?.click()} disabled={!online}>
            Pilih berkas
          </button>
          <p className="mb-0 mt-3 text-[12.5px] leading-snug text-muted">
            Tiap berkas dibaca, diperiksa, dan disimpan sendiri.
          </p>
          <input ref={fileRef} type="file" multiple
                 accept=".csv,.pdf,.xlsx,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                 className="hidden" onChange={pickFile} />
          {!online && <p className="mb-0 mt-2 text-xs text-neg">Impor butuh internet.</p>}
        </div>

        {history.length > 0 && (
          <section className="mt-5" aria-label="Riwayat impor terakhir" data-import-history>
            <div className={KLABEL + ' !mt-0'}>Statement terakhir</div>
            <div className={KCARD}>
              {history.map((h) => {
                const span = h.period_from && h.period_to
                  ? (h.period_from === h.period_to ? shortDate(h.period_from) : `${shortDate(h.period_from)} – ${shortDate(h.period_to)}`)
                  : ''
                return (
                  <div key={h.id} className={KROW}>
                    <IconTile soft icon="file" tint="accent" size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-bold">{h.file_name || 'Statement'}</div>
                      <div className="truncate text-[12.5px] text-muted">
                        {span ? `${span} · ` : ''}{(h.matched_count || 0) + (h.imported_count || 0)} baris · {h.matched_count || 0} cocok
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        <button className="mx-auto mt-5 block min-h-11 cursor-pointer text-[15px] font-bold text-brand-600 underline" onClick={template}>
          Unduh contoh CSV
        </button>
      </div>
    )
  }

  const visible = showAll ? rows : rows.slice(0, PAGE)

  /* Formulir wallet baru, tampil di dalam lembar bawah (dari "Buat wallet baru" di daftar wallet). Jenis ditebak
     dari nama (katalog logo), bisa diubah. */
  function newWalletForm() {
    const kind = newKind || walletKind(newName)
    return (
      <div data-new-wallet>
        <label className={label + ' !mt-0'}>Nama wallet baru</label>
        <div className="flex items-center gap-3">
          {newName.trim()
            ? <WalletMark name={newName.trim()} kind={kind} size={40} />
            : <IconTile icon="wallet" tint="slate" size={40} />}
          <input className={input} value={newName} maxLength={30} autoFocus placeholder="mis. SeaBank, GoPay, BCA"
                 onChange={(e) => setNewName(e.target.value)}
                 onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addNew() } }} />
        </div>
        <label className={label}>Jenis</label>
        <div className="flex gap-1 rounded-2xl bg-[var(--chip2)] p-1" role="radiogroup" aria-label="Jenis wallet">
          {Object.entries(KIND_TEXT).map(([k, text]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setNewKind(k)} className={segCls(kind === k)}>
              {text}
            </button>
          ))}
        </div>
        <p className="mb-0 mt-3 text-[12.5px] leading-snug text-muted">
          Wallet baru dibuat saat impor disimpan. Saldo 0 tidak masalah; saldo awalnya ikut cara mencocokkan saldo.
        </p>
        <div className="mt-5 flex flex-col gap-1">
          <button type="button" className={pillBtn + ' w-full !min-h-14 !text-[17px]'} onClick={addNew} disabled={!newName.trim()}>
            Tambah wallet
          </button>
          <button type="button" className="min-h-11 cursor-pointer text-[15px] font-extrabold text-brand-600" onClick={closeNew}>
            Batal
          </button>
        </div>
      </div>
    )
  }

  /* Satu layar: wallet + tiga cara mencocokkan saldo + daftar transaksi. Angka saldo di kartu wallet
     langsung mengikuti pilihan cara (`plan`), jadi langkah "Cocokkan saldo" tidak lagi terpisah. */
  const tag = 'inline-flex h-[22px] items-center rounded-full px-2 text-[11px] font-bold'
  const tagSoft = tag + ' bg-brand-100 text-brand-600'
  const tagWarn = tag + ' bg-[var(--warn-bg)] text-[var(--amber)]'
  const tagLong = tag + ' !h-auto min-h-[22px] whitespace-normal py-0.5 text-left'
  const actPri = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-brand-500 px-3.5 text-[13px] font-extrabold text-white hover:bg-brand-600'
  const actSec = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-extrabold text-brand-600 hover:brightness-95'
  const actGhost = 'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full px-2.5 text-[13px] font-extrabold text-muted'
  const confText = (c) => (c === 'tinggi' ? 'yakin' : c === 'rendah' ? 'ragu' : 'perlu dicek')
  const reconTag = (r) => {
    const rec = r.recon
    if (!rec) return null
    if (rec.status === 'previous') return <span className={tagSoft}>pernah diproses</span>
    if (rec.status === 'candidate') {
      if (!rec.decision) return <span className={tagWarn}>perlu dicek</span>
      if (rec.decision === 'match') {
        if (rec.kind === 'trade') return <span className={tagLong + ' bg-brand-100 text-brand-600'}>sudah tercatat sebagai investasi</span>
        if (rec.kind === 'transfer' || rec.transfer) return <span className={tagSoft}>jadi transfer</span>
        return <span className={tagSoft}>cocok</span>
      }
      if (rec.decision === 'new') return <span className={tagSoft}>dicatat baru</span>
      if (rec.decision === 'ignore') return <span className={tagWarn}>diabaikan</span>
    }
    if (rec.status === 'trade') return <span className={tagLong + ' bg-brand-100 text-brand-600'}>sudah tercatat sebagai investasi</span>
    if (rec.status === 'matched') return <span className={tagWarn}>sudah ada</span>
    if (rec.status === 'ignored') return <span className={tagWarn}>diabaikan</span>
    return null
  }
  const deltaSign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const walletName = wallet?.name || 'Wallet tidak dikenal'
  const openingText = kantongPlans
    ? (saldoMode === 'tetap' ? 'Saldo awal tiap kantong tetap' : 'Saldo awal tiap kantong disesuaikan dengan statement')
    : saldoMode === 'tetap' || plan?.opening == null
      ? `Saldo awal wallet tetap ${rupiah(openingNow)}`
      : `Saldo awal wallet jadi ${rupiah(plan.opening)}`

  const otherNameOf = (r) => (r.pair
    ? (r.pairedWith || walletList.find((a) => a.id === pairOtherId(r))?.name || 'wallet lain')
    : '')

  const tileFor = (r) => {
    if (r.pair) return <IconTile soft icon="swap" tint="blue" size={36} />
    const cat = categories.find((c) => c.id === r.category_id)
    const isIn = r.kind === 'pemasukan'
    const icon = cat?.icon && hasIcon(cat.icon) ? cat.icon : (isIn ? 'flow-in' : 'flow-out')
    return <CatTile icon={icon} tint={isIn ? 'green' : 'red'} size={36} />
  }

  /* ISI LEMBAR BAWAH — tiga tampilan dalam satu lembar: formulir baris, daftar wallet, wallet baru. */
  const backBtn = (onClick) => (
    <button type="button" aria-label="Kembali" onClick={onClick}
            className="-ml-1 grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
      <Icon name="chevron-left" size={20} />
    </button>
  )

  /* Daftar wallet berikon (logo bank/e-wallet) + "Buat wallet baru". `target` = 'default' (kartu wallet) atau indeks baris. */
  const walletView = (target) => {
    const current = target === 'default' ? account : rows[target]?.account_id
    return (
      <div data-wallet-pick>
        <div className="flex items-center gap-2.5">
          {target !== 'default' && backBtn(() => setPickFor(null))}
          <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Pilih wallet</h3>
        </div>
        <div className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
          {walletList.map((a) => {
            const on = a.id === current
            return (
              <button key={a.id} type="button" aria-pressed={on} data-wallet-option={a.id}
                      onClick={() => { assignWallet(target, a.id); setPickFor(null) }} className={SHEET_ROW}>
                <WalletMark name={a.name} kind={a.kind} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold leading-tight">{a.name}</span>
                  <span className="block text-[13.5px] tabular-nums text-muted">
                    {a.pending ? 'Baru, dibuat saat menyimpan' : rupiah(a.balance)}
                  </span>
                </span>
                {on && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
              </button>
            )
          })}
          <button type="button" onClick={() => openNew(target)} className={SHEET_ROW} data-wallet-new>
            <IconTile soft icon="plus" tint="accent" size={40} />
            <span className="min-w-0 flex-1 text-[16px] font-bold">Buat wallet baru</span>
          </button>
        </div>
      </div>
    )
  }

  /* Formulir satu baris: kategori berikon dan wallet berlogo, bukan teks polos. */
  const rowView = (idx) => {
    const r = rows[idx]
    if (!r) return null
    const w = walletList.find((a) => a.id === r.account_id)
    const otherName = otherNameOf(r)
    const plus = r.pair ? r.pair.fromAccountId !== r.account_id : r.kind === 'pemasukan'
    const kindNow = r.pair ? 'transfer' : r.kind
    const kinds = [['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan'], ...(r.pair ? [['transfer', 'Transfer']] : [])]
    const cats = kategoriPilihan(categories, r.kind)
    return (
      <div data-row-sheet>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="m-0 min-w-0 truncate text-[22px] font-extrabold tracking-tight">{r.note || '(tanpa keterangan)'}</h3>
          <b className={'shrink-0 text-[22px] tracking-tight tabular-nums ' + (plus ? 'text-pos' : 'text-ink')}>
            {plus ? '+' : '−'}{rupiah(r.amount)}
          </b>
        </div>

        <label className={label}>Jenis</label>
        <SegTabs label="Jenis transaksi" items={kinds.map(([key, text]) => ({ key, label: text }))} value={kindNow}
                 onChange={(k) => { if (k !== kindNow) changeKind(idx, k) }} itemClass="text-[14px]" />

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className={label}>Nominal</label>
            <MoneyInput value={String(r.amount)} onChange={(v) => patch(idx, { amount: Number(v) || 0 })} />
          </div>
          <div className="min-w-0">
            <label className={label}>Tanggal</label>
            <DateField short value={r.date} onChange={(d) => patch(idx, { date: d })} />
          </div>
        </div>

        {/* Jam: terisi dari berkas bila tercetak; boleh dikosongkan. */}
        <div className="mt-3 flex items-center justify-between gap-3">
          <label className="block text-[13px] font-semibold text-muted">Jam</label>
          <div className="flex items-center gap-2">
            {r.time && (
              <button type="button" onClick={() => { patch(idx, { time: null }); setShowTime(false) }}
                      className="min-h-11 cursor-pointer text-[13px] font-bold text-neg">
                Hapus jam
              </button>
            )}
            <button type="button" onClick={() => setShowTime((v) => !v)} aria-expanded={showTime}
                    className="min-h-10 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600">
              {r.time ? timeLabel(r.time) : 'Tanpa jam'}
            </button>
          </div>
        </div>
        {showTime && (
          <div className="rounded-card bg-white px-2 pb-1.5">
            <TimeWheel compact value={timeLabel(r.time) || clock()} onChange={(v) => patch(idx, { time: v })} />
            <div className="flex justify-end px-2 pb-1">
              <button type="button" onClick={() => patch(idx, { time: clock() })}
                      className="min-h-11 cursor-pointer text-[13px] font-extrabold text-brand-600">
                Sekarang
              </button>
            </div>
          </div>
        )}

        <label className={label}>Wallet</label>
        <button type="button" onClick={() => setPickFor(idx)} aria-haspopup="dialog" data-row-wallet
                aria-label={`Wallet: ${w?.name ?? 'belum dipilih'}`}
                className={input + ' flex !min-h-12 cursor-pointer items-center gap-3 text-left'}>
          {w ? <WalletMark name={w.name} kind={w.kind} size={32} /> : <IconTile icon="wallet" tint="slate" size={34} />}
          <span className={'min-w-0 flex-1 truncate text-[15px] font-bold ' + (w ? 'text-ink' : 'text-muted')}>
            {w ? `${w.name}${w.pending ? ' · baru' : ''}` : 'Pilih wallet'}
          </span>
          <Icon name="chevron-down" size={14} className="shrink-0 text-muted" />
        </button>

        <label className={label}>Keterangan</label>
        <textarea className={input + ' min-h-16 resize-none'} rows={2} value={r.note || ''}
                  onChange={(e) => patch(idx, { note: e.target.value, categoryGuessed: false, categoryAi: false })} />
        {r.noteAi && r.rawNote && (
          <p className="mb-0 mt-1.5 text-xs text-muted">
            Asli dari bank: {r.rawNote}{' '}
            <button type="button" className="cursor-pointer font-bold text-brand-600 underline"
                    onClick={() => patch(idx, { note: r.rawNote, noteAi: false })}>
              Pakai yang asli
            </button>
          </p>
        )}

        <div className={label + ' flex items-center gap-2'}>
          Kategori{r.categoryGuessed && <span className={tagSoft}>ditebak</span>}
        </div>
        {r.pair ? (
          <p className="mb-0 text-xs text-muted">
            Baris ini digabung jadi transfer ke {otherName}. Lepas chip transfer kalau ini transaksi biasa.
          </p>
        ) : cats.length === 0 ? (
          <p className="mb-0 text-xs text-muted">Belum ada kategori {r.kind}.</p>
        ) : (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kategori">
            {cats.map((c) => {
              const on = r.category_id === c.id
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} data-cat={c.id}
                        onClick={() => patch(idx, { category_id: on ? '' : c.id, categoryGuessed: false })}
                        className={'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-[1.5px] py-0.5 pl-1 pr-3.5 text-[14px] font-bold '
                          + (on ? 'border-brand-500 bg-[var(--chip)] text-brand-600' : 'border-line bg-white text-ink')}>
                  <CatTile name={c.name} icon={c.icon} size={28} />{c.name}
                </button>
              )
            })}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-1">
          <button className={pillBtn + ' w-full !min-h-14 !text-[17px]'} onClick={() => setEdit(-1)}>Selesai</button>
          {r.include && (
            <button className="min-h-11 cursor-pointer text-[15px] font-extrabold text-neg"
                    onClick={() => { setRows((rs) => withReconInclude(rs, idx, false)); setEdit(-1) }}>
              Jangan sertakan baris ini
            </button>
          )}
        </div>
      </div>
    )
  }

  const sd = held.data
  const sView = !sd ? null : sd.newFor != null ? 'new' : sd.pickFor != null ? 'wallet' : 'edit'
  const SHEET_LABEL = { edit: 'Ubah transaksi', wallet: 'Pilih wallet', new: 'Wallet baru' }
  const SHEET_DEPTH = { edit: 0, wallet: 1, new: 2 }

  return (
    <div data-import-stage="review" className="mx-auto w-full max-w-md">
      <KelolaHead title="Periksa & cocokkan" onBack={() => { stopAi(); setBatch(emptyBatch()); setStage('pick') }} />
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
                <IconTile soft icon={isTrade ? 'invest' : isTransfer ? 'swap' : 'search'}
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
                        <Icon name="swap" size={14} />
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
                    {tileFor(r)}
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

      {/* AKSI: menempel di dasar layar, selalu terlihat saat daftar digulir. `-mx-3`/`-mb-…` membatalkan padding
          KelolaFrame supaya bilah selebar layar (pola yang sama dengan bilah Simpan di form Hutang). */}
      <div className="sticky bottom-0 z-10 -mx-3 -mb-[max(1.75rem,env(safe-area-inset-bottom))] mt-5 flex items-center gap-3 border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
           data-import-bar>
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

      {/* LEMBAR BAWAH: ubah baris / pilih wallet / wallet baru. Lewat portal ke <body> (lihat WalletPick). */}
      {held.mounted && sd && (
        <PickerLayer>
          <BottomSheet label={SHEET_LABEL[sView]} layer="z-[55]" onClose={closeSheet} closing={held.closing}
                       contentKey={sView} depth={SHEET_DEPTH[sView]}>
            {sView === 'new' && (
              <>
                <div className="mb-4 flex items-center gap-2.5">
                  {backBtn(closeNew)}
                  <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Wallet baru</h3>
                </div>
                {newWalletForm()}
              </>
            )}
            {sView === 'wallet' && walletView(sd.pickFor)}
            {sView === 'edit' && rowView(sd.edit)}
          </BottomSheet>
        </PickerLayer>
      )}
    </div>
  )
}
