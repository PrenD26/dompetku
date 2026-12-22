import { input } from '../../lib/view/ui'

/* `bare`: tampilan baris One UI (tanpa kotak border), dipakai di dalam kartu
   berbaris seperti form Tujuan tabungan. `id` menyambung ke <label>.
   `large` (hanya dengan `bare`): angka besar 26 px untuk kolom Jumlah utama.
   `hero` (hanya dengan `bare`): angka 44 px extrabold, sama dengan angka di lembar pelunasan.
   `xl` (hanya dengan `bare`): angka 38 px (berat 600) untuk kolom Total beli di form investasi.
   `big` (bersama `bare`, `xl`, `center`): angka 46 px extrabold untuk form anggaran dan jadwal.
   `tone` (hanya dengan `bare`): kelas warna angka, bawaannya `text-ink` (mis. merah/hijau di form jadwal).
   `center` (hanya dengan `bare`): angka di tengah, lebar kolom mengikuti panjang angkanya.
   `autoFocus` (hanya dengan `bare`): kolom langsung aktif, untuk lembar kecil yang isinya cuma satu angka. */
export default function MoneyInput({ value, onChange, placeholder = '0', id, bare = false, large = false, xl = false, hero = false, tone = 'text-ink', center = false, big = false, autoFocus = false }) {
  const shown = value ? new Intl.NumberFormat('id-ID').format(Number(value)) : ''
  const change = (e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 13))
  if (bare) {
    return (
      <div className={'flex items-baseline ' + (hero ? 'gap-2' : 'gap-1.5') + (center ? ' justify-center' : '')}>
        <span className={hero
          ? 'text-[44px] font-extrabold leading-[1.1] tracking-tight ' + (value ? 'text-ink' : 'text-muted')
          : (xl ? 'text-[20px] font-medium' : large ? 'text-[22px] font-bold' : 'text-[17px] font-semibold') + ' text-muted'}>Rp</span>
        {/* `hero`: ukuran lewat style karena aturan global `input { font-size: max(16px, 1em) }`
            (tanpa layer) mengalahkan kelas Tailwind `text-[44px]` sehingga angka tetap 16 px. */}
        <input id={id} inputMode="numeric" value={shown} placeholder={placeholder} onChange={change} autoFocus={autoFocus}
               style={{
                 ...(center ? { width: `${Math.max(shown.length, placeholder.length)}ch`, maxWidth: '100%' } : null),
                 ...(hero ? { fontSize: 'calc(44px * var(--fs, 1))' } : null),
                 ...(big ? { fontSize: 'calc(46px * var(--fs, 1))', fontWeight: 800 } : null),
               }}
               className={(center ? '' : 'w-full ') + 'bg-transparent p-0 ' + tone + (hero ? ' placeholder:font-extrabold' : ' placeholder:font-medium') + ' placeholder:text-muted focus:outline-none '
                 + (hero ? 'text-[44px] font-extrabold leading-[1.1] tracking-tight tabular-nums' : xl ? 'text-[38px] font-semibold leading-tight tracking-tight tabular-nums' : large ? 'text-[26px] font-extrabold tabular-nums' : 'text-[17px] font-semibold')} />
      </div>
    )
  }
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
      <input
        id={id}
        className={input + ' pl-10'}
        inputMode="numeric"
        value={shown}
        placeholder={placeholder}
        onChange={change}
      />
    </div>
  )
}