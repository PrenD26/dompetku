import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SLIDE } from '../../lib/view/motion'
import { useBeku } from '../../lib/view/lembarKeyboard'
import { gerakMs } from '../../lib/view/gerak'
import { initialsOf, rupiah } from '../../lib/util/format'
import { toast, useToastFrom, done } from '../../lib/view/toast'
import AddWallet from '../wallet/AddWallet'
import AddCategory from '../category/AddCategory'
import AmountPad from '../ui/AmountPad'
import WhenSheet from '../ui/WhenSheet'
import Icon, { hasIcon } from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import CatArt from '../ui/CatArt'
import { hasSeni } from '../../lib/finance/kategoriSeni'
import { Monogram, Sheet } from '../ui/PanelParts'
import WalletMark from '../wallet/WalletMark'
import SegTabs from '../ui/SegTabs'
import MoneyInput from '../ui/MoneyInput'
import { editTransaction, saveTransaction, saveTransfer } from '../../lib/data/offline'
import { cariGanda } from '../../lib/finance/ganda'
import { jumlahBarang, jumlahPcs, rapikanIsi, totalIsi } from '../../lib/scan/isiStruk'
import { ask } from '../../lib/view/confirm'
import { useViewLayer } from '../../lib/view/history'
import RincianBarang from '../harga/RincianBarang'
import PatunganSheet from './PatunganSheet'
import { daftarBarang, kunciNama } from '../../lib/finance/hargaBarang'
import { useAliasBarang } from '../../lib/data/useAliasBarang'
import { pickerRows, walletLabel } from '../../lib/finance/walletInduk'
import { amountLabel, isBayarTagihan, isPaylater, shownAmount } from '../../lib/finance/paylater'
import { EMPTY, press, valueOf } from '../../lib/util/kalkulator'
import { clock, timeLabel } from '../../lib/util/dates'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'
import { rulesFromTransactions, suggestCategory } from '../../lib/finance/rules'
import { aturanSendiri } from '../../lib/finance/kategoriAturan'
import { labelDariCatatan, lepasLabel, pasangLabel, saranLabel } from '../../lib/finance/labelAcara'

const today = () => new Date().toLocaleDateString('en-CA')
/* Label chip tanggal di bawah nominal: "Hari ini" atau "12 Nov". */
const dateChip = (v) => {
  if (!v || v === today()) return 'Hari ini'
  return new Date(v + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}
/* Chip tanggal: tambahkan jam hanya bila pengguna sudah memilihnya. Saat masih
   otomatis, chip tetap ringkas — keterangan "otomatis" ada di lembarnya. */
const dateTimeChip = (d, t) => dateChip(d) + (t ? ` · ${t}` : '')
/* Sub-judul kecil di dalam kartu (Jumlah, Kategori, Dari, Ke). */
const LABEL = 'text-[13px] font-medium text-muted'
const KINDS = [
  { key: 'pengeluaran', label: 'Keluar' },
  { key: 'pemasukan', label: 'Masuk' },
  { key: 'transfer', label: 'Transfer' },
]

const readPadBottom = (el) => getComputedStyle(el).paddingBottom

export default function AddTransaction({ userId, accounts, categories, txs = [], debts = [], rules = null, prefill = null, tx = null, reload, onSaved, onClose, onDelete, onLearn }) {
  const edit = Boolean(tx)
  const [view, setView] = useState('form')
  /* Arah masuk panel yang baru dipasang: 1 = dari kanan (buka kategori / jenis
     berikutnya), -1 = dari kiri (kembali ke form). 0 = paint pertama, tanpa animasi. */
  const [kindDir, setKindDir] = useState(0)
  /* Ubin kategori yang baru diketuk (umpan balik singkat sebelum kembali ke form). */
  const [picked, setPicked] = useState(null)
  const [q, setQ] = useState('')
  const [target, setTarget] = useState('from')
  const [kind, setKind] = useState(tx?.kind ?? prefill?.kind ?? 'pengeluaran')
  const [accountId, setAccountId] = useState(tx?.account_id ?? prefill?.accountId ?? (accounts.find((a) => a.kind === 'tunai') ?? accounts[0])?.id ?? '')
  const [toId, setToId] = useState(tx?.to_account_id ?? prefill?.toId ?? '')
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? prefill?.categoryId ?? '')
  /* Nominal hidup di kalkulator: `pad.entry` yang diketik, `pad.pending` operasi
     yang menunggu angka. Menyimpan memakai hasil hitung (`valueOf`), jadi
     ekspresi yang menggantung ("5000 +") tercatat sebagai 5000. */
  const [pad, setPad] = useState(() => {
    const amount = tx ? tx.amount : prefill?.amount
    return amount ? { entry: String(amount), pending: null, fresh: true } : EMPTY
  })
  const [note, setNote] = useState(tx?.note ?? prefill?.note ?? '')
  /* Isi struk (hasil Pindai Struk): daftar barang, satu transaksi tetap satu kategori. */
  const [isi, setIsi] = useState(() => tx?.isi_struk ?? prefill?.isiStruk ?? null)
  const aliasBarang = useAliasBarang()
  /* Nama struk yang riwayat harganya sedang dibuka dari lembar Isi struk. */
  const [hargaNama, setHargaNama] = useState('')
  /* Biaya admin transfer (opsional, hanya transfer baru): dicatat sebagai pengeluaran "Biaya admin" dari wallet asal. */
  const [fee, setFee] = useState('')
  /* Kurs asing (fase 7): nominal asli + kurs dicatat bersama transaksi; `amount` tetap rupiah. */
  const [fx, setFx] = useState({
    cur: tx?.fx_currency ?? '', amt: tx?.fx_amount ? String(Number(tx.fx_amount)) : '', rate: tx?.fx_rate ? String(Number(tx.fx_rate)) : '',
  })
  const fxNum = (s) => Number(String(s).trim().replace(',', '.')) || 0
  const fxOn = fx.cur.trim() && fxNum(fx.amt) > 0 && fxNum(fx.rate) > 0
  const [date, setDate] = useState(tx?.occurred_on || prefill?.date || today())
  /* Jam "HH:MM"; kosong = otomatis. Transaksi baru tanpa pilihan jam memakai
     jam perangkat saat disimpan; transaksi lama tanpa jam tetap kosong. */
  const [time, setTime] = useState(timeLabel(tx?.occurred_time) || (tx ? '' : prefill?.time || ''))
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  /* Tombol simpan yang sedang bekerja + centang singkat setelah sukses. */
  const [busyKind, setBusyKind] = useState(null)
  const [ok, setOk] = useState(false)
  const okTimer = useRef(0)
  const pendingFinish = useRef(null)
  /* Isian dari ucapan: pesan singkat lewat toast (satu baris); kutipan ucapan dan penandanya ada di
     kartu nominal, supaya form tidak bergeser dan teks panjang tidak perlu dipaksa masuk toast. */
  const fromVoice = !edit && Boolean(prefill?.heard)
  const [walletSeen, setWalletSeen] = useState(false)
  useEffect(() => {
    if (edit || !prefill || prefill.quiet) return
    toast.info(prefill.toast || 'Diisi otomatis. Cek dulu sebelum simpan.', { id: 'prefill-note', duration: 4000 })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  /* Baris operator kalkulator: dibuka lewat tombol di samping nominal; terbuka
     sendiri selama ada operasi yang menunggu angka (lihat `showOps`). */
  const [ops, setOps] = useState(false)
  /* Menu ⋯ di header: pilihan jarang pakai (kurs asing, biaya admin transfer). */
  const [menu, setMenu] = useState(false)
  /* Tombol hapus di samping nominal: ketuk = hapus satu angka, TAHAN 0,5 detik =
     hapus semua (menggantikan tombol AC di papan angka). `holdFired` mencegah
     ketukan lanjutan setelah tahan ikut menghapus satu angka lagi. */
  const holdTimer = useRef(null)
  const holdFired = useRef(false)
  const startHold = () => {
    holdFired.current = false
    clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => { holdFired.current = true; setPad(EMPTY); setError('') }, 500)
  }
  const endHold = () => clearTimeout(holdTimer.current)
  const backspace = () => {
    if (holdFired.current) { holdFired.current = false; return }
    setPad((p) => press(p, 'back'))
    setError('')
  }

  /* Sub-layar punya entri riwayat sendiri: back kembali ke form, bukan menutup
     panel transaksi. Nilai `view` sekaligus menjadi kunci lapisan. */
  const sheetExit = useRef(null)
  const body = useRef(null)
  const bottomPad = useBeku(body, readPadBottom)
  const backToForm = () => {
    setPicked(null)
    setView('form')
  }
  /* Back pada lembar bersarang memakai animasi tutup lembarnya (`exitRef`),
     bukan melepas `view` seketika; layar daftar kategori tetap lewat `backToForm`.
     Tambah wallet/kategori adalah lapisan KEDUA di atas pemilih wallet/daftar
     kategori, jadi punya entri riwayat sendiri (`sheet`): setelah back menutupnya,
     back berikutnya masih menutup pemilih di bawahnya. */
  const nestedSheet = view === 'walletNew' || view === 'category' || view === 'harga'
  useViewLayer(view !== 'form', () => (sheetExit.current ? sheetExit.current() : backToForm()))
  useViewLayer(nestedSheet, () => {
    if (view === 'category') setView('categories')
    else if (sheetExit.current) sheetExit.current()
    else setView('wallet')
  }, 'sheet')

  useEffect(() => () => {
    clearTimeout(okTimer.current)
    /* Panel ditutup (mis. back) tepat saat centang masih tampil: selesaikan
       efek simpan supaya data & toast tidak hilang. */
    pendingFinish.current?.()
  }, [])

  /* Kategori menyala dulu, lalu kembali ke form setelah animasi pilihan singkat.
     Cleanup efek membatalkan timer saat unmount atau pilihan berubah. */
  useEffect(() => {
    if (picked === null) return undefined
    const t = setTimeout(() => sheetExit.current?.(), gerakMs(150))
    return () => clearTimeout(t)
  }, [picked])

  const nominal = valueOf(pad)
  /* Patungan hanya untuk pengeluaran rupiah yang sudah tersimpan di server. Setelah piutang dibuat, nominal
     di form sudah basi, jadi menutup lembar harus menutup panel supaya tidak tertimpa saat Simpan. */
  const patungan = tx?.patungan ?? null
  const bisaPatungan = edit && tx.kind === 'pengeluaran' && !tx.pending && !tx.group_id && !tx.fee_of && !tx.fx_currency
  const patunganJadi = useRef(false)
  const bukaPatungan = () => {
    const berubah = nominal !== Number(tx.amount) || accountId !== tx.account_id || date !== tx.occurred_on
      || note.trim() !== (tx.note ?? '') || JSON.stringify(isi ?? null) !== JSON.stringify(tx.isi_struk ?? null)
    if (berubah && !patungan) return setError('Simpan perubahan dulu, lalu buka lagi')
    setView('patungan')
  }
  const showOps = ops || Boolean(pad.pending)
  const balanceOf = (id) => Number(accounts.find((a) => a.id === id)?.balance ?? 0)
  /* Saat MENGUBAH transaksi, saldo wallet masih memuat transaksi lama. Tanpa
     dikembalikan dulu, mengganti nominal ke angka yang sama dengan yang sudah
     tercatat bisa ditolak "Saldo tidak mencukupi" padahal tidak ada uang keluar
     tambahan. Efeknya per wallet, sama seperti aturan di `remove()` Dashboard. */
  const oldEffect = (id) => {
    if (!tx) return 0
    const a = Number(tx.amount) || 0
    if (tx.kind === 'pemasukan') return id === tx.account_id ? a : 0
    if (tx.kind === 'pengeluaran') return id === tx.account_id ? -a : 0
    return (id === tx.account_id ? -a : 0) + (id === tx.to_account_id ? a : 0)
  }
  const available = balanceOf(accountId) - oldEffect(accountId)
  const spends = kind === 'pengeluaran' || kind === 'transfer'
  /* Paylater tidak pernah kekurangan saldo: pengeluarannya menambah tagihan (limit tidak dicatat). */
  const feeAmt = kind === 'transfer' && !edit ? Number(fee) || 0 : 0
  const short = spends && !isPaylater(accounts.find((a) => a.id === accountId)) && nominal + feeAmt > available
  const wallet = accounts.find((a) => a.id === accountId)

  /* Urutan kategori: yang paling sering dipakai di 400 transaksi terakhir lebih
     dulu (seri: abjad). `txs` boleh kosong — hasilnya jadi urut abjad saja. */
  const counts = {}
  for (const t of txs.slice(0, 400)) {
    if (t.category_id) counts[t.category_id] = (counts[t.category_id] ?? 0) + 1
  }
  const byFreq = (list) => [...list].sort((a, b) =>
    (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name, 'id'))
  const openAll = () => { setQ(''); setPicked(null); setView('categories') }

  /* Saran kategori dari catatan. Pertama aturan buatan sendiri (Kekayaan > Kategori > Aturan kategori), lalu
     yang dipelajari dari riwayat (mesin yang sama dengan impor): merchant yang sudah ≥2 kali dikategorikan sama.
     Hanya tampil selagi kategori masih kosong dan tidak pernah mengisi sendiri; mengetuknya baru memakai.
     Kategori arsip/sistem tidak pernah disarankan. */
  const learned = useMemo(
    () => [...aturanSendiri(rules), ...rulesFromTransactions(txs.slice(0, 1500))],
    [rules, txs],
  )
  const suggested = (() => {
    if (categoryId || kind === 'transfer' || !note.trim()) return null
    const id = suggestCategory(note, kind, learned)
    return id ? kategoriPilihan(categories, kind).find((c) => c.id === id) ?? null : null
  })()

  /* Label acara (#lebaran, #renovasi): label yang sudah ada di catatan bisa dilepas,
     dan label yang pernah dipakai ditawarkan sebagai chip. */
  const saranLabelSemua = useMemo(() => saranLabel(txs, 8).map((x) => x.label), [txs])
  const labelCatatan = labelDariCatatan(note)
  const labelSaran = saranLabelSemua.filter((l) => !labelCatatan.includes(l)).slice(0, 6)

  /* Ketukan beruntun diabaikan selama umpan balik pilihan masih berjalan. */
  const pickCat = (id) => {
    if (picked !== null) return
    setCategoryId(id)
    setError('')
    const wait = gerakMs(150)
    if (!wait) { sheetExit.current?.(); return }
    setPicked(id ?? '')
  }

  const picking = view === 'categories' || view === 'category'
  const kindAnim = kindDir === 0 ? '' : kindDir > 0 ? 'anim-tab-right' : 'anim-tab-left'

  const changeKind = (k) => {
    if (edit || k === kind) return
    const next = KINDS.findIndex((x) => x.key === k)
    const cur = KINDS.findIndex((x) => x.key === kind)
    setKindDir(next > cur ? 1 : -1)
    setKind(k)
    setCategoryId('')
    setError('')
    if (k === 'transfer' && toId === accountId) setToId('')
  }

  /* Geser kiri/kanan di area form untuk berpindah jenis (Keluar ↔ Masuk ↔ Transfer),
     karena segmen jenis ada di paling atas dan sulit dijangkau satu tangan. Hanya
     gerak yang jelas mendatar (≥ 60 px dan lebih lebar dari gerak tegaknya) yang dihitung,
     supaya menggulir layar pendek tidak ikut berpindah jenis. */
  const swipeFrom = useRef(null)
  const swipeStart = (e) => { const t = e.touches[0]; swipeFrom.current = { x: t.clientX, y: t.clientY } }
  const swipeEnd = (e) => {
    const from = swipeFrom.current
    swipeFrom.current = null
    if (!from || edit) return
    const t = e.changedTouches[0]
    const dx = t.clientX - from.x
    const dy = t.clientY - from.y
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const next = KINDS[KINDS.findIndex((k) => k.key === kind) + (dx < 0 ? 1 : -1)]
    if (next) changeKind(next.key)
  }

  /* Menahan ketukan kedua selagi dialog catatan ganda terbuka. */
  const menanya = useRef(false)

  const save = async (stay) => {
    if (busy || menanya.current) return
    if (!nominal) return setError('Nominal harus lebih dari 0')
    if (short) return setError('Saldo tidak mencukupi')
    if (kind === 'transfer' && (!toId || toId === accountId))
      return setError('Pilih wallet tujuan yang berbeda')
    const which = stay && !edit ? 'quick' : 'save'
    setBusy(true)
    setBusyKind(which)
    const payload = {
      kind,
      account_id: accountId,
      to_account_id: kind === 'transfer' ? toId : null,
      category_id: kind === 'transfer' ? null : categoryId || null,
      amount: nominal,
      note: note.trim() || null,
      occurred_on: date,
      /* Transaksi baru selalu punya jam: pilihan pengguna, atau jam perangkat
         saat tombol simpan ditekan. Saat mengubah transaksi lama yang belum
         punya jam, biarkan tetap kosong supaya tidak berubah diam-diam. */
      occurred_time: time || (edit ? null : clock()),
    }
    if (fxOn) Object.assign(payload, { fx_currency: fx.cur.trim().toUpperCase(), fx_amount: fxNum(fx.amt), fx_rate: fxNum(fx.rate) })
    else if (edit && tx.fx_currency) Object.assign(payload, { fx_currency: null, fx_amount: null, fx_rate: null })
    /* Kolom isi_struk hanya dikirim bila perlu, jadi transaksi biasa tak butuh migrasinya. */
    const isiBersih = kind === 'transfer' ? null : rapikanIsi(isi)
    if (isiBersih) payload.isi_struk = isiBersih
    else if (edit && tx.isi_struk) payload.isi_struk = null
    const ganda = edit ? null : cariGanda(txs, payload)
    if (ganda) {
      menanya.current = true
      const lanjut = await ask(
        `Sudah ada catatan ${rupiah(ganda.amount)}${ganda.note ? ` (${ganda.note})` : ''}${ganda.occurred_time ? ` jam ${String(ganda.occurred_time).slice(0, 5)}` : ''}. Tetap simpan lagi?`,
        { title: 'Catatan ganda?', confirm: 'Tetap simpan', danger: false },
      )
      menanya.current = false
      if (!lanjut) { setBusy(false); setBusyKind(null); return }
    }
    const kirim = (p) => (edit
      ? editTransaction(userId, tx, p)
      : feeAmt > 0
        ? saveTransfer(userId, p, feeAmt)
        : saveTransaction(userId, p))
    let res = await kirim(payload)
    /* Migrasi isi struk belum dijalankan: simpan tanpa kolom itu, rincian barang kembali ke keterangan seperti dulu. */
    if (res.error && payload.isi_struk && /isi_struk/.test(res.error.message)) {
      const lama = { ...payload }
      delete lama.isi_struk
      if (prefill?.noteLama && note.trim() === prefill.note) lama.note = prefill.noteLama
      res = await kirim(lama)
      if (!res.error) toast.warn('Rincian barang masuk ke keterangan. Jalankan migrasi terbaru agar tersimpan terpisah.', { id: 'isi-struk-migrasi', duration: 6000 })
    }
    if (res.error) {
      setBusy(false); setBusyKind(null)
      return setError(/fx_(currency|amount|rate)/.test(res.error.message) ? 'Jalankan migrasi terbaru dulu' : res.error.message)
    }
    if (res.feeError) toast.warn(`Transfer tersimpan, tapi biaya admin belum tercatat. ${res.feeError}.`, { id: 'fee-error', duration: 6000 })
    /* Ucapan yang membawa pola (Avara AI / kebiasaan suara) mengingat nilai AKHIR yang disimpan,
       termasuk koreksi pengguna di form ini. */
    if (!edit && prefill?.learn?.key) onLearn?.(prefill.learn, payload)
    /* Usulan dari notifikasi: tandai selesai hanya setelah transaksinya tersimpan. */
    if (!edit) prefill?.afterSave?.()
    /* Selesai setelah centang singkat di tombol: di mode tanpa animasi langsung. */
    const finish = async () => {
      pendingFinish.current = null
      setOk(false); setBusy(false); setBusyKind(null)
      /* Mengubah transaksi selalu menutup panel — tidak ada "simpan cepat" di
         sana (tombolnya dipakai untuk Hapus Data). */
      if (edit || !stay) return onSaved(res.queued ? 'queued' : edit ? 'edited' : undefined)
      /* Simpan cepat: jenis, wallet, dan tanggal dipertahankan supaya mencatat
         beberapa transaksi berturut-turut tidak perlu mengatur ulang. Jam
         dikembalikan ke otomatis: tiap transaksi baru memakai jam saat disimpan,
         bukan jam transaksi sebelumnya. */
      setPad(EMPTY)
      setNote('')
      setFee('')
      setTime('')
      setCategoryId('')
      setError('')
      toast.success(res.queued ? 'Disimpan di HP, dikirim saat internet kembali.' : 'Tersimpan', { id: 'saved', duration: 2000 })
      await reload()
    }
    const wait = gerakMs(180)
    if (!wait) return finish()
    pendingFinish.current = finish
    setOk(true)
    okTimer.current = setTimeout(finish, wait)
  }

  /* Angka nominal selalu utuh (tanpa "…"): ukuran font diturunkan 2 px demi 2 px
     (52 → 24) sampai muat di kotaknya. Diukur ulang saat teks berubah, saat
     jenis/lembar berganti, dan setelah font web selesai dimuat. */
  const amountText = rupiah(nominal).replace(/^Rp\u00A0/, '')
  const amountBox = useRef(null)
  const amountEl = useRef(null)
  const [amountSize, setAmountSize] = useState(52)
  useLayoutEffect(() => {
    const box = amountBox.current
    const el = amountEl.current
    if (!box || !el) return undefined
    const fit = () => {
      let s = 52
      el.style.fontSize = s + 'px'
      while (s > 24 && box.scrollWidth > box.clientWidth) {
        s -= 2
        el.style.fontSize = s + 'px'
      }
      setAmountSize(s)
    }
    fit()
    document.fonts?.ready.then(fit)
    return undefined
  }, [amountText, view, kind, picking])

  /* Menu ⋯ (di kiri pil wallet): pilihan jarang pakai — kurs asing, biaya admin transfer.
     Yang sedang aktif ditandai titik dan tampil sebagai chip di bawah nominal. */
  const menuItems = [
    kind !== 'transfer' && { key: 'fx', label: 'Kurs asing', note: fxOn ? `${fx.cur.trim().toUpperCase()} ${fx.amt}` : '', go: () => setView('fx') },
    kind === 'transfer' && !edit && { key: 'fee', label: 'Biaya admin', note: feeAmt > 0 ? rupiah(feeAmt) : '', go: () => setView('fee') },
  ].filter(Boolean)
  /* Header satu baris: tutup + segmen jenis selebar sisa baris. Saat mengubah transaksi
     jenisnya tetap, jadi segmen diganti judul. */
  const head = (
    <header className="flex items-center gap-1 bg-[var(--base)] px-3 pb-1 pt-[max(0.6rem,env(safe-area-inset-top))]">
      <button type="button" onClick={() => (view === 'form' ? onClose() : backToForm())}
              aria-label={view === 'form' ? 'Tutup' : 'Kembali'}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
        <Icon name={view === 'form' ? 'x' : 'chevron-left'} size={20} />
      </button>
      {edit ? (
        <>
          <h1 className="m-0 min-w-0 flex-1 truncate text-center text-[18px] font-semibold">Edit Transaksi</h1>
          <span aria-hidden="true" className="h-11 w-11 shrink-0" />
        </>
      ) : (
        <SegTabs className="min-w-0 flex-1 lg:mx-auto lg:max-w-[420px]" label="Jenis transaksi" items={KINDS} value={kind}
                 onChange={changeKind} itemClass="min-h-10 text-[14px]" />
      )}
    </header>
  )

  const mono = (name, on, size) => <Monogram name={name} on={on} size={size} />

  /* Satu ubin kategori: squircle One UI + nama di bawahnya (grid 4 kolom).
     Warna sengaja DIHEMAT supaya belasan kategori tidak jadi pelangi: semua ubin
     berlatar aksen tipis dengan gambar kategori di dalamnya; yang terpilih diberi
     cincin aksen dan nama tebal beraksen (gambar berwarna tidak cocok di atas latar solid).
     `.oui-slot` tinggal pembungkus ukuran. Kategori tanpa ikon jatuh ke inisial. */
  const catTile = ({ key, label, icon, on = false, picked = false, onClick, dashed = false }) => (
    <button key={key} type="button" onClick={onClick} aria-pressed={dashed ? undefined : on} aria-label={label}
            className="flex min-w-0 cursor-pointer flex-col items-center gap-2 px-0.5 py-2.5">
      <span aria-hidden="true" className={'grid h-[54px] w-[54px] place-items-center rounded-2xl text-[13px] font-extrabold '
        + (picked ? 'anim-cat-pick ' : '')
        + (dashed ? 'border-2 border-dashed border-muted/40 text-brand-600'
          : 'oui-tone oui-accent oui-soft' + (on ? ' ring-2 ring-brand-500 ring-offset-2 ring-offset-white' : ''))}>
        {hasSeni(icon) ? <CatArt name={icon} size={30} /> : icon && hasIcon(icon) ? <Icon name={icon} size={24} /> : initialsOf(label)}
      </span>
      <span className={'line-clamp-2 w-full text-balance break-words text-center text-xs leading-[15px] '
        + (on ? 'font-bold text-brand-600' : 'font-medium text-ink')}>{label}</span>
    </button>
  )

  /* Baris Kategori di kartu pilihan (sama bentuknya dengan baris Tanggal dan Catatan):
     ubin ikon kategori terpilih + namanya. Mengetuknya membuka panel "Semua kategori"
     (urut paling sering dipakai), yang menggantikan papan angka di tempat yang sama;
     memilih satu kategori kembali ke papan angka. Fungsi biasa (bukan komponen) supaya
     React tidak me-remount barisnya tiap render. */
  const catRow = () => {
    const c = categories.find((x) => x.id === categoryId && x.kind === kind)
    const hasGlyph = c && c.icon && hasIcon(c.icon)
    return (
      <button type="button" onClick={openAll} aria-label={`Kategori: ${c ? c.name : 'belum dipilih'}`}
              className="flex min-h-[56px] w-full cursor-pointer items-center gap-3.5 px-5 text-left text-[15px]">
        <IconTile tint="accent" soft={!c || hasSeni(c.icon)} size={34} className="-mx-1"
                  art={c && hasSeni(c.icon) ? c.icon : undefined}
                  style={c && !hasGlyph ? { fontSize: 12, fontWeight: 800 } : undefined}>
          {c && hasSeni(c.icon) ? undefined : hasGlyph ? <Icon name={c.icon} size={glyphSize(34)} /> : c ? initialsOf(c.name) : <Icon name="av-shapes" size={glyphSize(34)} />}
        </IconTile>
        <span className="flex-1">Kategori</span>
        <span key={c ? c.id : 'none'} className={'anim-fade min-w-0 truncate ' + (c ? 'font-semibold' : 'text-muted')}>{c ? c.name : 'Pilih'}</span>
        <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
      </button>
    )
  }

  /* Panel kategori: menggantikan numpad. Ringkasan nominal satu baris, pencarian + "Tanpa",
     lalu satu kartu berisi 8 yang paling sering dipakai dan sisanya urut abjad. */
  const categoriesPanel = () => {
    const list = byFreq(kategoriPilihan(categories, kind))
    const needle = q.trim().toLowerCase()
    const top = !needle && list.length > 8 ? list.slice(0, 8) : []
    const rest = needle
      ? list.filter((c) => c.name.toLowerCase().includes(needle))
      : top.length ? list.slice(8).sort((a, b) => a.name.localeCompare(b.name, 'id')) : list
    const tile = (c) => catTile({ key: c.id, label: c.name, icon: c.icon, on: categoryId === c.id, picked: picked === c.id, onClick: () => pickCat(c.id) })
    const head2 = (title, note) => (
      <div className="flex justify-between px-3 pb-1 pt-3 text-[13px] text-muted">
        <span className="font-semibold">{title}</span><span>{note}</span>
      </div>
    )
    return (
      <>
        <div className="flex shrink-0 gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[var(--inset)] px-4">
            <Icon name="search" size={18} className="shrink-0 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kategori" aria-label="Cari kategori"
                   className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted sm:text-sm" />
          </label>
          <button type="button" onClick={() => pickCat('')} aria-pressed={!categoryId} aria-label="Tanpa kategori"
                  className={'h-12 shrink-0 cursor-pointer rounded-full px-5 text-[15px] font-semibold '
                    + (picked === '' ? 'anim-cat-pick ' : '')
                    + (categoryId ? 'bg-[var(--chip)] text-brand-600' : 'bg-brand-500 text-white')}>
            Tanpa
          </button>
        </div>
        <div className="hide-scroll mt-2 min-h-0 flex-1 overflow-y-auto rounded-[24px] bg-[var(--inset)] px-1.5 pb-2 pt-1">
          {top.length > 0 && (
            <>
              {head2('Sering dipakai', `${top.length} teratas`)}
              <div className="grid grid-cols-4 gap-x-0.5">{top.map(tile)}</div>
              <div aria-hidden="true" className="mx-3 mt-2 h-px bg-line" />
            </>
          )}
          {head2(needle ? 'Hasil pencarian' : 'Semua kategori', `${rest.length} kategori`)}
          <div className="grid grid-cols-4 gap-x-0.5">
            {rest.map(tile)}
            {catTile({ key: 'new', label: 'Baru', icon: 'plus', dashed: true, onClick: () => setView('category') })}
          </div>
        </div>
      </>
    )
  }

  /* Halaman Transfer: dua baris di dalam satu kartu — wallet sumber di atas,
     tujuan di bawah, dipisah garis tipis — dengan tombol tukar bulat (panah
     atas-bawah) di UJUNG KANAN garis itu, sejajar dengan panah ›: di tengah ia
     menutupi angka saldo. Tidak ada chip wallet di kartu
     nominal untuk jenis ini. Tukar tidak melakukan apa-apa selagi tujuan belum
     dipilih (tombolnya redup). Saldo ikut di baris label supaya kartu pendek (113 px) dan halaman Transfer tidak lebih tinggi dari Keluar/Masuk. */
  const swapWallets = () => {
    if (!toId) return
    setAccountId(toId)
    setToId(accountId)
  }
  const transferPage = () => {
    const row = (label, id, targetKey) => {
      const a = accounts.find((x) => x.id === id)
      return (
        <button type="button" onClick={() => { setTarget(targetKey); setView('wallet') }}
                aria-label={`${label}: ${a ? walletLabel(a, accounts) : 'belum dipilih'}`}
                className="flex min-h-0 w-full flex-1 cursor-pointer items-center gap-3.5 px-5 text-left">
          {a ? <WalletMark name={a.name} kind={a.kind} size={40} /> : mono('?', false, 'h-10 w-10')}
          <span className="min-w-0 flex-1">
            <span className={'block truncate ' + LABEL}>
              {label}{a && <span className="font-normal tabular-nums"> · {amountLabel(a)} {rupiah(shownAmount(a))}</span>}
            </span>
            <span className={'block truncate text-[16px] font-bold ' + (a ? 'text-ink' : 'text-muted')}>
              {a ? walletLabel(a, accounts) : 'Pilih wallet'}
            </span>
          </span>
          <Icon name="chevron-right" size={18} className="shrink-0 text-muted" />
        </button>
      )
    }
    return (
      <>
        {row('Dari', accountId, 'from')}
        <div aria-hidden="true" className="mx-5 h-px shrink-0 bg-line" />
        {row(isBayarTagihan(accounts.find((x) => x.id === accountId), accounts.find((x) => x.id === toId)) ? 'Ke · Bayar tagihan' : 'Ke', toId, 'to')}
        <button type="button" onClick={swapWallets} disabled={!toId} aria-label="Tukar wallet asal dan tujuan"
                className="absolute right-[7px] top-1/2 grid h-11 w-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-[3px] border-[var(--surface)] bg-[var(--tile)] text-brand-600 disabled:cursor-not-allowed disabled:opacity-50">
          <Icon name="swap-v" size={18} />
        </button>
      </>
    )
  }

  /* Semua sub-layar tampil sebagai LEMBAR di atas form — form tidak pernah
     di-unmount, jadi posisi geser halaman kategori, nominal, dan pilihan
     kategori tetap apa adanya saat kembali. Ini juga yang membuat back
     perangkat cukup menutup lembar (useViewLayer), bukan panel. */
  const sheetBtn = 'inline-flex h-12 min-w-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-[15px] disabled:opacity-60 '
  /* Barang (setelah gabungan nama) yang memuat nama struk ini, dari transaksi tersimpan. */
  const semuaBarang = view === 'struk' || view === 'harga' ? daftarBarang(txs, aliasBarang) : []
  const barangDari = (nama) => semuaBarang.find((b) => b.asal.some((a) => a.kunci === kunciNama(nama))) ?? null
  const barangHarga = view === 'harga' ? barangDari(hargaNama) : null
  const hargaSheet = barangHarga && (
    <Sheet float title={barangHarga.nama} onClose={() => setView('struk')} exitRef={sheetExit}>
      {() => <div className="mt-3 max-h-[62vh] overflow-y-auto"><RincianBarang barang={barangHarga} /></div>}
    </Sheet>
  )
  const strukSheet = (
    <Sheet float title="Isi struk" onClose={backToForm} exitRef={sheetExit}>
      {(close) => {
        const daftar = isi ?? []
        /* Transaksi patungan menyimpan bagian sendiri; struknya tetap dibandingkan dengan total bayar. */
        const dibayar = nominal + (patungan?.bagian ?? []).reduce((s, b) => s + Number(b.jumlah), 0)
        const selisih = dibayar - totalIsi(daftar)
        return (
          <>
            <p className="m-0 mt-1 text-[13px] text-muted">{jumlahBarang(daftar)} barang · {jumlahPcs(daftar)} pcs</p>
            <ul className="m-0 mt-3 max-h-[46vh] list-none overflow-y-auto rounded-2xl bg-[var(--surface)] p-0">
              {daftar.map((it, i) => (
                <li key={i} className="flex items-center gap-2 px-4 py-2 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line">
                  <div className="min-w-0 flex-1">
                    <input value={it.nama} maxLength={60} aria-label={`Nama barang ${i + 1}`}
                           onChange={(e) => setIsi(daftar.map((x, j) => (j === i ? { ...x, nama: e.target.value } : x)))}
                           className="w-full min-w-0 bg-transparent text-[15px] text-ink outline-none" />
                    <div className="text-xs text-muted">{it.qty} × {it.harga != null ? rupiah(it.harga) : '-'}</div>
                    {barangDari(it.nama) && (
                      <button type="button" onClick={() => { setHargaNama(it.nama); setView('harga') }}
                              className="min-h-8 cursor-pointer text-[12px] font-bold text-brand-600">Riwayat harga</button>
                    )}
                  </div>
                  <b className="whitespace-nowrap text-sm tabular-nums">{rupiah(it.jumlah)}</b>
                  <button type="button" aria-label={`Hapus ${it.nama}`} onClick={() => setIsi(daftar.filter((_, j) => j !== i))}
                          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted">
                    <Icon name="x" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <dl className="m-0 mt-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[14px]">
              <dt className="text-muted">Subtotal barang</dt><dd className="m-0 text-right tabular-nums">{rupiah(totalIsi(daftar))}</dd>
              {selisih !== 0 && (
                <>
                  <dt className="text-muted">{selisih < 0 ? 'Diskon' : 'Pajak dan biaya lain'}</dt>
                  <dd className="m-0 text-right tabular-nums">{selisih < 0 ? '- ' : '+ '}{rupiah(Math.abs(selisih))}</dd>
                </>
              )}
              <dt className="font-bold">Total</dt><dd className="m-0 text-right font-bold tabular-nums">{rupiah(dibayar)}</dd>
            </dl>
            <p className="mb-0 mt-2 text-[11.5px] leading-snug text-muted">Mengubah isi struk tidak mengubah nominal transaksi.</p>
            <div className="mt-4 flex gap-3">
              <button type="button" onClick={() => { setIsi(null); close() }}
                      className="min-h-12 flex-1 cursor-pointer rounded-full bg-[var(--surface)] text-sm font-bold text-neg">Hapus isi struk</button>
              <button type="button" onClick={close}
                      className="min-h-12 flex-1 cursor-pointer rounded-full bg-brand-500 text-sm font-extrabold text-white">Selesai</button>
            </div>
          </>
        )
      }}
    </Sheet>
  )
  const noteSheet = (
    <Sheet float title="Catatan" onClose={backToForm} exitRef={sheetExit}>
      {(close) => (
        <>
          <textarea autoFocus value={note} aria-label="Catatan" maxLength={120} rows={4}
                    onChange={(e) => setNote(e.target.value)} placeholder="misal: makan mie ayam 2 porsi"
                    className="mt-3 min-h-[112px] w-full resize-none rounded-2xl bg-[var(--inset)] px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-brand-400" />
          {(labelCatatan.length > 0 || labelSaran.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {labelCatatan.map((l) => (
                <button key={l} type="button" onClick={() => setNote(lepasLabel(note, l))} aria-label={`Lepas label ${l}`}
                        className="min-h-9 cursor-pointer rounded-full bg-brand-500/10 px-3 text-[13px] font-bold text-brand-600">
                  #{l} <span aria-hidden="true">×</span>
                </button>
              ))}
              {labelSaran.map((l) => (
                <button key={l} type="button" onClick={() => setNote(pasangLabel(note, l))} aria-label={`Pasang label ${l}`}
                        className="min-h-9 cursor-pointer rounded-full bg-[var(--chip)] px-3 text-[13px] font-semibold text-muted">
                  + #{l}
                </button>
              ))}
            </div>
          )}
          <p className="mb-0 mt-2 text-[12px] leading-snug text-muted">
            Tulis #lebaran atau #renovasi di catatan untuk menjumlahkan pengeluaran acara di Rencana → Label acara.
          </p>
          <div className="mt-4 flex gap-3">
            <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => setNote('')}>Kosongkan</button>
            <button type="button" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'} onClick={() => close()}>Selesai</button>
          </div>
        </>
      )}
    </Sheet>
  )

  const heardSheet = (
    <Sheet float title="Kamu bilang" onClose={backToForm} exitRef={sheetExit}>
      {(close) => (
        <>
          <p className="m-0 mt-3 rounded-2xl bg-[var(--inset)] px-4 py-3 text-[15px] leading-relaxed text-ink">“{prefill?.heardFull || prefill?.heard}”</p>
          <p className="m-0 mt-4 text-[13px] text-muted">Yang akan disimpan</p>
          <dl className="m-0 mt-1 text-[14px]">
            {[['Nominal', rupiah(Number(valueOf(pad)) || 0)],
              ...(kind !== 'transfer' && wallet ? [['Wallet', walletLabel(wallet, accounts)]] : []),
              ['Tanggal & waktu', dateTimeChip(date, time)],
              ['Catatan', note || '-']].map(([k, val]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
                <dt className="text-muted">{k}</dt>
                <dd className="m-0 min-w-0 text-right font-semibold text-ink">{val}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className={sheetBtn + 'mt-4 w-full bg-brand-500 font-semibold text-white'}
                  onClick={() => { setWalletSeen(true); close() }}>Sudah benar</button>
        </>
      )}
    </Sheet>
  )

  const fxSheet = (
    <Sheet float title="Mata uang asing" onClose={backToForm} exitRef={sheetExit}>
      {(close) => (
        <>
          <p className="mb-0 mt-1 text-[13px] text-muted">Isi jumlah asing dan kurs; nominal rupiah dihitung otomatis. Kurs dicatat bersama transaksi ini saja.</p>
          <div className="mt-3 grid grid-cols-[5rem_1fr] gap-2">
            <input aria-label="Kode mata uang" placeholder="USD" maxLength={5} value={fx.cur}
                   onChange={(e) => setFx({ ...fx, cur: e.target.value.toUpperCase() })}
                   className="min-w-0 rounded-[18px] border border-line bg-transparent px-3 py-3 text-[16px] font-semibold uppercase focus:outline-none" />
            <input aria-label="Jumlah asing" placeholder="Jumlah, contoh 12,5" inputMode="decimal" value={fx.amt}
                   onChange={(e) => setFx({ ...fx, amt: e.target.value })}
                   className="min-w-0 rounded-[18px] border border-line bg-transparent px-3 py-3 text-[16px] font-semibold tabular-nums focus:outline-none" />
          </div>
          <input aria-label="Kurs ke rupiah" placeholder="Kurs ke rupiah, contoh 16.250" inputMode="decimal" value={fx.rate}
                 onChange={(e) => setFx({ ...fx, rate: e.target.value.replace(/\./g, '') })}
                 className="mt-2 w-full rounded-[18px] border border-line bg-transparent px-3 py-3 text-[16px] font-semibold tabular-nums focus:outline-none" />
          <p className="mb-0 mt-2 text-[13px] text-muted">{fxOn ? `= ${rupiah(Math.round(fxNum(fx.amt) * fxNum(fx.rate)))}` : 'Nominal rupiah belum terhitung'}</p>
          <div className="mt-4 flex gap-3">
            <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => { setFx({ cur: '', amt: '', rate: '' }); close() }}>Hapus</button>
            <button type="button" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'}
                    onClick={() => { if (fxOn) setPad({ entry: String(Math.round(fxNum(fx.amt) * fxNum(fx.rate))), pending: null, fresh: true }); close() }}>Selesai</button>
          </div>
        </>
      )}
    </Sheet>
  )

  const feeSheet = (
    <Sheet float title="Biaya admin" onClose={backToForm} exitRef={sheetExit}>
      {(close) => (
        <>
          <p className="mb-0 mt-1 text-[13px] text-muted">Dicatat sebagai pengeluaran “Biaya admin” dari wallet asal, di luar nominal transfer.</p>
          <div className="mt-3 rounded-[24px] bg-[var(--inset)] px-[18px] py-3.5">
            <label htmlFor="transfer-fee" className="text-[13px] font-semibold text-muted">Biaya</label>
            <MoneyInput id="transfer-fee" bare xl value={fee} onChange={setFee} />
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => setFee('')}>Tanpa biaya</button>
            <button type="button" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'} onClick={() => close()}>Selesai</button>
          </div>
        </>
      )}
    </Sheet>
  )

  const dateSheet = (
    <WhenSheet date={date} time={time} onDate={setDate} onTime={setTime} onClose={backToForm} exitRef={sheetExit}
               note={edit ? 'belum diisi' : 'otomatis'} auto={!edit} />
  )

  /* Daftar wallet gaya One UI: satu kartu, pemisah hairline mulai setelah
     logo wallet, baris terpilih bertanda centang beraksen. */
  const walletRow = 'relative flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-4 text-left [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-[70px] [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line '
  const walletSheet = (
    <Sheet float title="Pilih wallet" onClose={backToForm} exitRef={sheetExit}>
      {(close) => (
        <div className="shrink-0 overflow-hidden rounded-[24px] bg-[var(--inset)]">
          {/* Wallet sumber tidak ditawarkan sebagai tujuan — dulu muncul lalu
              ditolak validasi "Pilih wallet tujuan yang berbeda". */}
          {/* Kelompok kantong: induk sebagai baris Utama, kantongnya menjorok di bawahnya dengan nama pendek.
              Memilih baris Utama = memilih wallet induk. */}
          {pickerRows(accounts).filter((r) => target === 'from' || r.wallet.id !== accountId).map((r) => {
            const a = r.wallet
            const kid = r.role === 'kantong'
            const on = target === 'from' ? accountId === a.id : toId === a.id
            return (
              <button type="button" key={a.id} aria-pressed={on}
                      onClick={() => {
                        if (target === 'from') { setAccountId(a.id); if (a.id === toId) setToId('') }
                        else setToId(a.id)
                        close()
                      }}
                      className={walletRow + (kid ? 'pl-9 ' : '')}>
                <WalletMark name={a.name} kind={a.kind} size={kid ? 34 : 40} />
                <span className="min-w-0 flex-1">
                  <span className={'block truncate text-[16px] ' + (on ? 'font-semibold text-brand-600' : 'font-medium text-ink')}>{r.name}</span>
                  <span className="block text-[13px] tabular-nums text-muted">{r.sub ? r.sub + ' · ' : ''}{isPaylater(a) ? 'Tagihan ' : ''}{rupiah(shownAmount(a))}</span>
                </span>
                {on && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
              </button>
            )
          })}
          <button type="button" onClick={() => close(() => setView('walletNew'))} className={walletRow + 'text-brand-600'}>
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)]">
              <Icon name="plus" size={16} />
            </span>
            <span className="text-[16px] font-medium">Tambah wallet</span>
          </button>
        </div>
      )}
    </Sheet>
  )

  /* AddWallet & AddCategory sudah punya judul sendiri, jadi lembarnya tanpa
     judul ganda. */
  const walletNewSheet = (
    <Sheet float onClose={() => setView('wallet')} exitRef={sheetExit}>
      {(close) => (
        <AddWallet
          accounts={accounts}
          onSaved={async (id) => {
            await reload()
            if (target === 'from') setAccountId(id)
            else setToId(id)
            close(() => setView('form'))
            done('Wallet ditambahkan')
          }}
          onClose={() => close()}
        />
      )}
    </Sheet>
  )

  /* Satu lembar untuk daftar kategori DAN "Kategori baru": isinya berganti di tempat,
     jadi tidak ada lembar di atas lembar. */
  const categoriesSheet = (
    <Sheet float fill title={view === 'category' ? undefined : 'Kategori'} onClose={backToForm} exitRef={sheetExit}>
      {(close) => (view === 'category' ? (
        <div className="hide-scroll min-h-0 flex-1 overflow-y-auto pt-2">
          <AddCategory
            categories={categories}
            defaultKind={kind === 'transfer' ? 'pengeluaran' : kind}
            lockKind
            onSaved={async (id) => {
              await reload()
              setCategoryId(id)
              close()
              done('Kategori ditambahkan')
            }}
            onUse={(id) => { setCategoryId(id); close() }}
            onClose={() => setView('categories')}
          />
        </div>
      ) : categoriesPanel())}
    </Sheet>
  )

  return (
    <div className="flex h-full flex-col">
      <form onSubmit={(e) => { e.preventDefault(); save(false) }}
            className="flex min-h-0 flex-1 flex-col">
        {head}

      {/* SATU layar (gaya One UI): nominal besar tanpa kartu (wallet jadi pil di
          bawahnya, kalkulator satu ikon di kanan), SATU kartu pilihan (kategori
          cepat — atau dua wallet untuk Transfer —, lalu baris Tanggal dan
          Catatan), papan angka polos, tombol simpan. Mengetuk "Semua" mengganti
          papan angka dengan panel kategori di tempat yang sama; memilih satu
          kategori kembali ke papan angka. Area nominal menyerap sisa tinggi; di
          layar sangat pendek seluruh isi boleh digulir, supaya papan angka tidak
          pernah terpotong. Jenis transaksi ada di header. */}
      {/* Jarak bawah dibekukan: safe-area bawah bisa jadi 0 saat keyboard naik dan nominal ikut turun. */}
      <div ref={body} style={bottomPad === null ? undefined : { paddingBottom: bottomPad }} onTouchStart={swipeStart} onTouchEnd={swipeEnd} onTouchCancel={() => { swipeFrom.current = null }}
           className="hide-scroll mx-auto flex min-h-0 w-full max-w-md flex-1 touch-pan-y flex-col overflow-y-auto px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:content-start lg:items-start lg:gap-x-6">
        <div className="flex min-h-0 w-full flex-1 flex-col lg:col-start-1 lg:flex-none">
        <div data-guide="nominal" className="flex min-h-[128px] flex-1 flex-col">
          {/* Zona nominal: mengisi sisa tinggi dan memusatkan angka di antara header dan baris kontrol,
              jadi jarak atas dan bawahnya seimbang. Ekspresi berjalan melayang di atas angka (tidak
              memakan tinggi), jadi angka tetap persis di tengah dan tidak melompat saat operator ditekan. */}
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <div className="relative w-full">
              <p aria-hidden={pad.pending ? undefined : 'true'} className="absolute inset-x-0 bottom-full m-0 mb-1 h-[18px] truncate text-center text-[13px] font-semibold leading-[18px] tabular-nums text-muted">
                {pad.pending && <>{rupiah(pad.pending.value)} <span className="text-brand-600">{pad.pending.op}</span></>}
              </p>
              <div ref={amountBox} aria-live="polite"
                   className={'flex w-full min-w-0 items-baseline justify-center gap-1.5 overflow-hidden whitespace-nowrap px-12 tabular-nums '
                     + (pad.pending && !pad.entry ? 'text-muted/70' : '')}>
                <span className="text-[22px] font-medium text-muted">Rp</span>
                <span ref={amountEl} style={{ fontSize: amountSize }}
                      className="font-bold leading-[1.1] tracking-tight">
                  {amountText}
                </span>
              </div>
            </div>
              {/* Chip hanya muncul bila opsi dari menu ⋯ sedang aktif. */}
              {(fxOn || feeAmt > 0) && (
                <div className="flex flex-wrap justify-center gap-2">
                  {fxOn && (
                    <button type="button" onClick={() => setView('fx')} aria-label={`Kurs asing: ${fx.cur} ${fx.amt}`}
                            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] px-3 text-[13px] font-semibold text-brand-600">
                      <Icon name="av-wallet" size={14} className="shrink-0" />{fx.cur.trim().toUpperCase()} {fx.amt}
                    </button>
                  )}
                  {feeAmt > 0 && (
                    <button type="button" onClick={() => setView('fee')} aria-label={`Biaya admin: ${rupiah(feeAmt)}`}
                            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] px-3 text-[13px] font-semibold text-brand-600">
                      <Icon name="av-wallet" size={14} className="shrink-0" />Biaya {rupiah(feeAmt)}
                    </button>
                  )}
                </div>
              )}
              {fromVoice && (
                <button type="button" onClick={() => setView('heard')} aria-label="Lihat ucapan lengkap"
                        className="flex h-10 max-w-full cursor-pointer items-center gap-2 self-center rounded-full bg-brand-100 px-4 text-[13px] font-semibold text-brand-600">
                  <Icon name="mic" size={16} className="shrink-0" />
                  <span className="min-w-0 truncate">“{prefill.heard}”</span>
                  <Icon name="chevron-down" size={14} className="shrink-0" />
                </button>
              )}
          </div>
          {/* Satu baris: ⋯ di kiri, pil wallet di tengah, kalkulator +− di kanan. Transfer
              tidak punya pil wallet (dua wallet ada di kartu bawah), jadi tengahnya kosong. */}
          <div className="relative flex w-full items-center gap-2 pb-2">
            {menuItems.length > 0 ? (
              <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Opsi lain" aria-expanded={menu} aria-haspopup="menu"
                      className="relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-ink">
                <Icon name="av-more" size={20} />
                {menuItems.some((m) => m.note) && <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500" />}
              </button>
            ) : <span aria-hidden="true" className="h-10 w-10 shrink-0" />}
            <div className="flex min-w-0 flex-1 justify-center">
              {kind !== 'transfer' && (
                <button type="button" onClick={() => { setWalletSeen(true); setTarget('from'); setView('wallet') }}
                        aria-label={`Wallet: ${wallet ? walletLabel(wallet, accounts) : 'pilih'}${fromVoice && !walletSeen ? ' (dari suara, cek dulu)' : ''}`} title={wallet ? walletLabel(wallet, accounts) : undefined}
                        className={'flex h-10 min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-full bg-white pl-2 pr-3 text-[14px] font-medium'
                          + (fromVoice && !walletSeen ? ' ring-2 ring-[var(--amber)]' : '')}>
                  {wallet ? <WalletMark name={wallet.name} kind={wallet.kind} size={24} /> : <Icon name="av-wallet" size={16} className="shrink-0" />}
                  <span className="max-w-[8rem] shrink-0 truncate">{wallet ? walletLabel(wallet, accounts) : 'Pilih wallet'}</span>
                  <span className={'min-w-0 truncate text-[13px] tabular-nums ' + (short ? 'font-semibold text-neg' : 'text-muted')}>
                    · {rupiah(wallet ? shownAmount(wallet) : balanceOf(accountId))}
                  </span>
                  <Icon name="chevron-down" size={14} className="shrink-0 text-muted" />
                </button>
              )}
            </div>
            <button type="button" onClick={() => setOps((o) => !o)} aria-pressed={showOps} disabled={Boolean(pad.pending)}
                    aria-label="Kalkulator" title="Kalkulator"
                    className={'grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors '
                      + (showOps ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
              <Icon name="av-calc" size={24} outline={!showOps} />
            </button>
            <AnimatePresence>
              {menu && menuItems.length > 0 && (
                <motion.button key="scrim" type="button" aria-label="Tutup menu" tabIndex={-1} onClick={() => setMenu(false)}
                               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SLIDE}
                               className="fixed inset-0 z-20 cursor-default" />
              )}
            </AnimatePresence>
            <AnimatePresence>
              {menu && menuItems.length > 0 && (
                <motion.div key="menu" role="menu"
                            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={SLIDE}
                            className="absolute left-0 top-full z-30 mt-1 min-w-[210px] overflow-hidden rounded-card border border-line bg-white py-1.5 shadow-[var(--shadow)]">
                  {menuItems.map((m) => (
                    <button key={m.key} type="button" role="menuitem" onClick={() => { setMenu(false); m.go() }}
                            className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 text-left text-[15px] font-medium text-ink">
                      <Icon name="av-wallet" size={18} className="shrink-0 text-muted" />
                      <span className="flex-1">{m.label}</span>
                      {m.note && <span className="text-[13px] font-semibold tabular-nums text-brand-600">{m.note}</span>}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Kartu pilihan: kategori cepat (Transfer: dua wallet), lalu Tanggal dan Catatan. */}
        <div key={kind} className={'mt-1 shrink-0 overflow-hidden rounded-card bg-white ' + kindAnim}>
          {kind === 'transfer' ? (
            <div className="relative flex h-[113px] flex-col">{transferPage()}</div>
          ) : (
            <>
              {catRow()}
              {suggested && (
                <button type="button" onClick={() => { setCategoryId(suggested.id); setError('') }}
                        aria-label={`Pakai kategori ${suggested.name}`}
                        className="anim-fade flex min-h-[40px] w-full cursor-pointer items-center gap-2 px-5 pb-2.5 text-left text-[13.5px]">
                  <span className="text-muted">Saran kategori</span>
                  <span className="rounded-full bg-[var(--chip)] px-3 py-1 font-bold text-brand-600">{suggested.name}</span>
                </button>
              )}
            </>
          )}
          <div aria-hidden="true" className="mx-5 h-px bg-line" />
          <button type="button" onClick={() => setView('date')} aria-label={`Tanggal dan waktu: ${dateTimeChip(date, time)}`}
                  className="flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-5 text-left text-[15px]">
            <Icon name="av-calendar" size={20} className="shrink-0 text-muted" />
            <span className="flex-1">Tanggal</span>
            <span className="font-semibold">{dateTimeChip(date, time)}</span>
            <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
          </button>
          <div aria-hidden="true" className="mx-5 h-px bg-line" />
          <button type="button" onClick={() => setView('note')} aria-label={note.trim() ? `Catatan: ${note.trim()}` : 'Tambah catatan'}
                  className="flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-5 text-left text-[15px]">
            <Icon name="av-pencil" size={20} className="shrink-0 text-muted" />
            <span className={'min-w-0 flex-1 truncate ' + (note.trim() ? 'font-semibold' : 'text-muted')}>{note.trim() || 'Tambah catatan'}</span>
          </button>
          {bisaPatungan && (
            <>
              <div aria-hidden="true" className="mx-5 h-px bg-line" />
              <button type="button" onClick={bukaPatungan}
                      className="flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-5 text-left text-[15px]">
                <Icon name="users" size={20} className="shrink-0 text-muted" />
                <span className="flex-1">Patungan</span>
                <span className={patungan ? 'font-semibold' : 'text-muted'}>{patungan ? `${patungan.bagian.length} teman` : 'Bagi tagihan'}</span>
                <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
              </button>
            </>
          )}
          {isi?.length > 0 && (
            <>
              <div aria-hidden="true" className="mx-5 h-px bg-line" />
              <button type="button" onClick={() => setView('struk')} aria-label={`Isi struk: ${jumlahBarang(isi)} barang`}
                      className="flex min-h-[54px] w-full cursor-pointer items-center gap-3.5 px-5 text-left text-[15px]">
                <Icon name="av-receipt" size={20} className="shrink-0 text-muted" />
                <span className="flex-1">Isi struk</span>
                <span className="font-semibold">{jumlahBarang(isi)} barang</span>
                <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
              </button>
            </>
          )}
        </div>
        </div>

        <div className="mt-3 shrink-0 lg:sticky lg:top-0 lg:col-start-2 lg:row-span-6 lg:row-start-1 lg:mt-0">
            <AmountPad canEqual={Boolean(pad.pending)} busy={busy} active={busyKind} done={ok} showOps={showOps}
                       onBackspace={backspace} onHoldStart={startHold} onHoldEnd={endHold}
                       quickLabel={edit ? 'Hapus Data' : 'Simpan cepat'} quickDanger={edit}
                       onQuick={edit ? onDelete : () => save(true)} onSave={() => save(false)}
                       onKey={(k) => { setPad((p) => press(p, k)); setError('') }} />
        </div>
      </div>
      </form>

      {view === 'note' && noteSheet}
      {view === 'struk' && strukSheet}
      {view === 'patungan' && (
        <PatunganSheet tx={tx} debts={debts} exitRef={sheetExit} onDone={() => { patunganJadi.current = true }}
                       onClose={() => (patunganJadi.current ? onSaved('edited') : backToForm())} />
      )}
      {view === 'harga' && hargaSheet}
      {view === 'fee' && feeSheet}
      {view === 'fx' && fxSheet}
      {view === 'heard' && heardSheet}
      {view === 'date' && dateSheet}
      {view === 'wallet' && walletSheet}
      {view === 'walletNew' && walletNewSheet}
      {picking && categoriesSheet}
    </div>
  )
}
