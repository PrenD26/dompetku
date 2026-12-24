import { findSimilar } from '../../lib/finance/kategoriMirip'
import { APP_HEIGHT, liftStyle, useLembarKeyboard } from '../../lib/view/lembarKeyboard'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rpcHilang } from '../../lib/data/rpc'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { pillBtn, pillBtn2, pillDanger, input } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useSheetDrag } from '../../lib/view/useSheetDrag'
import { useEdgeBounce } from '../../lib/view/edgeBounce'
import { useEscape } from '../../lib/util/escape'
import { gerakMs } from '../../lib/view/gerak'
import { indukName, kantongShort } from '../../lib/finance/walletInduk'
import { KARTU_DESAIN, PALET, cleanAkhir, desainKunci, kartuDesain, kartuGaya, kartuWarna } from '../../lib/finance/walletKartu'
import Icon from '../ui/Icon'
import WalletMark from './WalletMark'
import WalletDecor from './WalletDecor'
import AnimatedHeight from '../ui/AnimatedHeight'
import AkhirField from './AkhirField'
import MoneyInput from '../ui/MoneyInput'
import { bisaJadiPaylater, dayOk, limitOf } from '../../lib/finance/paylater'

/* Lembar dari bawah untuk halaman Kelola (gaya One UI): pegangan, sudut 32 px,
   latar gelap tipis yang menutup saat diketuk. Dipasang di DALAM panel Kelola
   (z-[45] di dalam panel penuh, seperti `Sheet` di PanelParts), jadi daftar
   di belakangnya tetap terlihat.

   Pemanggil mengganti ISI lembar (opsi → sesuaikan saldo → ganti nama) tanpa
   melepas komponen ini, sehingga animasi naik hanya terjadi sekali. Saat isi
   berganti:
   - tinggi lembar dianimasikan (`AnimatedHeight`), jadi lembar tumbuh ke atas
     atau menyusut ke bawah, bukan melompat;
   - isi baru masuk dari bawah (`depth` naik = maju) atau dari atas (`depth`
     turun = mundur). `contentKey` yang berubah menandai isi baru.
   `closing` memutar animasi turun selagi pemanggil menahan lembar tetap
   ter-mount (lihat `useHeldPanel`). */
export function BottomSheet({ label, onClose, children, closing = false, contentKey = 'x', depth = 0, layer = 'z-[45]' }) {
  const panel = useRef(null)
  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  useEscape(onClose, { active: !!onClose && !closing, priority: 10 })
  /* Sama dengan SheetModal: selama lembar membuka, animasi hias di dalamnya
     (mis. pratinjau widget) dijeda supaya frame buka tidak tersendat. */
  useEffect(() => {
    const el = document.documentElement
    el.classList.add('panel-opening')
    const t = setTimeout(() => el.classList.remove('panel-opening'), gerakMs(480))
    return () => { clearTimeout(t); el.classList.remove('panel-opening') }
  }, [])
  useEdgeBounce(panel)
  const room = useRef(null)
  const pin = useLembarKeyboard(panel, room)
  const drag = useSheetDrag(panel, closing ? undefined : onClose)
  const prev = useRef({ key: contentKey, depth })
  const anim = useRef('')
  if (prev.current.key !== contentKey) {
    anim.current = depth >= prev.current.depth ? 'anim-sheet-body' : 'anim-sheet-body-back'
    prev.current = { key: contentKey, depth }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={label} data-no-swipe=""
         style={{ ...APP_HEIGHT, paddingTop: pin?.paddingTop ?? 'calc(max(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)), 24px) + 8px)' }}
         className={'fixed inset-0 ' + layer + ' flex items-end justify-center scrim-sheet scrim-split sheet-root px-3 sm:items-center ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      {/* APK: blur dan gelap di lapisan terpisah (lihat `.sheet-blur` / `.sheet-dim`); di web keduanya tersembunyi. */}
      <div aria-hidden="true" data-out={closing ? '' : undefined} className="sheet-blur" />
      <div aria-hidden="true" data-out={closing ? '' : undefined} className="sheet-dim" />
      <button type="button" aria-label="Tutup" onClick={closing ? undefined : onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div ref={panel} style={liftStyle(pin)} className={'surface relative max-h-[92%] w-full touch-auto overflow-y-auto overscroll-contain mb-[max(0.75rem,env(safe-area-inset-bottom))] rounded-[32px] border border-line bg-white px-5 pb-5 pt-3 sm:mb-0 overlay-flat sm:max-w-md sm:rounded-[32px] '
                      + (closing ? 'anim-mekar-out' : 'anim-mekar')}>
        <div aria-hidden="true" {...drag} className="-mx-5 -mt-3 flex cursor-grab touch-none justify-center pb-5 pt-3 sm:hidden">
          <span className="h-1.5 w-12 rounded-full bg-muted/40" />
        </div>
        <AnimatedHeight>
          <div key={contentKey} data-susul="" className={anim.current}>{children}</div>
        </AnimatedHeight>
        <div ref={room} aria-hidden="true" />
      </div>
    </div>
  )
}

/* Simetris mengikuti padding baris (px-5), sama pola dengan `Row` di Controls.jsx. */
const ITEM_SEP = '[&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-5 '
  + '[&:not(:first-child)]:before:right-5 [&:not(:first-child)]:before:top-0 '
  + '[&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line'

/* Baris menu di dalam lembar opsi (wallet dan kategori). `danger` mewarnai
   ikon dan judul dengan warna negatif untuk aksi merusak seperti Hapus.
   `disabled` dipakai selagi data pendukung (jumlah transaksi) belum tiba. */
export function Item({ icon, title, desc, onClick, danger = false, disabled = false }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
            className={'relative flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left ' + ITEM_SEP
              + (disabled ? ' cursor-default opacity-55' : ' cursor-pointer')}>
      <span aria-hidden="true" className={'grid h-11 w-11 shrink-0 place-items-center rounded-2xl ' + (danger ? 'bg-neg/10 text-neg' : 'bg-brand-500/10 text-brand-600')}>
        <Icon name={icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={'block text-[17px] font-bold leading-tight ' + (danger ? 'text-neg' : '')}>{title}</span>
        {desc && <span className="block text-[14px] text-muted">{desc}</span>}
      </span>
    </button>
  )
}

/* Nasib sebuah wallet saat "dibuang": saldo > 0 atau sudah ada transaksi →
   diarsipkan (riwayat aman, bisa dipulihkan); kosong sama sekali → dihapus
   permanen. Satu fungsi dipakai lembar opsi (label tombol) DAN dialognya,
   supaya keduanya tidak pernah berbeda pendapat. */
function walletFate(balance, count) {
  return Number(balance) > 0 || count > 0 ? 'archive' : 'delete'
}

/* Jumlah transaksi + perdagangan yang menyentuh wallet. */
export async function countWalletUse(id) {
  const [a, b] = await Promise.all([
    supabase.from('transactions').select('id', { count: 'exact', head: true })
      .or(`account_id.eq.${id},to_account_id.eq.${id}`),
    supabase.from('investment_trades').select('id', { count: 'exact', head: true })
      .eq('account_id', id),
  ])
  const err = a.error || b.error
  if (err) throw err
  return (a.count ?? 0) + (b.count ?? 0)
}

/* Isi lembar opsi satu wallet. Wallet tunai bawaan hanya boleh disesuaikan saldonya dan diberi kantong:
   tidak bisa diganti nama atau diarsipkan (`fixed`); kantong tunai bisa. `count` =
   jumlah transaksi wallet ini (null selagi dimuat): baris terakhir tampil
   "Arsipkan" atau "Hapus" sesuai nasib wallet, sebelum dialog dibuka.

   Kantong (docs/kantong.md, fase 4): `info` = `kantongInfo` wallet ini, `arsip` = `bisaArsip`.
   - induk berkantong: tidak bisa diarsipkan/dihapus (alasannya tampil);
   - kantong: "Lepas dari induk" menjadikannya wallet biasa;
   - wallet biasa: "Tambah kantong" dan, bila ada calon induk, "Jadikan kantong dari…". */
export function WalletOptions({
  wallet, count = null, fixed = false, info = { role: 'biasa', parent: null, kids: [] },
  arsip = { ok: true, reason: '' }, canMakeKantong = false,
  onAdjust, onRename, onArchive, onAddKantong, onMakeKantong, onRelease, onKartu, onWarna, onDesain, onJenis, onTagihan,
}) {
  const loading = count == null
  const del = !loading && walletFate(wallet.balance, count) === 'delete'
  const isKantong = info.role === 'kantong'
  const title = isKantong ? kantongShort(wallet, info.parent) : wallet.name
  const sub = isKantong
    ? `Kantong ${indukName(info.parent)} · ${rupiah(wallet.balance)}`
    : `${WALLET_KIND[wallet.kind]}${info.role === 'induk' ? ` · ${info.kids.length} kantong` : ''} · ${wallet.kind === 'paylater' ? 'Tagihan ' + rupiah(-Number(wallet.balance || 0)) : rupiah(wallet.balance)}`
  const kantongItems = (isKantong ? [] : [
    onAddKantong && <Item key="add" icon="av-pocket-add" title="Tambah kantong" desc={`Pisahkan sebagian uang ${wallet.name}`} onClick={onAddKantong} />,
    canMakeKantong && info.role === 'biasa' && <Item key="make" icon="av-pocket-into" title="Jadikan kantong dari…" desc="Masukkan wallet ini ke wallet lain" onClick={onMakeKantong} />,
  ]).filter(Boolean)
  return (
    <div>
      <div className="flex items-center gap-4">
        <WalletMark name={wallet.name} kind={wallet.kind} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-[24px] font-extrabold leading-tight tracking-tight">{title}</h3>
          <p className="m-0 text-[16px] text-muted">{sub}</p>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-card bg-[var(--inset)]">
        {wallet.kind === 'paylater'
          ? <Item icon="av-tune" title="Sesuaikan tagihan" desc="Samakan dengan tagihan di aplikasi" onClick={onAdjust} />
          : <Item icon="av-tune" title="Sesuaikan saldo" desc="Samakan dengan angka di rekening" onClick={onAdjust} />}
        {!fixed && <Item icon="av-pencil" title="Ganti nama" onClick={onRename} />}
        {onWarna && !isKantong && <Item icon="av-palette" title="Warna kartu" desc={PALET.find((p) => p.key === wallet.warna)?.label ?? 'Otomatis'} onClick={onWarna} />}
        {onDesain && !isKantong && <Item icon="av-card" title="Desain kartu" desc={KARTU_DESAIN.find((d) => d.key === desainKunci(wallet.desain))?.label ?? 'Otomatis'} onClick={onDesain} />}
        {onJenis && wallet.kind !== 'tunai' && !isKantong && (
          <Item icon="av-transfer" title="Jenis wallet" desc={WALLET_KIND[wallet.kind]} onClick={onJenis} />
        )}
        {onTagihan && wallet.kind === 'paylater' && !isKantong && (
          <Item icon="av-calendar" title="Tagihan & limit" onClick={onTagihan} />
        )}
        {onKartu && wallet.kind !== 'tunai' && !isKantong && (
          <Item icon="av-wallet" title="4 digit terakhir"
                desc={cleanAkhir(wallet.kartu_akhir) ? `\u2022\u2022\u2022\u2022 ${wallet.kartu_akhir}` : 'Tampil di kartu wallet'} onClick={onKartu} />
        )}
      </div>

      {kantongItems.length > 0 && (
        <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">{kantongItems}</div>
      )}

      {!fixed && (
        <div className="mt-3 overflow-hidden rounded-card bg-[var(--inset)]">
          {isKantong && <Item icon="av-transfer" title="Lepas dari induk" desc={`Jadi wallet biasa, saldo ikut. Tidak lagi di ${indukName(info.parent)}`} onClick={onRelease} />}
          {!arsip.ok
            ? <Item icon="archive" title="Arsipkan" desc={arsip.reason} disabled />
            : loading
              ? <Item icon="archive" title="Arsipkan" desc="Memeriksa…" disabled />
              : del
                ? <Item icon="trash" title="Hapus" desc="Belum ada transaksi · dihapus permanen" danger onClick={onArchive} />
                : <Item icon="archive" title="Arsipkan" desc={isKantong ? 'Sisa saldo bisa dipindah ke induknya' : 'Riwayat tetap tersimpan'} onClick={onArchive} />}
        </div>
      )}
    </div>
  )
}

/* Dialog arsip/hapus di tengah layar. `count` sudah diketahui SEBELUM dialog
   dibuka (dimuat saat lembar opsi tampil), jadi ukuran dan teksnya final sejak
   frame pertama — dulu dialog memuat dulu lalu membesar, dan judulnya bisa
   berganti dari "Arsipkan" ke "Hapus". Sekarang keduanya dibedakan jelas:
   - arsip: ikon arsip beraksen, tombol biasa, riwayat aman;
   - hapus: ikon tempat sampah merah, tombol merah, "permanen".
   Wallet tujuan sudah terisi wallet pertama lain supaya tombol langsung bisa
   ditekan; pengguna tinggal mengganti bila perlu. */
export function ArchiveWallet({ wallet, others, count, onDone, onClose, closing = false }) {
  const [to, setTo] = useState(others[0]?.id ?? '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const balance = Number(wallet.balance)
  const mustMove = balance > 0
  const archive = walletFate(balance, count) === 'archive'
  const ready = !mustMove || !!to

  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])
  useEscape(onClose, { active: !busy && !closing, priority: 20 })

  const run = async () => {
    if (mustMove && !to) return setError('Pilih wallet tujuan untuk memindahkan saldo')
    setBusy(true)
    const { error } = archive
      ? await supabase.rpc('archive_wallet', { p_id: wallet.id, p_to: mustMove ? to : null })
      : await supabase.from('accounts').delete().eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(error.message)
    onDone(archive ? 'Wallet diarsipkan' : 'Wallet dihapus')
  }

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="aw-t" aria-describedby="aw-m"
         className={'fixed inset-0 z-[46] flex items-center justify-center scrim-dialog p-5 ' + (closing ? 'anim-fade-out' : 'anim-fade')}>
      <button type="button" aria-label="Tutup" onClick={busy || closing ? undefined : onClose}
              className="absolute inset-0 touch-none cursor-default" />
      <div className={'surface relative w-full max-w-sm rounded-[32px] border border-line bg-white p-6 overlay-flat ' + (closing ? 'anim-sheet-out' : 'anim-sheet')}>
        <span aria-hidden="true"
              className={'mx-auto grid h-14 w-14 place-items-center rounded-full '
                + (archive ? 'bg-[var(--chip)] text-brand-600' : 'bg-[var(--alert-bg)] text-neg')}>
          <Icon name={archive ? 'archive' : 'trash'} size={24} />
        </span>
        <h3 id="aw-t" className="m-0 mt-4 text-center text-[22px] font-extrabold tracking-tight">
          {archive ? `Arsipkan ${wallet.name}?` : `Hapus ${wallet.name} permanen?`}
        </h3>
        <p id="aw-m" className="mb-0 mt-2 text-center text-[15px] leading-snug text-muted">
          {archive
            ? 'Wallet disembunyikan dari daftar. Riwayat transaksi tetap aman dan bisa dipulihkan kapan saja.'
            : 'Wallet ini masih kosong dan bersaldo Rp 0. Kalau dihapus permanen, tidak bisa dikembalikan.'}
        </p>

        {mustMove && (
          <div className="mt-5">
            <label htmlFor="aw-to" className="mb-2 block text-[14px] font-bold text-muted">
              Pindahkan saldo {rupiah(balance)} ke
            </label>
            {others.length > 0 ? (
              <div className="soft-form">
                <select id="aw-to" className={input + ' !min-h-12 font-bold'} value={to} onChange={(e) => setTo(e.target.value)}>
                  {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            ) : (
              <p className="m-0 text-[14px] text-neg">Belum ada wallet lain untuk menampung saldo ini.</p>
            )}
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button type="button" className={pillBtn2 + ' min-w-0 flex-1'} onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className={(archive ? pillBtn : pillDanger) + ' min-w-0 flex-1'}
                  onClick={run} disabled={busy || !ready}>
            {busy ? 'Memproses…' : archive ? 'Arsipkan' : 'Hapus permanen'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* Isi lembar "Warna kartu" (docs/kartu-wallet.md, fase 3): memilih satu warna dari PALET untuk kartu wallet,
   atau "Otomatis" (mengikuti merek, lalu nama). Menyentuh satu warna langsung menyimpan. Wallet berkantong
   memakai warna induknya, jadi lembar ini hanya muncul di wallet utama. */
export function WarnaSheet({ wallet, onDone }) {
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const current = PALET.some((p) => p.key === wallet.warna) ? wallet.warna : null
  const auto = kartuWarna({ ...wallet, warna: null })

  const pick = async (key) => {
    if (busy) return
    if (key === current) return onDone(false)
    setBusy(true)
    const { error } = await supabase.from('accounts').update({ warna: key }).eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(/warna/i.test(error.message) ? 'Fitur ini belum aktif di server. Jalankan migrasi terbaru dulu.' : error.message)
    onDone(true)
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Warna kartu</h3>
      <p className="m-0 mt-1 text-[14px] text-muted">Warna kartu {wallet.name}. Otomatis mengikuti mereknya.</p>
      <button type="button" onClick={() => pick(null)} aria-pressed={current === null} disabled={busy}
              className="mt-4 flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card bg-[var(--inset)] px-4 text-left">
        <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full" style={{ background: auto.hex }} />
        <span className="min-w-0 flex-1 text-[16px] font-bold">Otomatis <span className="font-medium text-muted">{'\u00B7'} {auto.label}</span></span>
        {current === null && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
      </button>
      <div className="mt-4 grid grid-cols-5 gap-3">
        {PALET.map((p) => (
          <button key={p.key} type="button" onClick={() => pick(p.key)} aria-pressed={current === p.key} aria-label={p.label} disabled={busy}
                  className="grid aspect-square min-h-12 cursor-pointer place-items-center rounded-full text-white ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-brand-500"
                  style={{ background: p.hex }}>
            {current === p.key && <Icon name="check" size={20} />}
          </button>
        ))}
      </div>
    </div>
  )
}

/* Isi lembar "Desain kartu": memilih bentuk/tata letak kartu (bukan warna), atau "Otomatis"
   (bank klasik, e-wallet minimalis, tunai dompet). Menyentuh satu desain langsung menyimpan.
   Wallet berkantong memakai desain induknya, jadi lembar ini hanya muncul di wallet utama. */
const desainChip = (wallet, key) => {
  const tone = kartuWarna(wallet).hex
  return (
    <span aria-hidden="true" className="relative h-9 w-14 shrink-0 overflow-hidden rounded-[14px]" style={{ background: tone }}>
      <WalletDecor desain={key} gaya={kartuGaya(wallet)} small />
    </span>
  )
}

const DESAIN_LABEL = new Map(KARTU_DESAIN.map((d) => [d.key, d.label]))

/* Isi lembar "Jenis wallet": Bank, E-wallet, atau Paylater. Untuk wallet yang dibuat sebelum ada jenis
   Paylater (mis. "SPayLater" yang tercatat sebagai e-wallet): saldonya tidak berubah, hanya cara
   membacanya. Saldo minus tampil sebagai Tagihan dan tidak lagi ikut "saldo". Menyentuh satu jenis
   langsung menyimpan. */
const JENIS = [
  { key: 'bank', label: 'Bank', desc: 'Rekening dan kartu debit' },
  { key: 'ewallet', label: 'E-wallet', desc: 'Saldo aplikasi seperti GoPay atau OVO' },
  { key: 'paylater', label: 'Paylater', desc: 'Belanja dulu, bayar nanti. Pengeluaran menambah tagihan, bukan memotong saldo.' },
]

export function JenisSheet({ wallet, onDone }) {
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const pick = async (key) => {
    if (busy) return
    if (key === wallet.kind) return onDone(false)
    if (key === 'paylater') {
      const cek = bisaJadiPaylater(wallet)
      if (!cek.ok) return setError(cek.reason)
    }
    setBusy(true)
    const { error } = await supabase.from('accounts').update({ kind: key }).eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(key === 'paylater' && /kind|check/i.test(error.message) ? 'Jenis Paylater belum aktif di server. Jalankan migrasi terbaru dulu.' : error.message)
    onDone(true)
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Jenis wallet</h3>
      <p className="m-0 mt-1 text-[14px] text-muted">Jenis {wallet.name}. Transaksi dan saldonya tidak berubah.</p>
      <div className="mt-4 overflow-hidden rounded-card bg-[var(--inset)]">
        {JENIS.map((j) => (
          <button key={j.key} type="button" onClick={() => pick(j.key)} aria-pressed={wallet.kind === j.key} disabled={busy}
                  className="relative flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:left-4 [&:not(:first-child)]:before:right-4 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold leading-tight">{j.label}</span>
              <span className="block text-[13.5px] text-muted">{j.desc}</span>
            </span>
            {wallet.kind === j.key && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function DesainSheet({ wallet, onDone }) {
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const current = desainKunci(wallet.desain)
  const auto = kartuDesain({ ...wallet, desain: null })

  const pick = async (key) => {
    if (busy) return
    if (key === current) return onDone(false)
    setBusy(true)
    const { error } = await supabase.from('accounts').update({ desain: key }).eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(/desain/i.test(error.message) ? 'Fitur ini belum aktif di server. Jalankan migrasi terbaru dulu.' : error.message)
    onDone(true)
  }

  return (
    <div>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Desain kartu</h3>
      <p className="m-0 mt-1 text-[14px] text-muted">Bentuk kartu {wallet.name}. Warna dipilih terpisah.</p>
      <button type="button" onClick={() => pick(null)} aria-pressed={current === null} disabled={busy}
              className="mt-4 flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card bg-[var(--inset)] px-4 text-left">
        {desainChip(wallet, auto)}
        <span className="min-w-0 flex-1 text-[16px] font-bold">Otomatis <span className="font-medium text-muted">{'\u00B7'} {DESAIN_LABEL.get(auto)}</span></span>
        {current === null && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
      </button>
      <div className="mt-3 grid gap-2">
        {KARTU_DESAIN.map((d) => (
          <button key={d.key} type="button" onClick={() => pick(d.key)} aria-pressed={current === d.key} disabled={busy}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card bg-[var(--inset)] px-4 py-2 text-left">
            {desainChip(wallet, d.key)}
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold leading-tight">{d.label}</span>
              <span className="block text-[13px] leading-snug text-muted">{d.desc}</span>
            </span>
            {current === d.key && <Icon name="av-check-circle" size={20} className="shrink-0 text-brand-600" />}
          </button>
        ))}
      </div>
    </div>
  )
}

/* Isi lembar "4 digit terakhir" (docs/kartu-wallet.md): angka yang tampil di kartu wallet. Diisi sendiri oleh
   pengguna (aplikasi tidak punya akses ke bank), boleh angka rekening, angka kartu, atau 4 digit nomor HP
   untuk e-wallet. Hanya 4 digit yang disimpan. Kosong = dihapus dari kartu. */
export function KartuSheet({ wallet, onDone }) {
  const [v, setV] = useState(cleanAkhir(wallet.kartu_akhir))
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (v && v.length !== 4) return setError('Isi 4 digit, atau kosongkan')
    const next = v || null
    if (next === (cleanAkhir(wallet.kartu_akhir) || null)) return onDone(false)
    setBusy(true)
    const { error } = await supabase.from('accounts').update({ kartu_akhir: next }).eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(/kartu_akhir/i.test(error.message) ? 'Fitur ini belum aktif di server. Jalankan migrasi terbaru dulu.' : error.message)
    onDone(true)
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">4 digit terakhir</h3>
      <p className="m-0 mt-1 text-[14px] text-muted">
        Tampil di kartu {wallet.name}. Boleh 4 digit terakhir rekening, kartu, atau nomor HP. Hanya 4 digit yang disimpan.
      </p>
      <label htmlFor="kt-akhir" className="mb-2 mt-5 block text-[14px] font-bold text-muted">4 digit terakhir</label>
      <div className="soft-form">
        <AkhirField id="kt-akhir" value={v} onChange={setV} autoFocus
                    className={input + ' !min-h-12 font-bold tabular-nums tracking-widest'} />
      </div>
      <button className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan'}
      </button>
    </form>
  )
}

/* Isi lembar "Tagihan & limit" untuk wallet paylater (docs/peningkatan-kualitas.md, fase 2). Semua isian opsional:
   - tanggal cetak tagihan: belanja sesudahnya masuk tagihan bulan berikutnya;
   - tanggal jatuh tempo: mengaktifkan tagihan ini di prakiraan arus kas dan saran "tagihan jatuh tempo";
   - limit: hanya untuk menampilkan sisa limit, tidak membatasi pencatatan. */
export function TagihanSheet({ wallet, onDone }) {
  const [cetak, setCetak] = useState(wallet.tagihan_cetak ? String(wallet.tagihan_cetak) : '')
  const [tempo, setTempo] = useState(wallet.tagihan_tempo ? String(wallet.tagihan_tempo) : '')
  const [limit, setLimit] = useState(limitOf(wallet) > 0 ? String(limitOf(wallet)) : '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const digits = (v) => v.replace(/\D/g, '').slice(0, 2)

  const submit = async (e) => {
    e.preventDefault()
    if (cetak && dayOk(cetak) == null) return setError('Tanggal cetak harus 1 sampai 31')
    if (tempo && dayOk(tempo) == null) return setError('Tanggal jatuh tempo harus 1 sampai 31')
    const next = { tagihan_cetak: dayOk(cetak), tagihan_tempo: dayOk(tempo), limit_kredit: Number(limit) > 0 ? Number(limit) : null }
    const same = next.tagihan_cetak === (dayOk(wallet.tagihan_cetak) ?? null)
      && next.tagihan_tempo === (dayOk(wallet.tagihan_tempo) ?? null)
      && (next.limit_kredit ?? 0) === limitOf(wallet)
    if (same) return onDone(false)
    setBusy(true)
    const { error } = await supabase.from('accounts').update(next).eq('id', wallet.id)
    setBusy(false)
    if (error) return setError(/tagihan_|limit_kredit/i.test(error.message) ? 'Fitur ini belum aktif di server. Jalankan migrasi terbaru dulu.' : error.message)
    onDone(true)
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Tagihan & limit</h3>
      <p className="m-0 mt-1 text-[14px] text-muted">
        Isi jatuh tempo {wallet.name} supaya tagihan masuk prakiraan dan pengingat. Semua boleh dikosongkan.
      </p>
      <label htmlFor="tg-tempo" className="mb-2 mt-5 block text-[14px] font-bold text-muted">Tanggal jatuh tempo</label>
      <div className="soft-form">
        <input id="tg-tempo" value={tempo} onChange={(e) => setTempo(digits(e.target.value))} inputMode="numeric" autoComplete="off"
               placeholder="Mis. 15" className={input + ' !min-h-12 font-bold tabular-nums'} />
      </div>
      <label htmlFor="tg-cetak" className="mb-2 mt-4 block text-[14px] font-bold text-muted">Tanggal cetak tagihan</label>
      <div className="soft-form">
        <input id="tg-cetak" value={cetak} onChange={(e) => setCetak(digits(e.target.value))} inputMode="numeric" autoComplete="off"
               placeholder="Mis. 25" className={input + ' !min-h-12 font-bold tabular-nums'} />
      </div>
      <p className="m-0 mt-2 text-[13px] text-muted">Belanja sesudah tanggal cetak masuk tagihan bulan berikutnya.</p>
      <label htmlFor="tg-limit" className="mb-2 mt-4 block text-[14px] font-bold text-muted">Limit</label>
      <div className="soft-form">
        <MoneyInput id="tg-limit" value={limit} onChange={setLimit} />
      </div>
      <button className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan'}
      </button>
    </form>
  )
}

/* Isi lembar "Ganti nama" (wallet dan kategori): satu isian + satu tombol,
   di dalam `BottomSheet` yang sama dengan Opsi dan Sesuaikan saldo. Bukan
   halaman terpisah, jadi tidak ada geseran layar dan back mundur ke Opsi. */
export function RenameSheet({ title = 'Ganti nama', current, taken, table, id, onDone, compose = null, currentStored = current, cascade = null }) {
  const [name, setName] = useState(current)
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const [confirmed, setConfirmed] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Nama wajib diisi')
    if (n === current) return onDone(false)
    const stored = compose ? compose(n) : n
    if (!stored) return setError('Nama wajib diisi')
    if (stored.toLowerCase() !== currentStored.toLowerCase() && taken.some((x) => x.toLowerCase() === stored.toLowerCase()))
      return setError('Nama itu sudah dipakai')
    if (table === 'categories') {
      const others = taken.filter((x) => x !== current).map((x) => ({ id: x, kind: '', name: x }))
      const hit = findSimilar(others, '', stored)
      if (hit?.level === 'sama') return setError(`Sudah ada kategori “${hit.category.name}”`)
      if (hit && confirmed !== stored) {
        setConfirmed(stored)
        return setError(`Mirip dengan “${hit.category.name}”. Simpan sekali lagi bila memang beda.`)
      }
    }
    setBusy(true)
    const kids = cascade ? cascade(stored) : []
    /* Induk + kantongnya diganti sekaligus lewat satu fungsi database (atomik). Belum ada (migrasi belum jalan) = jalur lama. */
    if (table === 'accounts' && kids.length) {
      const atomik = await supabase.rpc('ganti_nama_induk', { p_id: id, p_name: stored, p_kantong: kids.map((k) => ({ id: k.id, name: k.name })) })
      if (!atomik.error) { setBusy(false); return onDone(true) }
      if (!rpcHilang(atomik.error)) { setBusy(false); return setError(atomik.error.message) }
    }
    const { error } = await supabase.from(table).update({ name: stored }).eq('id', id)
    if (error) { setBusy(false); return setError(error.message) }
    /* Induk diganti nama: kantongnya ikut supaya awalan namanya tetap sama ("BCA Utama · Liburan"). */
    for (const k of kids) {
      const r = await supabase.from('accounts').update({ name: k.name }).eq('id', k.id)
      if (r.error) { setBusy(false); return setError(`Nama diganti, tetapi kantong ${k.name} gagal diperbarui: ${r.error.message}`) }
    }
    setBusy(false)
    onDone(true)
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">{title}</h3>
      <label htmlFor="rn-name" className="mb-2 mt-5 block text-[14px] font-bold text-muted">Nama baru</label>
      <div className="soft-form">
        <input id="rn-name" className={input + ' !min-h-12 font-bold'} value={name}
               onChange={(e) => setName(e.target.value)} autoFocus autoComplete="off" />
      </div>
      <button className={pillBtn + ' mt-5 w-full !min-h-14 !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan'}
      </button>
    </form>
  )
}
