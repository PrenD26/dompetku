/* Kerangka muat halaman Bersama.
   Dulu saat `!loaded` halaman hanya berisi satu baris "Memuat..." (≈20 px), lalu hero
   120 px + dua tombol + kepala seksi + kartu muncul mendadak — halaman melompat dan
   kesannya "tiba-tiba". Sekarang kerangka memakai padding, radius, dan tinggi baris
   yang SAMA dengan markup aslinya, jadi isi yang datang tidak menggeser apa pun.

   Tulang memakai token `--skel` (bukan warna langsung) supaya ikut mode gelap, dan
   denyutnya dimatikan saat `prefers-reduced-motion` (pengguna yang minta tanpa gerak).
   Jangan ganti ke `bg-*` lain: `--chip2` aksen 5% praktis tak terlihat di atas kartu putih. */

const bone = 'rounded-full bg-[var(--skel)] animate-pulse motion-reduce:animate-none'

/* Satu kartu grup. `withTarget` meniru kartu yang punya target (bar progres + satu baris
   keterangan) — di data nyata kedua bentuk ini bercampur, jadi kerangka juga bercampur
   supaya tinggi totalnya mendekati hasil akhir, bukan menebak satu bentuk saja. */
function GroupCardSkeleton({ withTarget = false }) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className={bone + ' h-9 w-9 shrink-0 rounded-xl'} />
        <div className={bone + ' h-4 min-w-0 flex-1'} />
        <div className={bone + ' h-4 w-11 shrink-0 rounded-full'} />
        <div className={bone + ' h-4 w-4 shrink-0'} />
      </div>

      <div className="mt-2 flex min-w-0 items-center gap-2">
        <div className="flex shrink-0 -space-x-1.5">
          <div className={bone + ' h-[22px] w-[22px] shrink-0 rounded-full'} />
          <div className={bone + ' h-[22px] w-[22px] shrink-0 rounded-full'} />
          <div className={bone + ' h-[22px] w-[22px] shrink-0 rounded-full'} />
        </div>
        <div className={bone + ' h-3 w-16 shrink-0'} />
        <div className={bone + ' ml-auto h-[14px] w-20 shrink-0'} />
      </div>

      {withTarget && (
        <div className="mt-3">
          <div className={bone + ' h-1.5 w-full'} />
          <div className={bone + ' mt-1.5 h-4 w-2/3'} />
        </div>
      )}
    </div>
  )
}

/* Kerangka daftar penuh (hero → aksi → kepala seksi → kartu). Dipakai `Bersama.jsx`
   saat data pertama belum siap. */
export function ListSkeleton() {
  return (
    <div className="mt-5" role="status" aria-busy="true">
      <span className="sr-only">Memuat tabungan bersama…</span>

      <section className="relative overflow-hidden rounded-card border border-line bg-white p-5">
        <div className="pointer-events-none absolute inset-0 hero-wash" />
        <div className="relative">
          <div className={bone + ' h-4 w-24 rounded'} />
          <div className={bone + ' mt-1.5 h-[38px] w-[62%] rounded-xl'} />
          <div className={bone + ' mt-1 h-4 w-[45%]'} />
        </div>
      </section>

      <div className="mt-3 flex gap-2">
        <div className={bone + ' h-10 flex-1 rounded-2xl'} />
        <div className={bone + ' h-10 flex-1 rounded-2xl'} />
      </div>

      <div className="mb-2 mt-6 flex items-baseline justify-between gap-2">
        <div className={bone + ' h-4 w-24'} />
        <div className={bone + ' h-3 w-16'} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <GroupCardSkeleton withTarget />
        <GroupCardSkeleton />
      </div>
    </div>
  )
}

/* Tiga baris riwayat setinggi `GroupTxRow` (ikon 40 px + dua baris teks, `py-3`).
   Dipakai di detail tabungan selagi `group_transactions` grup itu masih dimuat, supaya
   riwayat grup sebelumnya tidak sempat tampil dan "Belum ada catatan." tidak berkedip. */
export function TxSkeleton({ rows = 3 }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Memuat riwayat…</span>
      {/* Label hari ikut dijadikan tulang: di markup asli tiap kelompok hari diawali
          label 12 px dengan jarak `mt-3`, jadi tanpa ini riwayat turun ±10 px saat data tiba. */}
      <div className="mt-3">
        <div className={bone + ' h-3 w-24'} />
      </div>
      <div className="[&>*:first-child]:border-t-0">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex w-full items-center justify-between gap-3 border-t border-line py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className={bone + ' h-10 w-10 shrink-0 rounded-2xl'} />
              <div className="min-w-0">
                <div className={bone + ' h-[18px] w-[9rem]'} />
                <div className={'mt-1 ' + bone + ' h-3 w-[5.5rem]'} />
              </div>
            </div>
            <div className={bone + ' h-[18px] w-20 shrink-0'} />
          </div>
        ))}
      </div>
    </div>
  )
}
