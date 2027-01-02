/* Layar menu Perjalanan: daftar, detail, pilih transaksi, dan form. Semua murni tampilan;
   data dan penyimpanan ada di TripPanel. */
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import KelolaHead, { KLABEL, KCARD, KROW } from '../layout/KelolaHead'
import { card, input, label, pillBtn, pillBtn2 } from '../../lib/view/ui'
import { rupiah } from '../../lib/util/format'
import { KELILING, cincin, fase, ikonKategori, labelHari, lamaHari, perHari } from '../../lib/finance/perjalananLihat'

export const CATS = ['Transportasi', 'Makanan', 'Penginapan', 'Tiket', 'Belanja', 'Lainnya']
const TINT_TRIP = ['accent', 'orange', 'teal', 'purple', 'pink', 'blue']
const tgl = (s) => new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const rentang = (t) => (t.start === t.end ? tgl(t.start) : `${tgl(t.start)} – ${tgl(t.end)}`)

/* Ilustrasi bawaan bila foto tujuan belum ada: matahari dan dua lapis gunung. */
function Pemandangan() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 390 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="250" fill="#cfe0ff" />
      <circle cx="304" cy="76" r="34" fill="#ffd34d" />
      <path d="M0 195 109 95 203 180 273 125 390 200V250H0Z" fill="#6f93ea" />
      <path d="M0 225 78 155 164 220 242 175 390 230V250H0Z" fill="#2f5bd0" />
    </svg>
  )
}

function Banner({ trip, className = 'h-[230px]', children }) {
  return (
    <div className={'relative overflow-hidden rounded-card text-white ' + className}>
      <Pemandangan />
      {trip.photo && <img src={trip.photo.url} alt={trip.destination} className="absolute inset-0 h-full w-full object-cover"
                          onError={(e) => { e.currentTarget.style.display = 'none' }} />}
      <div className="absolute inset-0 bg-gradient-to-t from-[rgba(20,26,46,.86)] via-[rgba(20,26,46,.3)] to-transparent" />
      <div className="relative flex h-full flex-col justify-end p-4">{children}</div>
    </div>
  )
}

function Bar({ pct, lebih }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[rgba(255,255,255,.3)]">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: lebih ? '#ff8a80' : '#ffd34d' }} />
    </div>
  )
}

export function TripList({ trips, bagian, hitung, today, onOpen, onNew, onBack, msg }) {
  const { utama, lainnya, riwayat } = bagian
  const baris = (t, i) => {
    const total = hitung(t).total
    return (
      <button key={t.id} type="button" className={KROW + ' w-full cursor-pointer text-left'} onClick={() => onOpen(t.id)}>
        <IconTile soft icon="plane" tint={TINT_TRIP[i % TINT_TRIP.length]} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold">{t.name}</div>
          <div className="truncate text-[12.5px] text-muted">{t.destination} · {lamaHari(t)} hari · {rentang(t)}</div>
        </div>
        <div className="shrink-0 text-[14px] font-extrabold tabular-nums">{rupiah(total)}</div>
      </button>
    )
  }
  if (!trips.length) {
    return (
      <section className="mt-5">
        {onBack && <KelolaHead title="Perjalanan" onBack={onBack} />}
        <div className={card + ' text-center' + (onBack ? ' mt-4' : '')}>
          <IconTile icon="plane" tint="accent" size={64} className="mx-auto" />
          <h2 className="m-0 mt-4 text-[20px] font-extrabold">Belum ada perjalanan</h2>
          <p className="mb-0 mt-1.5 text-[14px] text-muted">Atur budget liburan dan kelompokkan pengeluarannya tanpa mengubah catatan utama.</p>
          <button type="button" className={pillBtn + ' mt-5 w-full !min-h-12'} onClick={onNew}>Mulai perjalanan</button>
        </div>
      </section>
    )
  }
  const f = utama && fase(utama, today)
  const s = utama && hitung(utama)
  const c = utama && cincin(s.total, utama.budget)
  return (
    <section className="mt-4">
      {onBack && <KelolaHead title="Perjalanan" onBack={onBack} />}
      {utama && (
        <button type="button" onClick={() => onOpen(utama.id)} className="block w-full cursor-pointer text-left" aria-label={`Buka ${utama.name}`}>
          <Banner trip={utama} className="h-[270px]">
            <span className="mb-2 inline-block w-fit rounded-full bg-white px-3 py-1 text-[12px] font-extrabold text-brand-600">{f.label}</span>
            <div className="text-[22px] font-extrabold leading-tight">{utama.name}</div>
            <div className="text-[13.5px]">{utama.destination} · {rentang(utama)}</div>
            {c.ada && (
              <div className="mt-3">
                <div className="mb-1.5 flex justify-between text-[13px] font-semibold"><span>{rupiah(s.total)} terpakai</span><span>{c.pct}% dari {rupiah(Number(utama.budget))}</span></div>
                <Bar pct={c.pct} lebih={c.lebih} />
              </div>
            )}
          </Banner>
        </button>
      )}
      {lainnya.length > 0 && (<><div className={KLABEL}>Perjalanan lainnya</div><div className={KCARD}>{lainnya.map(baris)}</div></>)}
      {riwayat.length > 0 && (<><div className={KLABEL}>Riwayat perjalanan</div><div className={KCARD}>{riwayat.map(baris)}</div></>)}
      <button type="button" className={pillBtn + ' mt-5 w-full !min-h-12'} onClick={onNew}>
        <Icon name="plus" size={16} /> Mulai perjalanan
      </button>
      {msg && <p role="alert" className="mt-3 text-[13px] font-bold text-neg">{msg}</p>}

    </section>
  )
}

export function TripDetail({ trip, stats, photoBusy, today, onBack, onEdit, onPick, onToggleDone, onRekap, msg }) {
  const c = cincin(stats.total, trip.budget)
  const f = fase(trip, today)
  const cats = Object.entries(stats.categories).sort((a, b) => b[1] - a[1])
  const selesai = trip.status === 'done'
  return (
    <section>
      <KelolaHead title="Detail perjalanan" onBack={onBack} right={<button type="button" className={pillBtn2 + ' !min-h-11'} onClick={onEdit}>Ubah</button>} />
      <div className="mt-4">
        <Banner trip={trip}>
          <span className="mb-2 inline-block w-fit rounded-full bg-white px-3 py-1 text-[12px] font-extrabold text-brand-600">{f.label}</span>
          <div className="text-[24px] font-extrabold leading-tight">{trip.name}</div>
          <div className="text-[13.5px]">{trip.destination} · {rentang(trip)} · {lamaHari(trip)} hari</div>
        </Banner>
        {trip.photo
          ? <a className="mt-1.5 block text-[11.5px] text-muted underline" href={trip.photo.source} target="_blank" rel="noreferrer">Foto: {trip.photo.author} · {trip.photo.license} · Wikimedia Commons</a>
          : <p className="mb-0 mt-1.5 text-[11.5px] text-muted">{photoBusy ? 'Mencari foto tujuan…' : 'Ilustrasi bawaan perjalanan'}</p>}
      </div>

      <div className={card + ' mt-3 flex items-center gap-4'}>
        <svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label={c.ada ? `${c.pct} persen budget terpakai` : 'Budget belum diatur'} className="shrink-0">
          <circle cx="52" cy="52" r="42" fill="none" stroke="var(--line, #e8ecf5)" strokeWidth="11" />
          {c.ada && <circle cx="52" cy="52" r="42" fill="none" stroke={c.lebih ? 'var(--neg, #d93a3a)' : 'var(--brand-500, #2f5bd0)'} strokeWidth="11" strokeLinecap="round"
                            strokeDasharray={`${c.dash} ${KELILING}`} transform="rotate(-90 52 52)" />}
          <text x="52" y="58" textAnchor="middle" fontSize="20" fontWeight="800" fill="currentColor">{c.ada ? `${c.pct}%` : '–'}</text>
        </svg>
        <div className="min-w-0">
          <div className="text-[12px] font-semibold text-muted">Total pengeluaran</div>
          <div className="text-[24px] font-extrabold tabular-nums">{rupiah(stats.total)}</div>
          <div className="mt-1 text-[13px] text-muted">
            {!c.ada ? 'Budget belum diatur' : c.lebih ? <>Lewat budget <b className="text-neg">{rupiah(-c.sisa)}</b></> : <>Sisa budget <b className="text-pos">{rupiah(c.sisa)}</b></>}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {[['Tanggunganmu', stats.personal], ['Rata-rata per hari', stats.rataHari]].map(([l, v]) => (
          <div key={l} className={card + ' !p-4'}><div className="text-[12px] font-semibold text-muted">{l}</div><div className="mt-1 text-[17px] font-extrabold tabular-nums">{rupiah(v)}</div></div>
        ))}
      </div>

      <div className={card + ' mt-3'}>
        <div className="mb-3.5 text-[15px] font-extrabold">Habis untuk apa</div>
        {cats.length === 0 && <p className="m-0 text-[13.5px] text-muted">Belum ada pengeluaran yang dipilih. Pilih dari catatan Riwayat lewat tombol Transaksi.</p>}
        <div className="flex flex-col gap-3.5">
          {cats.map(([nama, n]) => {
            const [icon, tint] = ikonKategori(nama)
            const p = stats.total ? Math.round((n / stats.total) * 100) : 0
            return (
              <div key={nama} className="flex items-center gap-3">
                <IconTile soft icon={icon} tint={tint} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[13.5px] font-bold"><span>{nama} · {p}%</span><span className="tabular-nums">{rupiah(n)}</span></div>
                  <div className="mt-1.5 h-[7px] overflow-hidden rounded-full bg-[var(--chip)]"><div className="h-full rounded-full bg-brand-500" style={{ width: `${p}%` }} /></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex gap-2.5">
        <button type="button" className={pillBtn2 + ' flex-1 !min-h-12'} onClick={onPick}>Transaksi ({Object.keys(trip.links || {}).length})</button>
        <button type="button" className={pillBtn + ' flex-[1.4] !min-h-12'} onClick={onToggleDone}>{selesai ? 'Aktifkan lagi' : 'Selesaikan perjalanan'}</button>
      </div>
      {selesai && <button type="button" className={pillBtn2 + ' mt-2.5 w-full !min-h-12'} onClick={onRekap}>Lihat rekap perjalanan</button>}
      {msg && <p role="alert" className="mt-3 text-[13px] font-bold text-neg">{msg}</p>}
    </section>
  )
}

export function TripPicker({ trip, eligible, stats, onToggle, onChange, onBack }) {
  const grup = perHari(eligible)
  const n = Object.keys(trip.links || {}).length
  return (
    <section>
      <KelolaHead title="Pilih transaksi" onBack={onBack} />
      <div className={card + ' mt-4 flex items-center gap-3 !p-4'}>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-muted">{n} dipilih · {trip.name}</div>
          <div className="text-[19px] font-extrabold tabular-nums">{rupiah(stats.total)}</div>
        </div>
        <button type="button" className={pillBtn + ' !min-h-11 shrink-0 !px-5'} onClick={onBack}>Selesai</button>
      </div>
      <p className="mb-0 mt-3 text-[12.5px] leading-snug text-muted">Centang transaksi yang sudah ada di Riwayat. Total tidak dicatat dua kali; kategori dan tanggungan hanya berlaku untuk perjalanan ini.</p>
      {grup.map(({ tanggal, list }) => (
        <div key={tanggal}>
          <div className={KLABEL}>{labelHari(tanggal)}</div>
          <div className="flex flex-col gap-2">
            {list.map((tx) => {
              const link = trip.links?.[tx.id]
              return (
                <div key={tx.id} className={card + ' !p-3.5 ' + (link ? 'ring-2 ring-brand-500' : '')}>
                  <label className="flex cursor-pointer items-center gap-3">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--brand-500,#2f5bd0)]" checked={!!link} onChange={() => onToggle(tx)} />
                    <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold">{tx.note || tx.description || tx.occurred_on}</span>
                    <span className="shrink-0 text-[14px] font-extrabold tabular-nums">{rupiah(tx.amount)}</span>
                  </label>
                  {link && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <select aria-label="Kategori perjalanan" className={input} value={link.category} onChange={(e) => onChange(tx, { category: e.target.value })}>
                        {CATS.map((c) => <option key={c}>{c}</option>)}
                      </select>
                      <label className="text-[12px] font-semibold text-muted">Tanggunganmu (Rp)
                        <input aria-label="Tanggunganmu" className={input} type="number" min="0" max={tx.amount} value={link.share} onChange={(e) => onChange(tx, { share: e.target.value })} />
                      </label>
                      <button type="button" className={pillBtn2 + ' col-span-2 !min-h-11'}
                              onClick={() => onChange(tx, { share: Number(link.share) === Number(tx.amount) ? String(Math.round(Number(tx.amount) / 2)) : String(tx.amount) })}>
                        Bagi dua / bayar sendiri
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
      {!eligible.length && <p className="mt-5 text-center text-[14px] text-muted">Belum ada pengeluaran pada tanggal perjalanan.</p>}
    </section>
  )
}

export function TripForm({ form, setForm, onSubmit, onCancel, msg }) {
  const fields = [['name', 'Nama perjalanan', 'text'], ['destination', 'Tujuan, mis. Alun-alun Malang', 'text'],
    ['start', 'Tanggal berangkat', 'date'], ['end', 'Tanggal pulang', 'date'], ['budget', 'Budget (Rp), boleh dikosongkan', 'number']]
  return (
    <section>
      <KelolaHead title={form.id ? 'Ubah perjalanan' : 'Perjalanan baru'} onBack={onCancel} />
      <form onSubmit={onSubmit} className={card + ' mt-4'}>
        {fields.map(([k, l, type]) => (
          <label key={k} className="block">
            <span className={label}>{l}</span>
            <input className={input} type={type} min={type === 'number' ? 0 : undefined} value={form[k]} required={k !== 'budget'}
                   onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
        {msg && <p role="alert" className="mb-0 mt-3 text-[13px] font-bold text-neg">{msg}</p>}
        <button type="submit" className={pillBtn + ' mt-5 w-full !min-h-12'}>Simpan perjalanan</button>
      </form>
    </section>
  )
}
