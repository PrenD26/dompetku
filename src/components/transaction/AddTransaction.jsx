import { useLayoutEffect, useRef, useState } from 'react'
import { initialsOf, rupiah } from '../../lib/util/format'
import { toast, useToastFrom } from '../../lib/view/toast'
import AddWallet from '../wallet/AddWallet'
import AddCategory from '../category/AddCategory'
import AmountPad from '../ui/AmountPad'
import CalendarView from '../ui/CalendarView'
import Icon, { hasIcon } from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { Monogram, Sheet } from '../ui/PanelParts'
import { editTransaction, saveTransaction } from '../../lib/data/offline'
import { useViewLayer } from '../../lib/view/history'
import { EMPTY, press, valueOf } from '../../lib/util/kalkulator'

const today = () => new Date().toLocaleDateString('en-CA')
/* Label chip tanggal di bawah nominal: "Hari ini" atau "12 Nov". */
const dateChip = (v) => {
  if (!v || v === today()) return 'Hari ini'
  return new Date(v + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}
/* Sub-judul kecil di dalam kartu (Jumlah, Kategori, Dari, Ke). */
const LABEL = 'text-[13px] font-medium text-muted'
const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
  { key: 'transfer', label: 'Transfer' },
]
/* Urutan halaman geser = urutan tombol jenis, jadi menggeser satu halaman
   selalu sama dengan menekan tombol di atasnya. */
const PAGE = KINDS.map((k) => k.key)

export default function AddTransaction({ userId, accounts, categories, budgets = {}, txs = [], prefill = null, tx = null, reload, onSaved, onClose, onDelete, onLearn }) {
  const edit = Boolean(tx)
  const [view, setView] = useState('form')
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
  const [date, setDate] = useState(tx?.occurred_on || prefill?.date || today())
  const [cur, setCur] = useState((tx?.occurred_on || prefill?.date || today()).slice(0, 7) + '-01')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  /* Baris operator kalkulator: dibuka lewat tombol di samping nominal; terbuka
     sendiri selama ada operasi yang menunggu angka (lihat `showOps`). */
  const [ops, setOps] = useState(false)
  const pagesRef = useRef(null)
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
  useViewLayer(view !== 'form', () => setView('form'))

  const nominal = valueOf(pad)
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
  const short = spends && nominal > available
  const budget = kind === 'pengeluaran' ? budgets[categoryId] : null
  const left = budget ? budget.limit - budget.spent : null
  const categoryName = categories.find((c) => c.id === categoryId)?.name
  const wallet = accounts.find((a) => a.id === accountId)

  /* Urutan kategori: yang paling sering dipakai di 400 transaksi terakhir lebih
     dulu (seri: abjad). `txs` boleh kosong — hasilnya jadi urut abjad saja. */
  const counts = {}
  for (const t of txs.slice(0, 400)) {
    if (t.category_id) counts[t.category_id] = (counts[t.category_id] ?? 0) + 1
  }
  const byFreq = (list) => [...list].sort((a, b) =>
    (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.name.localeCompare(b.name, 'id'))
  const openAll = () => { setQ(''); setView('categories') }

  const pages = edit ? [kind] : PAGE
  /* Posisi geser halaman kategori dipulihkan setiap kali jenis berubah atau
     panel dibuka; form tidak pernah di-unmount oleh sub-layar, jadi tidak ada
     yang perlu dipulihkan setelah lembar ditutup. */
  useLayoutEffect(() => {
    if (edit) return
    const el = pagesRef.current
    if (el) el.scrollLeft = PAGE.indexOf(kind) * el.clientWidth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const changeKind = (k) => {
    if (edit || k === kind) return
    setKind(k)
    setCategoryId('')
    setError('')
    if (k === 'transfer' && toId === accountId) setToId('')
  }

  /* Tombol jenis menggeser halaman; geseran halaman mengubah jenis. Keduanya
     lewat `changeKind` supaya kategori yang sudah dipilih selalu dikosongkan
     saat jenis berganti (kategori pemasukan tidak berlaku untuk pengeluaran). */
  const goKind = (k) => {
    const el = pagesRef.current
    if (el) el.scrollLeft = PAGE.indexOf(k) * el.clientWidth
    changeKind(k)
  }
  const onPagesScroll = () => {
    const el = pagesRef.current
    if (!el?.clientWidth) return
    const k = PAGE[Math.round(el.scrollLeft / el.clientWidth)]
    if (k) changeKind(k)
  }

  const save = async (stay) => {
    if (busy) return
    if (!nominal) return setError('Nominal harus lebih dari 0')
    if (short) return setError('Saldo tidak mencukupi')
    if (kind === 'transfer' && (!toId || toId === accountId))
      return setError('Pilih wallet tujuan yang berbeda')
    setBusy(true)
    const payload = {
      kind,
      account_id: accountId,
      to_account_id: kind === 'transfer' ? toId : null,
      category_id: kind === 'transfer' ? null : categoryId || null,
      amount: nominal,
      note: note.trim() || null,
      occurred_on: date,
    }
    const res = edit
      ? await editTransaction(userId, tx, payload)
      : await saveTransaction(userId, payload)
    setBusy(false)
    if (res.error) return setError(res.error.message)
    /* Ucapan yang membawa pola (AvaraAI / kebiasaan suara) mengingat nilai AKHIR yang disimpan,
       termasuk koreksi pengguna di form ini. */
    if (!edit && prefill?.learn?.key) onLearn?.(prefill.learn, payload)
    /* Mengubah transaksi selalu menutup panel — tidak ada "simpan cepat" di
       sana (tombolnya dipakai untuk Hapus Data). */
    if (edit || !stay) return onSaved(res.queued ? 'queued' : undefined)
    /* Simpan cepat: jenis, wallet, dan tanggal dipertahankan supaya mencatat
       beberapa transaksi berturut-turut tidak perlu mengatur ulang. */
    setPad(EMPTY)
    setNote('')
    setCategoryId('')
    setError('')
    toast.success(res.queued ? 'Disimpan di HP, dikirim saat internet kembali.' : 'Tersimpan', { id: 'saved', duration: 2000 })
    await reload()
  }

  /* Angka nominal selalu utuh (tanpa "…"): ukuran font diturunkan 2 px demi 2 px
     (44 → 22) sampai muat di kotaknya. Diukur ulang saat teks berubah, saat
     jenis/lembar berganti, dan setelah font web selesai dimuat. */
  const amountText = rupiah(nominal).replace(/^Rp\u00A0/, '')
  const amountBox = useRef(null)
  const amountEl = useRef(null)
  const [amountSize, setAmountSize] = useState(44)
  useLayoutEffect(() => {
    const box = amountBox.current
    const el = amountEl.current
    if (!box || !el) return undefined
    const fit = () => {
      let s = 44
      el.style.fontSize = s + 'px'
      while (s > 22 && box.scrollWidth > box.clientWidth) {
        s -= 2
        el.style.fontSize = s + 'px'
      }
      setAmountSize(s)
    }
    fit()
    document.fonts?.ready.then(fit)
    return undefined
  }, [amountText, view, kind])

  const head = (
    <header className="flex items-center gap-2 bg-[var(--base)] px-4 pb-1 pt-[max(0.6rem,env(safe-area-inset-top))]">
      <button type="button" onClick={() => (view === 'form' ? onClose() : setView('form'))}
              aria-label={view === 'form' ? 'Tutup' : 'Kembali'}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
        <Icon name={view === 'form' ? 'x' : 'chevron-left'} size={20} />
      </button>
      <h1 className="m-0 flex-1 truncate text-center text-[18px] font-semibold">
        {view === 'form' || view === 'note' || view === 'date' || view === 'categories'
          ? (edit ? 'Edit Transaksi' : 'Transaksi Baru')
          : view === 'wallet' ? 'Pilih wallet' : view === 'walletNew' ? 'Tambah wallet' : 'Tambah kategori'}
      </h1>
      <span aria-hidden="true" className="h-11 w-11 shrink-0" />
    </header>
  )

  const mono = (name, on, size) => <Monogram name={name} on={on} size={size} />

  /* Satu ubin kategori: squircle One UI + nama di bawahnya (grid 4 kolom).
     Warna sengaja DIHEMAT supaya belasan kategori tidak jadi pelangi: yang belum
     dipilih tonal beraksen (latar aksen tipis + simbol aksen), hanya yang
     terpilih jadi ubin aksen solid dengan simbol putih dan nama tebal beraksen.
     `.oui-slot` tinggal pembungkus ukuran. Kategori tanpa ikon jatuh ke inisial. */
  const catTile = ({ key, label, icon, name, on = false, onClick, dashed = false, big = false }) => {
    const s = big ? 52 : 44
    return (
      <button key={key} type="button" onClick={onClick} aria-pressed={dashed ? undefined : on} aria-label={label}
              className={'flex min-w-0 cursor-pointer flex-col items-center gap-[7px] px-0.5 ' + (big ? 'py-2' : 'py-1.5')}>
        <span className="oui-slot -m-[5px]" style={{ width: s + 10, height: s + 10 }}>
          {dashed ? (
            <span aria-hidden="true" className="oui-dashed relative grid place-items-center text-brand-600"
                  style={{ width: s, height: s, fontSize: 12, fontWeight: 800 }}>
              {icon && hasIcon(icon) ? <Icon name={icon} size={glyphSize(s)} /> : initialsOf(name)}
            </span>
          ) : (
            <IconTile tint="accent" soft={!on} size={s}
                      style={icon && hasIcon(icon) ? undefined : { fontSize: 12, fontWeight: 800 }}>
              {icon && hasIcon(icon) ? <Icon name={icon} size={glyphSize(s)} /> : initialsOf(name)}
            </IconTile>
          )}
        </span>
        <span className={'line-clamp-2 min-h-[30px] w-full text-balance break-words text-center text-xs leading-[15px] '
          + (on ? 'font-bold text-brand-600' : 'font-medium text-ink')}>
          {label}
        </span>
      </button>
    )
  }

  /* Isi satu halaman kategori (di dalam kartu putih milik pager): judul + nama
     terpilih + tombol "Semua", lalu RAK 1 baris yang digeser ke samping —
     "Tanpa", lalu kategori terpopuler (maks. 11 ubin; kategori terpilih yang
     tidak masuk daftar disisipkan di urutan kedua supaya tetap terlihat).
     Daftar lengkap + pencarian ada di lembar "Semua" (`categoriesSheet`).
     Fungsi biasa (bukan komponen) supaya React tidak me-remount kartunya setiap
     render. Nama terpilih hanya ditulis di halaman jenis yang aktif, karena saat
     menggeser dua halaman terlihat bersamaan. Rak memakai `overscroll-x-contain`:
     geseran di rak tidak berlanjut mengganti jenis (pakai tombol jenis di atas). */
  const catPage = (k) => {
    const list = byFreq(categories.filter((c) => c.kind === k))
    const top = list.slice(0, 11)
    const picked = k === kind ? list.find((c) => c.id === categoryId) : null
    const rail = picked && !top.includes(picked) ? [picked, ...top.slice(0, 10)] : top
    return (
      <>
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 pl-5 pr-3 pt-1.5">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className={LABEL}>Kategori</span>
            <span className="min-w-0 truncate text-[13px] font-semibold text-brand-600">
              {k === kind ? (categoryName || 'Tanpa kategori') : ''}
            </span>
          </div>
          <button type="button" onClick={openAll} aria-label="Lihat semua kategori"
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-0.5 rounded-full bg-[var(--chip)] pl-3.5 pr-2 text-[13px] font-medium text-brand-600">
            Semua<Icon name="chevron-right" size={14} />
          </button>
        </div>
        {/* Satu baris geser, berpusat vertikal di sisa tinggi kartu: nama
            kategori dua baris tidak lagi terpotong, dan layar tinggi tidak
            menyisakan lubang kosong di bawah rak. */}
        <div className="relative flex min-h-0 flex-1 items-center">
          <div data-cat-scroll className="hide-scroll grid w-full snap-x auto-cols-[78px] grid-flow-col grid-rows-1 gap-x-0.5 overflow-x-auto overflow-y-hidden overscroll-x-contain px-2.5 pb-2">
            {catTile({ key: 'none', label: 'Tanpa', icon: 'question', on: !categoryId, onClick: () => setCategoryId('') })}
            {rail.map((c) => catTile({ key: c.id, label: c.name, icon: c.icon, name: c.name,
              on: categoryId === c.id, onClick: () => setCategoryId(c.id) }))}
          </div>
          {/* Pudar tipis di tepi kanan: tanda bahwa rak masih bisa digeser. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-7"
               style={{ background: 'linear-gradient(to right, transparent, var(--surface))' }} />
        </div>
      </>
    )
  }

  /* Lembar "Semua kategori": pencarian, "Sering dipakai" (maks. 4, hanya yang
     sudah pernah dipakai), lalu seluruh kategori urut abjad + "Tanpa" dan
     "Kategori baru". Memilih satu kategori langsung menutup lembar. */
  const categoriesSheet = () => {
    const list = categories.filter((c) => c.kind === kind)
    const needle = q.trim().toLowerCase()
    const shown = list
      .filter((c) => !needle || c.name.toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    const often = byFreq(list).filter((c) => counts[c.id]).slice(0, 4)
    const pick = (id) => { setCategoryId(id); setView('form') }
    const tile = (c) => catTile({ key: c.id, label: c.name, icon: c.icon, name: c.name, big: true,
      on: categoryId === c.id, onClick: () => pick(c.id) })
    return (
      <Sheet centered title="Pilih kategori" onClose={() => setView('form')}>
        <label className="flex h-12 items-center gap-2.5 rounded-full bg-white px-4">
          <Icon name="search" size={16} className="shrink-0 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kategori" aria-label="Cari kategori"
                 className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted sm:text-sm" />
        </label>
        {!needle && often.length > 0 && (
          <>
            <p className={'mb-2 mt-5 px-2 ' + LABEL}>Sering dipakai</p>
            <div className="grid grid-cols-4 gap-x-1 rounded-card bg-white p-2">{often.map(tile)}</div>
          </>
        )}
        <p className={'mb-2 mt-5 px-2 ' + LABEL}>
          {needle ? `Hasil · ${shown.length}` : `Semua kategori · ${list.length}`}
        </p>
        <div className="grid grid-cols-4 gap-x-1 rounded-card bg-white p-2">
          {!needle && catTile({ key: 'none', label: 'Tanpa', icon: 'question', big: true, on: !categoryId, onClick: () => pick('') })}
          {shown.map(tile)}
          {catTile({ key: 'new', label: 'Kategori baru', icon: 'plus', dashed: true, big: true, onClick: () => setView('category') })}
        </div>
      </Sheet>
    )
  }

  /* Halaman Transfer: dua baris di dalam satu kartu — wallet sumber di atas,
     tujuan di bawah, dipisah garis tipis — dengan tombol tukar bulat (panah
     atas-bawah) tepat di TENGAH garis itu. Tidak ada chip wallet di kartu
     nominal untuk jenis ini. Tukar tidak melakukan apa-apa selagi tujuan belum
     dipilih (tombolnya redup). Baris saldo disembunyikan di layar pendek. */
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
                aria-label={`${label}: ${a?.name ?? 'belum dipilih'}`}
                className="flex min-h-0 w-full flex-1 cursor-pointer items-center gap-3.5 px-5 text-left">
          {mono(a?.name ?? '?', false, 'h-12 w-12')}
          <span className="min-w-0 flex-1">
            <span className={'block ' + LABEL}>{label}</span>
            <span className={'block truncate text-[17px] font-bold ' + (a ? 'text-ink' : 'text-muted')}>
              {a?.name ?? 'Pilih wallet'}
            </span>
            {a && (
              <span className="block text-xs text-muted [@media(max-height:640px)]:hidden">Saldo {rupiah(a.balance)}</span>
            )}
          </span>
          <Icon name="chevron-right" size={18} className="shrink-0 text-muted" />
        </button>
      )
    }
    return (
      <>
        {row('Dari', accountId, 'from')}
        <div aria-hidden="true" className="mx-5 h-px shrink-0 bg-line" />
        {row('Ke', toId, 'to')}
        <button type="button" onClick={swapWallets} disabled={!toId} aria-label="Tukar wallet asal dan tujuan"
                className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-[3px] border-[var(--surface)] bg-[var(--tile)] text-brand-600 disabled:cursor-not-allowed disabled:opacity-50">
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
  const noteSheet = (
    <Sheet centered title="Catatan" onClose={() => setView('form')}>
      <div className="rounded-card bg-white px-5 py-3">
        <input autoFocus value={note} aria-label="Catatan" maxLength={120}
               onChange={(e) => setNote(e.target.value)} placeholder="misal: makan mie ayam 2 porsi"
               className="min-h-12 w-full bg-transparent text-[17px] text-ink outline-none placeholder:text-muted" />
      </div>
      <div className="mt-4 flex gap-3">
        <button type="button" className={sheetBtn + 'flex-1 bg-[var(--chip)] font-medium text-brand-600'} onClick={() => setNote('')}>Kosongkan</button>
        <button type="button" className={sheetBtn + 'flex-[1.4] bg-brand-500 font-semibold text-white'} onClick={() => setView('form')}>Selesai</button>
      </div>
    </Sheet>
  )

  const dateSheet = (
    <Sheet centered title="Tanggal" onClose={() => setView('form')}>
      <div className="mb-3 flex gap-2">
        <button type="button" className={sheetBtn + 'h-10 flex-1 bg-[var(--chip)] !text-[14px] font-medium text-brand-600'}
                onClick={() => { setDate(today()); setView('form') }}>
          Hari ini
        </button>
        <button type="button" className={sheetBtn + 'h-10 flex-1 bg-[var(--chip)] !text-[14px] font-medium text-brand-600'}
                onClick={() => { setDate(new Date(Date.now() - 86400000).toLocaleDateString('en-CA')); setView('form') }}>
          Kemarin
        </button>
      </div>
      <div className="rounded-card bg-white p-3">
        <CalendarView cur={cur} setCur={setCur} selected={date}
                      onPick={(d) => { setDate(d); setView('form') }} />
      </div>
    </Sheet>
  )

  /* Daftar wallet gaya One UI: satu kartu, pemisah hairline mulai setelah
     monogram, baris terpilih bertanda centang beraksen. */
  const walletRow = 'relative flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-4 text-left [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-[70px] [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line '
  const walletSheet = (
    <Sheet centered title="Pilih wallet" onClose={() => setView('form')}>
      <div className="overflow-hidden rounded-card bg-white">
        {/* Wallet sumber tidak ditawarkan sebagai tujuan — dulu muncul lalu
            ditolak validasi "Pilih wallet tujuan yang berbeda". */}
        {accounts.filter((a) => target === 'from' || a.id !== accountId).map((a) => {
          const on = target === 'from' ? accountId === a.id : toId === a.id
          return (
            <button type="button" key={a.id} aria-pressed={on}
                    onClick={() => {
                      if (target === 'from') { setAccountId(a.id); if (a.id === toId) setToId('') }
                      else setToId(a.id)
                      setView('form')
                    }}
                    className={walletRow}>
              {mono(a.name, on, 'h-10 w-10')}
              <span className="min-w-0 flex-1">
                <span className={'block truncate text-[16px] ' + (on ? 'font-semibold text-brand-600' : 'font-medium text-ink')}>{a.name}</span>
                <span className="block text-[13px] tabular-nums text-muted">{rupiah(a.balance)}</span>
              </span>
              {on && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
            </button>
          )
        })}
        <button type="button" onClick={() => setView('walletNew')} className={walletRow + 'text-brand-600'}>
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--chip)]">
            <Icon name="plus" size={16} />
          </span>
          <span className="text-[16px] font-medium">Tambah wallet</span>
        </button>
      </div>
    </Sheet>
  )

  /* AddWallet & AddCategory sudah punya judul sendiri, jadi lembarnya tanpa
     judul ganda. */
  const walletNewSheet = (
    <Sheet onClose={() => setView('wallet')}>
      <AddWallet
        accounts={accounts}
        onSaved={async (id) => {
          await reload()
          if (target === 'from') setAccountId(id)
          else setToId(id)
          setView('form')
        }}
        onClose={() => setView('wallet')}
      />
    </Sheet>
  )

  const categorySheet = (
    <Sheet onClose={() => setView('form')}>
      <AddCategory
        categories={categories}
        defaultKind={kind === 'transfer' ? 'pengeluaran' : kind}
        lockKind
        onSaved={async (id) => { await reload(); setCategoryId(id); setView('form') }}
        onClose={() => setView('form')}
      />
    </Sheet>
  )

  return (
    <div className="flex h-full flex-col">
      <form onSubmit={(e) => { e.preventDefault(); save(false) }}
            className="flex min-h-0 flex-1 flex-col">
        {head}

      {/* SATU layar (gaya One UI): jenis, kartu nominal (+ chip wallet/tanggal/
          catatan), kartu kategori — atau kartu wallet untuk Transfer —, papan
          angka, tombol simpan. Hanya area kategori yang menyusut dan menggulir.
          Di layar sangat pendek pager berhenti menyusut di 132 px dan seluruh
          isi boleh digulir, supaya papan angka tidak pernah terpotong. */}
      <div className="hide-scroll mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-y-auto px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {prefill && !prefill.quiet && (
          <p className="mb-1 text-[11px] leading-tight text-muted">
            {prefill.hint || 'Diisi otomatis. Periksa dulu sebelum menyimpan.'}
          </p>
        )}

        {/* Jenis hanya bisa dipilih saat mencatat BARU. Saat mengubah transaksi,
            jenisnya sudah tetap (pindah jenis = transaksi lain), jadi baris
            tombol dan geser halaman tidak dirender. Segmented button Material 3:
            kapsul bergaris, segmen terpilih berlatar aksen tipis + centang. */}
        {!edit && (
          <div role="group" aria-label="Jenis transaksi"
               className="mt-1 flex h-10 shrink-0 overflow-hidden rounded-full border border-[var(--tile-line)]">
            {KINDS.map((k, i) => {
              const on = kind === k.key
              return (
                <button key={k.key} type="button" aria-pressed={on} onClick={() => goKind(k.key)}
                        className={'flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 px-2 text-[14px] transition-colors duration-200 '
                          + (i ? 'border-l border-[var(--tile-line)] ' : '')
                          + (on ? 'bg-brand-100 font-semibold text-brand-600' : 'font-medium text-ink')}>
                  {on && <Icon name="check" size={16} className="shrink-0" />}
                  <span className="truncate">{k.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Kartu nominal. Baris atas: "Jumlah" / ekspresi berjalan + saldo (merah
            saat tidak mencukupi; pesannya cukup lewat toast saat Simpan). Ekspresi
            = angka pertama yang SUDAH terkunci setelah operator ditekan. */}
        <div className="mt-3 shrink-0 rounded-card bg-white px-5 pb-4 pt-4">
          {/* Satu baris, tinggi tetap (kartu tidak melompat saat operator ditekan):
              kiri = label "Jumlah", berganti ekspresi berjalan saat ada operasi
              menunggu; kanan = saldo, tidak pernah dipotong. */}
          <div className="flex h-[18px] items-baseline justify-between gap-2.5 leading-[18px]">
            <span aria-hidden={pad.pending ? 'true' : undefined}
                  className={'min-w-0 truncate ' + (pad.pending ? 'text-[13px] font-semibold tabular-nums text-muted' : LABEL)}>
              {pad.pending
                ? <>{rupiah(pad.pending.value)} <span className="text-brand-600">{pad.pending.op}</span></>
                : 'Jumlah'}
            </span>
            <span className={'shrink-0 whitespace-nowrap text-[13px] ' + (short ? 'font-semibold text-neg' : 'font-medium text-muted')}>
              Saldo {rupiah(balanceOf(accountId))}
            </span>
          </div>
          <div className="mt-1 flex min-h-14 items-center justify-between gap-2">
            <div ref={amountBox} aria-live="polite"
                 className={'flex min-w-0 flex-1 items-baseline gap-1.5 overflow-hidden whitespace-nowrap tabular-nums '
                   + (pad.pending && !pad.entry ? 'text-muted/70' : '')}>
              <span className="text-[20px] font-medium text-muted">Rp</span>
              <span ref={amountEl} style={{ fontSize: amountSize }}
                    className="font-bold leading-[1.1] tracking-tight">
                {amountText}
              </span>
            </div>
            <button type="button" onClick={() => setOps((o) => !o)} aria-pressed={showOps} disabled={Boolean(pad.pending)}
                    aria-label="Kalkulator" title="Kalkulator"
                    className={'grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-[13px] font-semibold tracking-tighter transition-colors '
                      + (showOps ? 'bg-brand-500 text-white' : 'bg-[var(--tile)] text-brand-600')}>
              +−
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            {kind !== 'transfer' && (
              <button type="button" onClick={() => { setTarget('from'); setView('wallet') }}
                      aria-label={`Wallet: ${wallet?.name ?? 'pilih'}`} title={wallet?.name}
                      className="flex h-9 min-w-0 max-w-[9rem] shrink cursor-pointer items-center gap-1.5 rounded-full bg-brand-100 pl-3 pr-2.5 text-[14px] font-medium text-brand-600">
                <Icon name="wallet" size={16} className="shrink-0" />
                <span className="truncate">{wallet?.name}</span>
                <Icon name="chevron-down" size={12} className="shrink-0" />
              </button>
            )}
            <button type="button" onClick={() => setView('date')} aria-label={`Tanggal: ${dateChip(date)}`}
                    className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--tile)] px-3 text-[14px] font-medium text-ink">
              <Icon name="calendar" size={16} className="text-muted" />{dateChip(date)}
            </button>
            <button type="button" onClick={() => setView('note')} aria-label={note.trim() ? `Catatan: ${note.trim()}` : 'Tambah catatan'}
                    className={'flex h-9 min-w-0 flex-1 cursor-pointer items-center justify-start gap-1.5 rounded-full px-3 text-[14px] font-medium '
                      + (note.trim() ? 'bg-brand-100 text-brand-600' : 'bg-[var(--tile)] text-ink')}>
              <Icon name="pencil" size={16} className={'shrink-0 ' + (note.trim() ? '' : 'text-muted')} />
              <span className="truncate">{note.trim() || 'Catatan'}</span>
            </button>
          </div>
        </div>

        {/* Area jenis: geser kanan-kiri = ganti jenis; tiap halaman = satu kartu
            putih. `-mx-1.5` + `px-1.5` per halaman: kartu selebar kartu nominal,
            dan dua kartu yang berdampingan saat menggeser punya jarak 12 px.
            Gulir vertikal milik MASING-MASING halaman (kolom `data-cat-scroll`),
            bukan wadah ini: kalau satu wadah yang menggulir, tinggi barisnya
            mengikuti halaman terpanjang sehingga kartu Transfer tidak bisa
            mengisi tinggi yang sama. `hide-scroll`: batang scrollbar tidak
            digambar (roda/trackpad tetap bisa menggulir).
            JANGAN menambahkan `overscroll-contain` di kolom: `overflow-y-auto`
            membuat sumbu X-nya juga scroll container (rentang 0), dan
            `overscroll-behavior-x: contain` di scroller paling dalam itulah yang
            menahan gestur geser sehingga baris horizontal di atasnya tidak
            pernah menerimanya — swipe kiri-kanan jadi mati. `overflow-x-clip`
            pada kolom menegaskan sumbu X-nya tidak punya mekanisme gulir. */}
        <div className="-mx-1.5 mt-3 min-h-[148px] flex-1">
          <div ref={pagesRef} onScroll={onPagesScroll}
               className="hide-scroll flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
            {pages.map((k) => (
              <div key={k} className="h-full w-full shrink-0 snap-start px-1.5">
                <div className="relative flex h-full flex-col overflow-hidden rounded-card bg-white">
                  {k === 'transfer' ? transferPage() : catPage(k)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Anggaran tidak ditampilkan saat mengubah: `spent` sudah memuat
            transaksi lama, jadi "sisa anggaran" di sini menyesatkan. */}
        {!edit && budget && (
          <p className={'mt-1.5 shrink-0 truncate px-2 text-[11px] ' + (nominal > left ? 'text-neg' : 'text-muted')}>
            {left < 0
              ? `Anggaran sudah lewat ${rupiah(-left)}`
              : `Sisa anggaran ${rupiah(left)}`}
            {left >= 0 && nominal > left && ` · lewat ${rupiah(nominal - left)}`}
          </p>
        )}

        <div className="mt-3 shrink-0">
          <AmountPad canEqual={Boolean(pad.pending)} busy={busy} showOps={showOps}
                     onBackspace={backspace} onHoldStart={startHold} onHoldEnd={endHold}
                     quickLabel={edit ? 'Hapus Data' : 'Simpan cepat'} quickDanger={edit}
                     onQuick={edit ? onDelete : () => save(true)} onSave={() => save(false)}
                     onKey={(k) => { setPad((p) => press(p, k)); setError('') }} />
        </div>
      </div>
      </form>

      {view === 'note' && noteSheet}
      {view === 'date' && dateSheet}
      {view === 'wallet' && walletSheet}
      {view === 'walletNew' && walletNewSheet}
      {view === 'categories' && categoriesSheet()}
      {view === 'category' && categorySheet}
    </div>
  )
}
