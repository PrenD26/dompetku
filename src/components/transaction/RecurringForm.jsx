import { useRef, useState } from 'react'
import { useViewLayer } from '../../lib/view/history'
import { supabase } from '../../lib/data/supabase'
import { FREQS, FREQ_KEYS, alignDue, cadenceOf, firstDue, perLabel } from '../../lib/finance/recurring'
import { rupiah } from '../../lib/util/format'

import { pillBtn } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import { Switch } from '../ui/Controls'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { CatTile, KCARD, KROW, useEmbedded } from '../layout/KelolaHead'
import { Sheet } from '../ui/PanelParts'
import WalletMark from '../wallet/WalletMark'
import OneHeader from '../layout/OneHeader'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

/* Gaya One UI: nominal besar di atas, keterangan di kartu sendiri, lalu kartu baris (jenis, wallet, kategori,
   frekuensi, tanggal), sakelar, dan tombol simpan kapsul. Tombol hapus (`onDelete`) ada di kepala.

   Frekuensi (fase 3): bulanan memakai "Tiap tanggal" seperti semula; mingguan, dua mingguan, kuartalan, dan tahunan
   memakai satu tanggal jatuh tempo (hari dalam pekan atau bulan dan tanggalnya ikut tanggal itu). `draft` mengisi
   jadwal BARU dari tawaran (mis. gaji dari riwayat) tanpa menjadikannya "edit". */
const circle = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-[var(--surface)] text-ink'
const SCROLL = 'max-h-[min(55vh,24rem)] overflow-y-auto overscroll-contain'
const val = 'flex min-w-0 max-w-[55%] items-center gap-1 text-[15px] text-muted'
/* Baris pengaturan: ikon garis polos 20 px (tanpa ubin berwarna), tinggi 56 px, nilai di kanan. */
const ROW = ' !min-h-[56px] !gap-3.5 !py-2'
const ICO = 'shrink-0 text-muted'
const DEL = circle + ' !text-neg'
const CARD = KCARD + ' mt-3'

const Search = ({ value, onChange }) => (
  <label className="mb-3 flex min-h-11 items-center gap-2 rounded-full bg-[var(--inset)] px-4">
    <Icon name="search" size={15} className="shrink-0 text-muted" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Cari" aria-label="Cari"
           className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none" />
  </label>
)
const Empty = () => <p className="px-4 py-6 text-center text-[13px] text-muted">Tidak ada yang cocok.</p>
const has = (name, q) => String(name ?? '').toLowerCase().includes(q.trim().toLowerCase())

export default function RecurringForm({ item, draft = null, accounts, categories, onSaved, onBack, onClose, onDelete = null, bare = false }) {
  const embedded = useEmbedded()
  const src = item ?? draft
  const known = (id) => accounts.some((a) => a.id === id)
  const [kind, setKind] = useState(src?.kind ?? 'pengeluaran')
  const [accountId, setAccountId] = useState(
    (src?.account_id && known(src.account_id) ? src.account_id : null)
      ?? (accounts.find((a) => a.kind === 'tunai') ?? accounts[0])?.id ?? ''
  )
  const [categoryId, setCategoryId] = useState(src?.category_id ?? '')
  const [amount, setAmount] = useState(src ? String(src.amount) : '')
  const [note, setNote] = useState(src?.note ?? '')
  const [day, setDay] = useState(String(src?.day_of_month ?? new Date().getDate()))
  const [freq, setFreq] = useState(cadenceOf(src ?? {}).freq)
  /* Kelipatan tidak punya isian di form; jadwal yang sudah punya kelipatan tidak diubah diam-diam. */
  const interval = cadenceOf(src ?? {}).interval
  const [start, setStart] = useState(() => src?.next_due ?? new Date().toLocaleDateString('en-CA'))
  const [mode, setMode] = useState(src?.mode ?? 'ingatkan')
  const [active, setActive] = useState(item?.active ?? true)
  const [sheet, setSheet] = useState(null)
  const [q, setQ] = useState('')
  const openSheet = (k) => { setQ(''); setSheet(k) }
  const pickExit = useRef(null)
  /* Back saat pemilih terbuka menutup pemilihnya saja lewat animasi keluarnya. */
  useViewLayer(!!sheet, () => (pickExit.current ? pickExit.current() : setSheet(null)), 'pilih')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const cats = kategoriPilihan(categories, kind)
  const account = accounts.find((a) => a.id === accountId)
  const category = categories.find((c) => c.id === categoryId)
  const edit = !!item
  const monthly = freq === 'bulanan'
  const spec = { freq, interval }
  const pickKind = (k) => { if (k === kind) return; setKind(k); setCategoryId(''); setError('') }

  const submit = async (e) => {
    e.preventDefault()
    if (!Number(amount)) return setError('Nominal harus lebih dari 0')
    if (!accountId) return setError('Pilih wallet')
    const d = monthly ? Number(day) : Number(String(start).slice(8, 10))
    if (monthly && !(d >= 1 && d <= 31)) return setError('Tanggal harus 1 sampai 31')
    if (!monthly && !start) return setError('Pilih tanggal jatuh tempo')
    /* Jatuh tempo dihitung ulang hanya bila jadwalnya berubah; menyunting nominal atau wallet tidak menggeser
       jadwal yang sedang berjalan (termasuk yang terlambat dan menunggu dikonfirmasi). */
    const unchanged = item
      && cadenceOf(item).freq === freq && cadenceOf(item).interval === interval
      && (monthly ? item.day_of_month === d : item.next_due === start)
    const nextDue = unchanged
      ? item.next_due
      : monthly ? firstDue(d) : alignDue(start, { ...spec, day_of_month: d })
    const payload = {
      kind,
      account_id: accountId,
      category_id: categoryId || null,
      amount: Number(amount),
      note: note.trim() || null,
      day_of_month: d,
      /* Klien lama / migrasi belum jalan: bulanan tidak mengirim kolom baru, jadi tetap bisa disimpan. */
      ...(freq === 'bulanan' && interval === 1 && !(item && 'freq' in item) ? {} : { freq, interval }),
      mode,
      ...(item ? { active } : {}),
      next_due: nextDue,
    }
    setBusy(true)
    const { error } = item
      ? await supabase.from('recurring').update(payload).eq('id', item.id)
      : await supabase.from('recurring').insert(payload)
    setBusy(false)
    if (error) {
      const missing = /freq|interval|column/i.test(error.message) && !/duplicate|violates/i.test(error.message)
      return setError(missing ? 'Jalankan migrasi terbaru dulu untuk frekuensi selain bulanan.' : error.message)
    }
    onSaved()
  }

  const hapus = onDelete && (
    <button type="button" className={DEL} onClick={onDelete} aria-label="Hapus jadwal">
      <Icon name="trash" size={16} />
    </button>
  )

  return (
    <>
      <form onSubmit={submit}>
        {bare ? null : embedded ? (
          <KelolaHead title={edit ? 'Edit jadwal' : 'Tambah jadwal'} onBack={onBack} right={hapus} />
        ) : (
          <OneHeader title={edit ? 'Edit jadwal' : 'Tambah jadwal'} onBack={onBack} backLabel="Kembali ke daftar"
                     right={(
                       <div className="flex gap-2">
                       {hapus}
                       <button type="button" className={circle + ' !text-muted'} onClick={onClose} aria-label="Tutup">
                         <Icon name="x" size={15} />
                       </button>
                       </div>
                     )} />
        )}

        <div className="px-1 pb-2 pt-5 text-center">
          <label htmlFor="rec-amount" className="sr-only">Nominal {perLabel(spec).toLowerCase()}</label>
          <MoneyInput id="rec-amount" bare xl big center value={amount} tone={kind === 'pemasukan' ? 'text-pos' : 'text-neg'}
                      onChange={(v) => { setAmount(v); setError('') }} />
          <p className="mb-0 mt-1 text-[12.5px] text-muted">{perLabel(spec)} · perkiraan, bisa dikoreksi saat dicatat</p>
        </div>

        <label htmlFor="rec-note" className={CARD + ' block px-4 py-3'}>
          <span className="block text-[12.5px] text-muted">Keterangan</span>
          <input id="rec-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internet rumah"
                 className="w-full bg-transparent p-0 text-[16px] font-bold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
        </label>

        <div className={CARD}>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => pickKind(kind === 'pengeluaran' ? 'pemasukan' : 'pengeluaran')}
                  aria-label={`Jenis: ${kind}. Ketuk untuk mengganti`}>
            <Icon name="swap" size={18} className={ICO} />
            <span className="min-w-0 flex-1 text-[15px] font-medium">Jenis</span>
            <span className={'text-[15px] font-bold capitalize ' + (kind === 'pemasukan' ? 'text-pos' : 'text-neg')}>{kind}</span>
          </button>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => openSheet('wallet')}>
            <Icon name="wallet" size={18} className={ICO} />
            <span className="min-w-0 flex-1 text-[15px] font-medium">Wallet</span>
            <span className={val}>
              <span className={'truncate ' + (account ? '' : 'opacity-70')}>{account ? walletLabel(account, accounts) : 'Pilih'}</span>
              <Icon name="chevron-right" size={16} className="shrink-0 opacity-70" />
            </span>
          </button>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => openSheet('category')}>
            <Icon name="tag" size={18} className={ICO} />
            <span className="min-w-0 flex-1 text-[15px] font-medium">Kategori</span>
            <span className={val}>
              <span className="truncate">{category?.name ?? 'Tanpa kategori'}</span>
              <Icon name="chevron-right" size={16} className="shrink-0 opacity-70" />
            </span>
          </button>
          <button type="button" className={KROW + ROW + ' cursor-pointer'} onClick={() => openSheet('freq')}>
            <Icon name="repeat" size={18} className={ICO} />
            <span className="min-w-0 flex-1 text-[15px] font-medium">Frekuensi</span>
            <span className={val}>
              <span className="truncate">{FREQS[freq].label}</span>
              <Icon name="chevron-right" size={16} className="shrink-0 opacity-70" />
            </span>
          </button>
          {monthly ? (
            <label className={KROW + ROW}>
              <Icon name="calendar" size={18} className={ICO} />
              <span className="min-w-0 flex-1 text-[15px] font-medium">Tiap tanggal</span>
              <input inputMode="numeric" value={day} aria-label="Tanggal tiap bulan"
                     onChange={(e) => { setDay(e.target.value.replace(/\D/g, '').slice(0, 2)); setError('') }}
                     className="w-12 rounded-xl bg-[var(--chip)] px-2 py-1.5 text-center text-[15px] font-bold text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400" />
            </label>
          ) : (
            <div className={KROW + ROW}>
              <Icon name="calendar" size={18} className={ICO} />
              <div className="min-w-0 flex-1">
                <DateField bare short label={edit ? 'Jatuh tempo berikutnya' : 'Jatuh tempo pertama'} title="Jatuh tempo"
                           value={start} onChange={(v) => { setStart(v); setError('') }} />
              </div>
            </div>
          )}
        </div>

        <div className={CARD}>
          <div className={KROW + ' !min-h-[64px] !gap-3.5 !py-2.5'}>
            <Icon name="bolt" size={18} className={ICO} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Catat otomatis</span>
              <span className="block text-[12.5px] leading-snug text-muted">
                {mode === 'otomatis' ? 'Gagal bila saldo wallet tidak cukup.' : 'Mati: kamu diingatkan dulu dan bisa koreksi nominal.'}
              </span>
            </span>
            <Switch checked={mode === 'otomatis'} onChange={() => setMode((m) => (m === 'otomatis' ? 'ingatkan' : 'otomatis'))}
                    label="Catat otomatis" />
          </div>
        </div>
        {edit && (
          <div className={CARD}>
            <div className={KROW + ' !min-h-[64px] !gap-3.5 !py-2.5'}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">Aktif</span>
                <span className="block text-[12.5px] leading-snug text-muted">Matikan untuk jeda tanpa menghapus.</span>
              </span>
              <Switch checked={active} onChange={() => setActive((v) => !v)} label="Jadwal aktif" />
            </div>
          </div>
        )}
        {monthly && Number(day) > 28 && (
          <p className="mx-2 mt-2 text-[12.5px] text-muted">Di bulan yang lebih pendek, jadwal jatuh di tanggal terakhir bulan itu.</p>
        )}
        {!monthly && Number(String(start).slice(8, 10)) > 28 && (freq === 'kuartalan' || freq === 'tahunan') && (
          <p className="mx-2 mt-2 text-[12.5px] text-muted">Di bulan yang lebih pendek, jadwal jatuh di tanggal terakhir bulan itu.</p>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-neg">{error}</p>}

        <button className={pillBtn + ' mt-5 w-full !min-h-[54px] text-base'} disabled={busy}>
          {busy ? 'Menyimpan...' : edit ? 'Simpan perubahan' : 'Simpan jadwal'}
        </button>
      </form>

      {sheet === 'freq' && (
        <Sheet float title="Frekuensi" above={bare} onClose={() => setSheet(null)} exitRef={pickExit}>
          {(close) => (
            <div className={'rounded-card bg-[var(--inset)] ' + SCROLL}>
              {FREQ_KEYS.map((k) => (
                <button key={k} type="button" className={KROW + ' cursor-pointer'} aria-pressed={freq === k}
                        onClick={() => { setFreq(k); setError(''); close() }}>
                  <span className="min-w-0 flex-1 text-[16px] font-semibold">{FREQS[k].label}</span>
                  {freq === k && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
                </button>
              ))}
            </div>
          )}
        </Sheet>
      )}

      {sheet === 'wallet' && (
        <Sheet float title="Wallet" above={bare} onClose={() => setSheet(null)} exitRef={pickExit}>
          {(close) => (
            <>
              {accounts.length > 6 && <Search value={q} onChange={setQ} />}
              <div className={'rounded-card bg-[var(--inset)] ' + SCROLL}>
                {orderByInduk(accounts).filter((a) => has(walletLabel(a, accounts), q)).map((a) => (
                  <button key={a.id} type="button" className={KROW + ' cursor-pointer'}
                          onClick={() => { setAccountId(a.id); setError(''); close() }}>
                    <WalletMark name={a.name} kind={a.kind} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{walletLabel(a, accounts)}</span>
                      {a.balance != null && <span className="block text-[13px] text-muted">{rupiah(a.balance)}</span>}
                    </span>
                    {accountId === a.id && <Icon name="check" size={18} className="shrink-0 text-brand-600" />}
                  </button>
                ))}
                {!accounts.some((a) => has(walletLabel(a, accounts), q)) && <Empty />}
              </div>
            </>
          )}
        </Sheet>
      )}

      {sheet === 'category' && (
        <Sheet float title={`Kategori ${kind}`} above={bare} onClose={() => setSheet(null)} exitRef={pickExit}>
          {(close) => (
            <>
              {cats.length > 8 && <Search value={q} onChange={setQ} />}
              <div className={'grid grid-cols-3 gap-2 rounded-card bg-[var(--inset)] p-2 ' + SCROLL}>
                {[{ id: '', name: 'Tanpa kategori', icon: 'ban' }, ...cats.filter((c) => has(c.name, q))]
                  .filter((c) => c.id || !q.trim())
                  .map((c) => {
                    const on = categoryId === c.id
                    return (
                      <button key={c.id || 'none'} type="button" aria-pressed={on}
                              className={'flex min-h-[88px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl px-1.5 py-2.5 '
                                + (on ? 'bg-[var(--chip)] ring-2 ring-brand-500' : '')}
                              onClick={() => { setCategoryId(c.id); setError(''); close() }}>
                        {c.id
                          ? <CatTile name={c.name} icon={c.icon} size={44} />
                          : <IconTile icon="ban" tint="slate" size={44} />}
                        <span className={'w-full truncate text-center text-[12.5px] font-semibold ' + (c.id ? '' : 'text-muted')}>{c.name}</span>
                      </button>
                    )
                  })}
                {q.trim() && !cats.some((c) => has(c.name, q)) && <div className="col-span-3"><Empty /></div>}
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
