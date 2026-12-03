/* Pemetaan posisi jari/mouse ke indeks titik grafik.
   Dipisah dari komponen supaya bisa diuji tanpa browser: `x` adalah jarak dari
   tepi kiri grafik, `width` lebar yang terlihat, `count` jumlah titik. Hasilnya
   selalu indeks yang valid, dan `null` kalau grafiknya belum bisa dipetakan
   (lebar nol atau belum ada titik). */
export function pickIndex(x, width, count) {
  if (!(count > 0) || !(width > 0) || !Number.isFinite(x)) return null
  const t = Math.min(Math.max(x / width, 0), 1)
  return Math.round(t * (count - 1))
}

const monthOfDay = (day) => String(day ?? '').slice(0, 7) + '-01'

/* Satu titik per bulan untuk garis nilai portofolio di hero Investasi.
   `rows` = snapshot harian `{ day, val }`; `live` = titik bulan berjalan
   `{ day, val }` (angka hidup, bukan snapshot tengah malam). Snapshot terakhir
   di tiap bulan yang menang. Bulan nol SEBELUM investasi pertama dibuang supaya
   garis tidak rata di dasar selama berbulan-bulan, TAPI satu bulan nol terakhir
   tepat sebelum bulan pertama yang bernilai disisakan: tanpa titik itu garis
   hanya punya satu ujung dan komponennya hilang (kasus "portofolio baru diisi
   bulan ini" - Oktober 0, November terisi). Nol di tengah tetap digambar karena
   itu artinya portofolio memang kosong saat itu. */
export function monthSeries(rows = [], live = null) {
  const byMonth = new Map()
  const put = (day, val) => {
    if (!day) return
    const month = monthOfDay(day)
    byMonth.set(month, { month, day, val: Number(val || 0) })
  }
  const sorted = [...rows].filter((r) => r?.day).sort((a, b) => a.day.localeCompare(b.day))
  for (const r of sorted) put(r.day, r.val)
  if (live?.day) put(live.day, live.val)
  const out = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month))
  const first = out.findIndex((r) => r.val > 0)
  return first > 0 ? out.slice(first - 1) : out
}

/* Cadangan per HARI untuk hero Investasi selama riwayat bulanan belum mencapai
   dua bulan. `rows` = snapshot harian, `live` = angka hidup hari ini yang
   MENGGANTI snapshot hari yang sama (bukan ditambah) supaya tidak ada dua titik
   bertanggal identik. `days` = jumlah titik terakhir yang dipakai; 30 sama
   dengan perilaku lama. */
export function daySeries(rows = [], live = null, days = 30) {
  const byDay = new Map()
  const put = (day, val) => {
    if (!day) return
    byDay.set(day, { day, val: Number(val || 0) })
  }
  for (const r of rows) put(r?.day, r?.val)
  if (live?.day) put(live.day, live.val)
  const out = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
  return out.slice(-Math.max(2, days))
}
