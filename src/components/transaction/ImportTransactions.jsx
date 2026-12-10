import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { btn, btn2, input, label } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import { downloadCsv } from '../../lib/impor/csv'
import { rulesFromTransactions, suggestCategory } from '../../lib/finance/rules'
import {
  parseImportFile, finalizeRows, markDuplicates, dedupeKey, reparseDates,
  findTransferPairs, planSaldo, matchName,
} from '../../lib/impor/impor'
import { enrichRows, headText, identifyWallet, matchWallet, revertAi } from '../../lib/impor/statementAi'
import { walletKind } from '../../lib/util/walletLogo'
import { walletKey } from '../../lib/util/walletDraft'
import { aiOn } from '../../lib/view/avaraAi'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'
import DateField from '../ui/DateField'
import MoneyInput from '../ui/MoneyInput'
import WalletMark from '../wallet/WalletMark'

const fmtDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'

const chipCls = 'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold'
const PAGE = 60
const SIGNS = { samakan: 'Samakan ke saldo akhir', awal: 'Isi saldo awal dari berkas', tetap: 'Jangan ubah saldo' }
const MODES = [
  ['samakan', 'Samakan ke saldo akhir', 'Saldo awal wallet digeser supaya cocok dengan akhir statement.'],
  ['awal', 'Isi saldo awal dari berkas', 'Pakai saldo awal yang tertulis di statement, tanpa menggeser ke akhir.'],
  ['tetap', 'Jangan ubah saldo', 'Hanya transaksi yang ditambahkan; saldo awal wallet dibiarkan.'],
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
   nol, dan saldo awal yang sebenarnya dihitung di langkah "Cocokkan saldo". */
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

/* Setelah wallet baru benar-benar dibuat, id sementaranya diganti id asli di semua baris (termasuk pasangan transfer). */
const remapRow = (r, map) => {
  const m = (id) => map.get(id) || id
  const next = { ...r, account_id: m(r.account_id) }
  if (r.pair) next.pair = { ...r.pair, fromAccountId: m(r.pair.fromAccountId), toAccountId: m(r.pair.toAccountId) }
  return next
}

const fileSize = (n) => {
  const b = Number(n) || 0
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(b / 1024))} KB`
}
const fileType = (name = '') => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || 'berkas').toUpperCase()

/* Langkah membaca berkas. Merapikan dengan Avara AI tidak di sini: berjalan di latar
   sesudah layar periksa terbuka, jadi pengguna tidak menunggu. */
const READ_STEPS = ['Membaca isi berkas', 'Mengenali bank atau e-wallet', 'Mencari duplikat dan transfer']

/* `impor_transaksi` belum ada di database (migrasi belum dijalankan). */
const rpcMissing = (err) =>
  err?.code === 'PGRST202' || err?.code === '42883' || /impor_transaksi/.test(err?.message || '') && /could not find|does not exist/i.test(err?.message || '')

export default function ImportTransactions({
  accounts = [], categories = [], txs = [], trades = [], openings = [], takenNames = [],
  online = true, initialFile = null, askAi, onDone, onClose,
}) {
  const [stage, setStage] = useState(initialFile ? 'busy' : 'pick')
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [warnings, setWarnings] = useState([])
  const [fileName, setFileName] = useState('')
  const [dayFirst, setDayFirst] = useState(true)
  const [account, setAccount] = useState('')
  const [unsigned, setUnsigned] = useState('pengeluaran')
  const [saldoMode, setSaldoMode] = useState('samakan')
  const [showAll, setShowAll] = useState(false)
  const [showWarn, setShowWarn] = useState(false)
  const [edit, setEdit] = useState(-1)
  const [progress, setProgress] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [extra, setExtra] = useState([])        // wallet baru (belum/sudah dibuat) di luar `accounts`
  const [detected, setDetected] = useState(null) // wallet yang dikenali dari berkas: { id, name, kind, existing }
  const [aiInfo, setAiInfo] = useState(null)
  const [newFor, setNewFor] = useState(null)    // null | 'default' | indeks baris
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState(null)
  const fileRef = useRef(null)
  const autoRan = useRef(false)
  /* Layar membaca: { name, size, step (0..3), rows, bank, dup, pair }. */
  const [reading, setReading] = useState(null)
  /* Avara AI di latar: null | { done, all }. Nomor putaran menghentikan putaran lama
     (berkas diganti, Lewati, panel ditutup); hasilnya yang terlambat dibuang. */
  const [aiRun, setAiRun] = useState(null)
  const aiId = useRef(0)
  const parseId = useRef(0)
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
      if (o !== r && o.noteAi && o.include && !o.duplicate && seenKeys.has(dedupeKey(o))) o = { ...o, duplicate: true, include: false }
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

  const parse = async (file) => {
    const run = ++parseId.current
    const stale = () => run !== parseId.current
    stopAi()
    setReading({ name: file.name || 'berkas', size: file.size, step: 0 })
    setStage('busy')
    setError('')
    setProgress('')
    try {
      const res = await parseImportFile(file, { fallbackKind: unsigned })
      if (stale()) return
      setReading((r) => ({ ...r, step: 1, rows: res.rows.length }))
      const ai = aiOn() && online && typeof askAi === 'function'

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
      let target = null
      let info = null
      if (found) {
        const have = matchWallet(known, found.name)
        target = have || prepare(found.name, found.kind)
        if (target) info = { id: target.id, name: have?.name || found.name, kind: found.kind, existing: !!have }
      }
      setDetected(info)
      setReading((r) => ({ ...r, step: 2, bank: info?.name || null }))
      const pool = [...known, ...made.values()]
      const fallbackAccount = target?.id || account || defaultAccount
      if (target) setAccount(target.id)
      setExtra([...made.values()])

      const fin = finalizeRows(res.rows, {
        accounts: pool,
        categories,
        fallbackAccount,
        fallbackCategory: '',
      })
      /* Aturan merchant dari riwayat hanya MENGISI baris yang masih kosong.
         Kolom "kategori" di berkas dan nama kategori di keterangan tetap
         menang; baris hasil tebakan ditandai supaya bisa diperiksa. */
      const learned = rulesFromTransactions(txs)
      const catById = new Map(categories.map((c) => [c.id, c]))
      const withCat = fin.map((r) => {
        if (r.category_id || !r.note || r.kind === 'transfer') return r
        const id = suggestCategory(r.note, r.kind, learned)
        const cat = id ? catById.get(id) : null
        if (!cat || cat.kind !== r.kind) return r
        return { ...r, category_id: id, categoryGuessed: true }
      })
      const withDup = markDuplicates(withCat, txs)
      const withPairs = findTransferPairs(withDup, txs, pool)
      let ready = withPairs.map((r) => (
        r.kind === 'transfer' && !r.pair ? { ...r, kind: 'pengeluaran', wasTransfer: true } : r
      ))

      ready = ready.map((r, i) => ({ ...r, _k: i }))
      setReading((r) => ({ ...r, step: 3, dup: ready.filter((x) => x.duplicate).length, pair: ready.filter((x) => x.pair).length }))
      setAiInfo(null)
      setRows(ready)
      setMeta(res.meta ?? null)
      setWarnings(res.warnings || [])
      setDayFirst(res.dayFirst ?? true)
      setFileName(file.name || 'berkas')
      setShowAll(ready.length <= 200)
      setSaldoMode('samakan')
      setResult(null)
      setEdit(-1)
      setNewFor(null)
      setProgress('')
      setStage('review')
      /* Avara AI terakhir, SETELAH duplikat dan pasangan transfer dicari (keduanya bergantung pada keterangan asli
         bank), dan di latar: layar periksa sudah terbuka, barisnya berganti sedikit demi sedikit. */
      if (ai && ready.length) startAi(ready)
    } catch (e) {
      if (stale()) return
      setProgress('')
      setError(e?.message || 'Gagal membaca berkas.')
      setStage('pick')
    }
  }

  useEffect(() => {
    if (!initialFile || autoRan.current) return
    autoRan.current = true
    parse(initialFile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile])

  const pickFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) parse(f)
  }

  const patch = (i, p) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)))

  const changeDefaultAccount = (id) => {
    if (id === NEW) return openNew('default')
    setAccount(id)
    setRows((rs) => rs.map((r) => (r.accountMatched ? r : { ...r, account_id: id })))
  }

  const openNew = (target) => { setNewFor(target); setNewName(''); setNewKind(null) }
  const closeNew = () => { setNewFor(null); setNewName(''); setNewKind(null) }
  const assignWallet = (target, id) => {
    if (target === 'default') changeDefaultAccount(id)
    else patch(target, { account_id: id, accountMatched: true })
  }
  const addNew = () => {
    const name = newName.replace(/\s+/g, ' ').trim().slice(0, 30)
    if (!name) return
    const same = walletList.find((w) => walletKey(w.name) === walletKey(name))
    if (same) { assignWallet(newFor, same.id); closeNew(); return }
    if (isTaken(name)) return setError('Nama itu dipakai wallet yang diarsipkan. Pulihkan wallet itu atau pakai nama lain.')
    const w = makePending(name, newKind || walletKind(name))
    setExtra((e) => [...e, w])
    assignWallet(newFor, w.id)
    closeNew()
  }
  const flipKind = (id, kind) => setExtra((e) => e.map((w) => (w.id === id ? { ...w, kind } : w)))

  const changeDayOrder = (first) => {
    setDayFirst(first)
    setEdit(-1)
    setRows((rs) => reparseDates(rs, first))
  }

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
  const mergedOld = rows.filter((r) => r.pair?.source === 'existing').length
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
    if (!meta) return null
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
  }, [meta, saldoMode, destId, wallet, txs, trades, balanceRows])

  const before = Number(plan?.before ?? wallet?.balance ?? 0)
  const after = Number(plan?.after ?? before)
  const delta = Number(plan?.delta ?? (after - before))
  const saldoWarnings = plan?.warnings || []
  const openingNow = plan?.openingNow ?? Number(openings.find((o) => o.id === destId)?.opening_balance ?? 0)

  const saldoTotals = useMemo(() => {
    let masuk = 0
    let keluar = 0
    for (const r of balanceRows) {
      if (r.account_id !== destId) continue
      const e = rowEffect(r, destId)
      if (e > 0) masuk += e
      else keluar += -e
    }
    return { masuk, keluar }
  }, [balanceRows, destId])

  const allSelected = rows.length > 0 && rows.every(
    (r) => r.include || r.pairedInto != null || r.pair?.source === 'existing'
  )
  const toggleAll = () => setRows((rs) => rs.map((r) => (
    r.pairedInto != null || r.pair?.source === 'existing' ? r : { ...r, include: !allSelected }
  )))

  const openSaldo = () => {
    if (aiRun) return setError('Tunggu Avara AI selesai merapikan, atau ketuk Lewati.')
    if (!picked.length) return setError('Belum ada baris yang dipilih.')
    if (!online) return setError('Impor butuh internet.')
    setEdit(-1)
    setStage('saldo')
  }

  const doImport = async () => {
    if (!online) return setError('Impor butuh internet.')
    const chosen = rows.filter(isPicked)
    if (!chosen.length) return setError('Belum ada baris yang dipilih.')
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
    const toMake = extra.filter((w) => w.pending && used.has(w.id))
    const idMap = new Map()
    if (toMake.length) {
      setProgress('Membuat wallet baru…')
      const { data, error: err } = await supabase.from('accounts')
        .insert(toMake.map((w) => ({ name: w.name, kind: w.kind, opening_balance: 0 })))
        .select('id, name')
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
    const real = (id) => idMap.get(id) || id
    const destReal = real(destId)
    const payload = chosen.map((r) => {
      const transfer = r.pair
      return {
        id: crypto.randomUUID(),
        kind: transfer ? 'transfer' : (r.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'),
        account_id: real(transfer ? transfer.fromAccountId : r.account_id),
        to_account_id: transfer ? real(transfer.toAccountId) : null,
        category_id: transfer ? null : (r.category_id || null),
        amount: Math.round(Number(r.amount)),
        note: (r.note || '').trim() || null,
        occurred_on: r.date,
      }
    })
    /* Transaksi lama yang jadi pasangan diubah MENJADI transfer. Baris pasangan
       berstatus `include:false` (tidak ikut disimpan), jadi yang dipindai adalah
       seluruh `rows`, bukan `chosen`. */
    const pairs = rows
      .filter((r) => r.pair?.source === 'existing' && r.pair.txId)
      .map((r) => ({ id: r.pair.txId, account_id: real(r.pair.fromAccountId), to_account_id: real(r.pair.toAccountId) }))
    const setOpening = saldoMode !== 'tetap' && !planNow?.failed && Number.isFinite(planNow?.opening)
    const opening = setOpening ? Math.round(Number(planNow.opening)) : null

    const finish = (count, updated) => {
      setResult({ count, updated, total, after, wallet: wallet?.name || 'wallet', mode: saldoMode, created: idMap.size })
      setStage('done')
      onDone?.()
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
       lama, dan saldo awal masuk bersamaan atau tidak sama sekali, dan pemeriksa
       "saldo tidak boleh minus" tidak berlaku untuk impor (riwayat bank memang
       bisa dimulai dari wallet bersaldo 0). */
    setProgress(`Menyimpan ${payload.length} transaksi…`)
    const { error: rpcErr } = await supabase.rpc('impor_transaksi', {
      p_rows: payload,
      p_pairs: pairs,
      p_account: setOpening ? destReal : null,
      p_opening: opening,
    })
    if (!rpcErr) return finish(payload.length, pairs.length)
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
    setRows([]); setMeta(null); setWarnings([]); setFileName(''); setDetected(null); setAiInfo(null); setNewFor(null)
    setSaldoMode('samakan'); setEdit(-1); setResult(null); setShowAll(false); setShowWarn(false)
    setStage('pick')
  }

  if (stage === 'done') {
    return (
      <div data-import-stage="done">
        <h3 className="text-lg font-extrabold">Impor selesai</h3>
        <div className="mt-4 rounded-2xl border border-line bg-white p-4 text-center">
          <IconTile icon="check" tint="green" size={52} className="mx-auto" />
          <p className="mb-0 mt-3 text-sm">
            <b>{result?.count ?? 0} transaksi</b> berhasil ditambahkan ke catatanmu.
          </p>
          <p className="mb-0 mt-1 text-xs text-muted">Total nominal {rupiah(result?.total ?? 0)}.</p>
          {result?.created > 0 && (
            <p className="mb-0 mt-1 text-xs text-muted" data-wallet-created>
              {result.created === 1 ? 'Wallet baru' : `${result.created} wallet baru`} dibuat otomatis dari berkas.
            </p>
          )}
          {result?.updated > 0 && (
            <p className="mb-0 mt-1 text-xs text-muted">
              {result.updated} transfer digabung dengan catatan yang sudah ada, tidak dihitung dua kali.
            </p>
          )}
          <p className="mb-0 mt-2 rounded-xl bg-[#F7F9FC] px-3 py-2 text-[12.5px]">
            Saldo {result?.wallet} setelah impor: <b data-saldo-after>{rupiah(result?.after ?? 0)}</b>
            {result?.mode === 'tetap' ? ' (saldo awal tidak diubah)' : ''}
          </p>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className={btn2} onClick={reset}>Impor lagi</button>
          <button className={btn} onClick={onClose}>Tutup</button>
        </div>
      </div>
    )
  }

  if (stage === 'saving') {
    return (
      <div data-import-stage="saving">
        <h3 className="text-lg font-extrabold">Menyimpan transaksi</h3>
        <p className="mt-3 flex items-center gap-2 text-sm text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
          {progress || 'Menyimpan...'}
        </p>
        <p className="mb-0 mt-2 text-xs text-muted">Jangan tutup panel ini sampai selesai.</p>
      </div>
    )
  }

  if (stage === 'busy') {
    const step = reading?.step ?? 0
    const details = [
      reading?.rows != null ? `${reading.rows} baris transaksi ditemukan` : 'Mengambil tanggal, nominal, dan keterangan',
      step < 2 ? 'Dicocokkan dengan wallet yang sudah ada' : (reading?.bank ? reading.bank : 'Tidak dikenali, pakai wallet tujuan'),
      step < 3 ? 'Supaya tidak ada transaksi yang tercatat dua kali'
        : [reading?.dup ? `${reading.dup} duplikat` : 'Tanpa duplikat', reading?.pair ? `${reading.pair} baris transfer` : null].filter(Boolean).join(' · '),
    ]
    const aiNote = aiOn() && online && typeof askAi === 'function'
    return (
      <div data-import-stage="busy">
        <h3 className="m-0 text-lg font-extrabold">Membaca berkas</h3>
        <p className="mb-0 mt-0.5 text-xs text-muted">Sebentar, barisnya disiapkan untuk kamu periksa.</p>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-3">
          <IconTile icon="file" tint="accent" size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{reading?.name || 'berkas'}</div>
            <div className="mt-0.5 text-xs text-muted">
              {fileType(reading?.name)}{reading?.size ? ` · ${fileSize(reading.size)}` : ''}
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-white px-4 pb-1 pt-3.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-bold text-muted">Langkah {Math.min(step + 1, READ_STEPS.length)} dari {READ_STEPS.length}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Kemajuan membaca berkas"
               aria-valuemin={0} aria-valuemax={READ_STEPS.length} aria-valuenow={step}>
            <div className="h-full rounded-full bg-brand-500 transition-[width] duration-500 motion-reduce:transition-none"
                 style={{ width: `${Math.max(8, (step / READ_STEPS.length) * 100)}%` }} />
          </div>
          <ol className="m-0 mt-2 list-none p-0">
            {READ_STEPS.map((t, i) => {
              const done = i < step
              const now = i === step
              return (
                <li key={t} className="flex gap-3 border-t border-line py-3" aria-current={now ? 'step' : undefined}>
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
        </div>

        <p className="mb-0 mt-3 flex gap-2 rounded-2xl bg-brand-100 px-3 py-2.5 text-[11.5px]">
          <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
          <span>
            {aiNote
              ? 'Berkas dibaca di perangkatmu. Hanya kepala dokumen dan teks keterangan yang dikirim ke Avara AI.'
              : 'Berkas dibaca di perangkatmu dan tidak diunggah.'}
          </span>
        </p>

        <div className="mt-4 flex justify-end">
          <button className={btn2} onClick={() => { parseId.current++; setReading(null); setStage('pick') }}>Batal</button>
        </div>
      </div>
    )
  }

  if (stage === 'pick') {
    const steps = [
      ['Pilih berkas', 'Dibaca di perangkatmu; wallet baru dibuat otomatis'],
      ['Periksa baris', 'Tidak ada data masuk tanpa persetujuan'],
      ['Atur saldo', 'Cocokkan dengan saldo statement'],
      ['Simpan', 'Semua baris masuk sekaligus, atau tidak sama sekali'],
    ]
    return (
      <div data-import-stage="pick" className="mx-auto w-full max-w-md">
        <KelolaHead title="Impor transaksi" onBack={onClose} />

        <div className="mt-4 rounded-card border-2 border-dashed border-[#B9C6E8] bg-white p-5 text-center">
          <IconTile icon="upload" tint="accent" size={56} className="mx-auto" />
          <p className="mb-0 mt-3 text-[18px] font-extrabold">Pilih berkas e-statement</p>
          <p className="mb-0 mt-1 text-[14px] text-muted">Dari rekening atau e-wallet kamu</p>
          <div className="mt-3 flex justify-center gap-2">
            {['CSV', 'XLSX', 'PDF'].map((t) => (
              <span key={t} className="rounded-full bg-brand-100 px-3 py-1 text-[12px] font-bold text-brand-600">{t}</span>
            ))}
          </div>
          <button className={btn + ' mt-4 w-full !rounded-full'} onClick={() => fileRef.current?.click()} disabled={!online}>
            Pilih berkas
          </button>
          <input ref={fileRef} type="file"
                 accept=".csv,.pdf,.xlsx,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                 className="hidden" onChange={pickFile} />
          {!online && <p className="mb-0 mt-2 text-xs text-neg">Impor butuh internet.</p>}
          <p className="mb-0 mt-3 text-[12px] leading-snug text-muted" data-ai-note>
            {aiOn()
              ? 'Avara AI aktif: mengenali bank atau e-wallet, merapikan keterangan, dan mengisi kategori. Yang dikirim hanya teks keterangan, bukan berkasnya.'
              : 'Avara AI sedang mati di Pengaturan, jadi berkas dibaca tanpa AI.'}
          </p>
        </div>

        <h2 className={KLABEL}>Langkahnya</h2>
        <div className={KCARD}>
          {steps.map(([t, d], i) => (
            <div key={t} className={'flex items-center gap-3 px-4 py-3 ' + (i ? 'border-t border-line' : '')}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500 text-[14px] font-extrabold text-[var(--on-accent)]">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold">{t}</span>
                <span className="block text-[13px] text-muted">{d}</span>
              </span>
            </div>
          ))}
        </div>
        <button className="mx-auto mt-2 block cursor-pointer text-xs font-bold text-brand-600 underline" onClick={template}>
          Unduh contoh CSV
        </button>
      </div>
    )
  }

  if (stage === 'saldo') {
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
    const tone = delta > 0 ? 'text-pos' : delta < 0 ? 'text-neg' : 'text-muted'
    return (
      <div data-import-stage="saldo">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="m-0 text-lg font-extrabold">Cocokkan saldo</h3>
            <p className="mb-0 mt-0.5 truncate text-xs text-muted">
              {fileName} · {picked.length} transaksi baru{mergedOld ? ` · ${mergedOld} transfer digabung` : ''}
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-line bg-white p-4"
             data-saldo={destId} data-before={before} data-after={after} data-delta={delta}
             data-opening={plan?.opening ?? openingNow}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Wallet</div>
              <div className="truncate text-sm font-bold">
                {wallet?.name || 'Wallet tidak dikenal'}{wallet?.pending ? ' · baru' : ''}
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-[10.5px] font-bold text-brand-600">
              {saldoMeta?.akhir != null ? 'ada saldo akhir' : 'tanpa saldo akhir'}
            </span>
          </div>

          <div className="mt-3 divide-y divide-line rounded-2xl bg-[#F7F9FC] px-3">
            {[
              ['Saldo awal statement', saldoMeta?.awal, null],
              ['Total masuk', saldoTotals.masuk, 'pos'],
              ['Total keluar', saldoTotals.keluar, 'neg'],
              ['Saldo akhir statement', saldoMeta?.akhir, null],
            ].map(([text, value, tone]) => (
              <div key={text} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-[12px] text-muted">{text}</span>
                <b className={'shrink-0 text-[12.5px] tabular-nums ' + (tone === 'pos' ? 'text-pos' : tone === 'neg' ? 'text-neg' : '')}>
                  {value == null ? '—' : rupiah(value)}
                </b>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-3">
            <span className="text-[12.5px] font-semibold">Saldo app sekarang</span>
            <b className="shrink-0 text-sm tabular-nums">{rupiah(before)}</b>
          </div>
          <div className="text-[11px] text-muted">
            Saldo awal tercatat {rupiah(openingNow)}
            {plan?.opening != null && Math.round(Number(plan.opening)) !== openingNow && (
              <> → <b className="text-ink" data-saldo-opening>{rupiah(plan.opening)}</b> setelah disimpan</>
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-line pt-2">
            <span className="text-[12.5px] font-semibold">Setelah impor</span>
            <b className="shrink-0 text-sm tabular-nums" data-saldo-predicted>{rupiah(after)}</b>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-3">
            <span className="text-[12px] text-muted">Selisih</span>
            <b className={'shrink-0 text-[12.5px] tabular-nums ' + tone} data-saldo-delta>
              {sign}{rupiah(Math.abs(delta))}
            </b>
          </div>
        </div>

        <div className="mt-3" role="radiogroup" aria-label="Cara mencocokkan saldo">
          {MODES.map(([key, title, desc]) => {
            const on = saldoMode === key
            return (
              <button key={key} type="button" role="radio" aria-checked={on} data-mode={key}
                      onClick={() => setSaldoMode(key)}
                      className={'mt-2 flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3 text-left first:mt-0 '
                        + (on ? 'border-brand-500 bg-brand-100' : 'border-line bg-white')}>
                <span aria-hidden="true"
                      className={'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 '
                        + (on ? 'border-brand-500' : 'border-line')}>
                  {on && <span className="h-2 w-2 rounded-full bg-brand-500" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold">{title}</span>
                  <span className="block text-[11px] leading-snug text-muted">{desc}</span>
                </span>
              </button>
            )
          })}
        </div>

        {saldoWarnings.length > 0 && (
          <ul className="mb-0 mt-3 list-disc rounded-2xl bg-[var(--warn-bg)] py-2 pl-7 pr-3 text-[11px] text-[var(--amber)]">
            {saldoWarnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="min-w-0 text-xs text-muted">
            <div className="truncate">{SIGNS[saldoMode]}</div>
            <div className="truncate">{picked.length} transaksi baru · {rupiah(total)}</div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button className={btn2} onClick={() => setStage('review')}>Kembali</button>
            <button className={btn} onClick={doImport} disabled={!online || !picked.length}>
              <Icon name="save" size={16} />Simpan
            </button>
          </div>
        </div>
      </div>
    )
  }

  const visible = showAll ? rows : rows.slice(0, PAGE)

  /* Satu formulir kecil untuk membuat wallet dari pilihan "+ Buat wallet baru…" di mana pun (wallet tujuan atau
     wallet satu baris). Jenis ditebak dari nama (katalog logo), bisa diubah. */
  function newWalletForm() {
    const kind = newKind || walletKind(newName)
    return (
      <div className="mt-2 rounded-2xl border-2 border-brand-500 bg-white p-3" data-new-wallet>
        <label className={label + ' !mt-0'}>Nama wallet baru</label>
        <div className="flex items-center gap-2">
          {newName.trim() && <WalletMark name={newName.trim()} kind={kind} size={32} />}
          <input className={input} value={newName} maxLength={30} autoFocus placeholder="mis. SeaBank, GoPay, BCA"
                 onChange={(e) => setNewName(e.target.value)}
                 onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addNew() } }} />
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          {Object.entries(KIND_TEXT).map(([k, text]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setNewKind(k)}
                    className={chipCls + ' ' + (kind === k ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
              {text}
            </button>
          ))}
        </div>
        <p className="mb-0 mt-2 text-[11px] text-muted">
          Wallet baru dibuat saat kamu menyimpan impor. Saldo 0 tidak masalah; saldo awal dihitung di langkah saldo.
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className={btn2 + ' !min-h-9 !px-3 !py-1.5 !text-xs'} onClick={closeNew}>Batal</button>
          <button type="button" className={btn + ' !min-h-9 !px-3 !py-1.5 !text-xs'} onClick={addNew} disabled={!newName.trim()}>
            Tambah
          </button>
        </div>
      </div>
    )
  }

  return (
    <div data-import-stage="review">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 text-lg font-extrabold">Periksa sebelum menyimpan</h3>
          <p className="mb-0 mt-0.5 truncate text-xs text-muted">{fileName} · {rows.length} baris terbaca</p>
        </div>
        <button className={btn2 + ' !min-h-9 !px-3 !py-1.5 !text-xs'} onClick={() => { stopAi(); setStage('pick') }}>Ganti</button>
      </div>

      {warnings.length > 0 && (
        <div className="mt-3 rounded-2xl border border-[#E0A526] bg-[#FFFBEF] p-3 text-xs">
          <button className="flex w-full cursor-pointer items-center justify-between gap-2 text-left font-bold"
                  onClick={() => setShowWarn((v) => !v)} aria-expanded={showWarn}>
            <span>{warnings.length} catatan berkas</span>
            <Icon name="chevron-down" size={16} />
          </button>
          {showWarn && (
            <ul className="mb-0 mt-2 max-h-32 list-disc overflow-y-auto pl-4 text-[11px]">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}
        </div>
      )}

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
        <div className="mt-3 rounded-2xl bg-brand-100 p-3 text-xs" data-ai-info>
          {(aiCount.noted > 0 || aiCount.categorized > 0) && (
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <b>Avara AI</b> merapikan {aiCount.noted} keterangan
                {aiCount.categorized > 0 ? ` dan mengisi ${aiCount.categorized} kategori` : ''}. Periksa sebelum menyimpan.
              </span>
              <button className="shrink-0 cursor-pointer font-bold text-brand-600 underline"
                      onClick={() => { setRows((rs) => revertAi(rs)); setAiInfo(null) }}>
                Kembalikan
              </button>
            </div>
          )}
          {aiInfo?.failed && (
            <p className={'mb-0 text-[11.5px] text-[var(--amber)] ' + (aiCount.noted > 0 || aiCount.categorized > 0 ? 'mt-1.5' : '')}>
              Sebagian baris tidak sempat dirapikan Avara AI dan dipakai apa adanya.
            </p>
          )}
          {aiInfo?.skipped > 0 && (
            <p className="mb-0 mt-1.5 text-[11.5px] text-muted">
              {aiInfo.skipped} baris melewati batas rapikan otomatis dan dipakai apa adanya.
            </p>
          )}
        </div>
      )}

      {saldoMeta && (saldoMeta.valid === false || saldoMeta.akhir != null) && (
        <div className="mt-3 rounded-2xl border border-line bg-white p-3 text-xs" data-saldo-meta>
          {saldoMeta.valid === false && (
            <p className="mb-0 rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-[11.5px] text-[var(--amber)]" data-saldo-warning>
              {saldoMeta.sumber === 'ringkasan'
                ? 'Total di ringkasan bank tidak cocok dengan jumlah baris yang terbaca — periksa apakah semua transaksi ikut terbaca.'
                : `Saldo di berkas tidak nyambung di ${saldoMeta.tidakCocok ?? 0} baris — periksa kolom/urutan tanggal sebelum menyimpan.`}
            </p>
          )}
          {saldoMeta.akhir != null && (
            <p className={'mb-0 text-[12px] ' + (saldoMeta.valid === false ? 'mt-2' : '')}>
              Saldo akhir menurut berkas: <b data-saldo-file>{rupiah(saldoMeta.akhir)}</b>
            </p>
          )}
        </div>
      )}

      {detected && account === detected.id && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-white p-3 text-xs" data-detected={detected.existing ? 'ada' : 'baru'}>
          <WalletMark name={detected.name} kind={wallet?.kind || detected.kind} size={36} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold">
              {detected.existing ? 'Wallet dikenali dari berkas' : 'Wallet baru dari berkas'}: {detected.name}
            </div>
            <div className="text-muted">
              {detected.existing
                ? 'Baris tanpa wallet masuk ke wallet ini.'
                : 'Belum ada di daftarmu. Dibuat otomatis saat menyimpan, saldo awalnya dihitung di langkah berikutnya.'}
            </div>
            {!detected.existing && wallet?.pending && (
              <div className="mt-1.5 flex gap-1.5">
                {Object.entries(KIND_TEXT).map(([k, text]) => (
                  <button key={k} type="button" aria-pressed={wallet.kind === k} onClick={() => flipKind(wallet.id, k)}
                          className={chipCls + ' !px-2.5 !py-1 ' + (wallet.kind === k ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
                    {text}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <label className={label + ' !mt-0'}>Wallet tujuan</label>
          <select className={input} value={account} onChange={(e) => changeDefaultAccount(e.target.value)}>
            {walletList.map((a) => <option key={a.id} value={a.id}>{a.name}{a.pending ? ' (baru)' : ''}</option>)}
            <option value={NEW}>+ Buat wallet baru…</option>
          </select>
        </div>
        <div>
          <label className={label + ' !mt-0'}>Urutan tanggal</label>
          <div className="flex gap-2">
            {[[true, 'Hari/bulan'], [false, 'Bulan/hari']].map(([v, text]) => (
              <button key={text} type="button" onClick={() => changeDayOrder(v)} aria-pressed={dayFirst === v}
                      className={chipCls + ' ' + (dayFirst === v ? 'bg-brand-500 text-white' : 'bg-brand-100 text-brand-600')}>
                {text}
              </button>
            ))}
          </div>
        </div>
      </div>

      {newFor === 'default' && newWalletForm()}

      {guessed && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-100 p-3 text-xs">
          <span className="font-bold">Nominal tanpa tanda dianggap:</span>
          {[['pengeluaran', 'Pengeluaran'], ['pemasukan', 'Pemasukan']].map(([v, text]) => (
            <button key={v} type="button" onClick={() => changeUnsigned(v)} aria-pressed={unsigned === v}
                    className={chipCls + ' ' + (unsigned === v ? 'bg-brand-500 text-white' : 'bg-white text-brand-600')}>
              {text}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-xs">
        <button className="-my-1 cursor-pointer py-1 font-bold text-brand-600" onClick={toggleAll}>
          {allSelected ? 'Kosongkan pilihan' : 'Pilih semua'}
        </button>
        <span className="text-muted">
          {picked.length} dipilih{dupCount ? ` · ${dupCount} duplikat` : ''}{pairCount ? ` · ${pairCount} transfer` : ''}
        </span>
      </div>

      <div className="mt-2 max-h-[46vh] overflow-y-auto rounded-2xl border border-line bg-white">
        {visible.map((r, i) => {
          const idx = i
          const merged = r.pairedInto != null
          const off = !r.include
          const otherName = r.pair
            ? (r.pairedWith || walletList.find((a) => a.id === pairOtherId(r))?.name || 'wallet lain')
            : ''
          const plus = r.pair ? r.pair.fromAccountId !== r.account_id : r.kind === 'pemasukan'
          return (
            <div key={`${r.date}-${r.amount}-${i}`} data-row-kind={r.pair ? 'transfer' : r.kind}
                 className={'border-line ' + (i ? 'border-t' : '') + (off ? ' opacity-55' : '')}>
              <div className="flex items-start gap-3 px-3 py-2.5">
                {merged ? (
                  <span aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
                ) : r.pair?.source === 'existing' ? (
                  <span aria-hidden="true"
                        className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center text-brand-600">
                    <Icon name="swap" size={13} />
                  </span>
                ) : (
                  <input type="checkbox" checked={r.include} onChange={(e) => patch(idx, { include: e.target.checked })}
                         className="mt-1 h-4 w-4 shrink-0 accent-brand-500" aria-label={`Sertakan ${r.note || 'baris ini'}`} />
                )}
                <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => !merged && setEdit(edit === idx ? -1 : idx)}
                        aria-expanded={edit === idx} disabled={merged}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold">{r.note || '(tanpa keterangan)'}</span>
                    <b className={'shrink-0 text-[13px] tabular-nums ' + (plus ? 'text-pos' : 'text-ink')}>
                      {plus ? '+' : '−'} {rupiah(r.amount)}
                    </b>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    <span>{fmtDate(r.date)}</span>
                    <span>·</span>
                    <span>{walletList.find((w) => w.id === r.account_id)?.name || 'wallet?'}</span>
                    {r.category_id && <><span>·</span><span>{categories.find((c) => c.id === r.category_id)?.name}</span></>}
                    {r.categoryGuessed && (
                      <span className="rounded-full bg-brand-100 px-1.5 py-0.5 font-bold text-brand-600">ditebak</span>
                    )}
                    {r.pair && !merged && (
                      <button type="button" data-pair={otherName}
                              aria-label={`Lepas pasangan transfer ${otherName}`}
                              title={`Lepas pasangan transfer ${otherName}`}
                              onClick={(e) => { e.stopPropagation(); setRows((rs) => releasePair(rs, idx)) }}
                              className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-1.5 text-[11.5px] font-bold leading-none text-brand-600">
                        Transfer ↔ {otherName}<Icon name="x" size={10} />
                      </button>
                    )}
                    {merged && (
                      <span className="rounded-full bg-brand-100 px-1.5 py-0.5 font-bold text-brand-600">
                        digabung ke baris #{r.pairedInto + 1}
                      </span>
                    )}
                    {r.pair?.source === 'existing' && (
                      <span className="rounded-full bg-[var(--warn-bg)] px-1.5 py-0.5 font-bold text-[var(--amber)]">
                        digabung ke catatan lama
                      </span>
                    )}
                    {r.duplicate && <span className="rounded-full bg-[#FFF4D6] px-1.5 py-0.5 font-bold text-[#6B4A00]">sudah ada</span>}
                    {r.wasTransfer && <span className="rounded-full bg-brand-100 px-1.5 py-0.5 font-bold text-brand-600">transfer? periksa</span>}
                    {r.kindGuessed && <span className="rounded-full bg-brand-100 px-1.5 py-0.5 font-bold text-brand-600">jenis ditebak</span>}
                    {r.noteAi && <span className="rounded-full bg-brand-100 px-1.5 py-0.5 font-bold text-brand-600">dirapikan AI</span>}
                    {r.imported && <span className="rounded-full bg-[#E3F4EC] px-1.5 py-0.5 font-bold text-pos">tersimpan</span>}
                  </div>
                </button>
              </div>

              {edit === idx && !merged && (
                <div className="anim-drop border-t border-line bg-[#F7F9FC] px-3 py-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className={label + ' !mt-0'}>Tanggal</label>
                      <DateField value={r.date} onChange={(d) => patch(idx, { date: d })} />
                    </div>
                    <div>
                      <label className={label}>Nominal</label>
                      <MoneyInput value={String(r.amount)} onChange={(v) => patch(idx, { amount: Number(v) || 0 })} />
                    </div>
                    <div>
                      <label className={label}>Jenis</label>
                      <select className={input} value={r.pair ? 'transfer' : r.kind}
                              onChange={(e) => changeKind(idx, e.target.value)}>
                        <option value="pengeluaran">Pengeluaran</option>
                        <option value="pemasukan">Pemasukan</option>
                        {r.pair && <option value="transfer">Transfer</option>}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className={label}>Keterangan</label>
                      <textarea className={input + ' min-h-[76px] resize-none'} rows={2} value={r.note || ''}
                                onChange={(e) => patch(idx, { note: e.target.value, categoryGuessed: false, categoryAi: false })} />
                      {r.noteAi && r.rawNote && (
                        <p className="mb-0 mt-1 text-[11px] text-muted">
                          Asli dari bank: {r.rawNote}{' '}
                          <button type="button" className="cursor-pointer font-bold text-brand-600 underline"
                                  onClick={() => patch(idx, { note: r.rawNote, noteAi: false })}>
                            Pakai yang asli
                          </button>
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={label}>Wallet</label>
                      <select className={input} value={r.account_id}
                              onChange={(e) => (e.target.value === NEW
                                ? openNew(idx)
                                : patch(idx, { account_id: e.target.value, accountMatched: true }))}>
                        {walletList.map((a) => <option key={a.id} value={a.id}>{a.name}{a.pending ? ' (baru)' : ''}</option>)}
                        <option value={NEW}>+ Buat wallet baru…</option>
                      </select>
                    </div>
                    <div>
                      <label className={label}>Kategori</label>
                      <select className={input} value={r.category_id || ''}
                              onChange={(e) => patch(idx, { category_id: e.target.value, categoryGuessed: false })}
                              disabled={!!r.pair}>
                        <option value="">Tanpa kategori</option>
                        {categories.filter((c) => c.kind === r.kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                  {newFor === idx && newWalletForm()}
                  {r.pair && (
                    <p className="mb-0 mt-2 text-[11px] text-muted">
                      Baris ini menjadi satu transaksi transfer ke {otherName}. Lepas chip transfer kalau
                      maksudnya transaksi biasa.
                    </p>
                  )}
                  <div className="mt-2 flex justify-end">
                    <button className={btn2 + ' !min-h-9 !px-3 !py-1.5 !text-xs'} onClick={() => setEdit(-1)}>Selesai</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {!showAll && rows.length > PAGE && (
          <button className="w-full cursor-pointer border-t border-line py-3 text-xs font-bold text-brand-600"
                  onClick={() => setShowAll(true)}>
            Tampilkan {rows.length - PAGE} baris lainnya
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="min-w-0 text-xs text-muted">
          <div className="truncate">{picked.length} transaksi baru · {rupiah(total)}</div>
          <div className="truncate">{pairCount ? `${pairCount} transfer dikenali` : 'Belum ada pasangan transfer'}</div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button className={btn2} onClick={onClose}>Batal</button>
          <button className={btn} disabled={!picked.length || !online || !!aiRun} onClick={openSaldo}>
            {aiRun ? 'Menunggu Avara AI…' : 'Lanjut ke saldo'}
          </button>
        </div>
      </div>
    </div>
  )
}
