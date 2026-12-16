/* Tata letak Ringkasan yang bisa diatur pengguna (urutan, sembunyikan, ukuran,
   dan tumpukan). Semua murni — tanpa React — supaya bisa diuji di Node
   (`npm run test:ringkasan`). Dashboard hanya membaca hasil `plan()`/`toRows()`
   dan memanggil fungsi ubah di bawah ini.

   Bentuk tersimpan (per pengguna, di perangkat ini):
     { order: [id...], hidden: [id...], sizes: { id: nilai }, stacks: [[id...]...], tujuanId: string | null }
   `stacks` = tumpukan buatan pengguna: tiap tumpukan memuat >= 2 widget SEUKURAN (selebar baris atau setengah),
   berurutan menurut `order`, dan anggotanya selalu bersebelahan di `order` (lihat `gather`).
   `tujuanId` = tujuan tabungan pilihan pengguna untuk widget Tujuan (null = otomatis: yang paling dekat selesai).

   Kartu "Hari ini" (tagihan jatuh tempo, antrean offline) SENGAJA tidak ada di
   sini: itu yang perlu ditindak sekarang, jadi tidak boleh bisa disembunyikan. */

/* `sizes`: [nilai, label] — yang pertama bukan otomatis default, lihat `def`.
   `solo`: tidak boleh masuk tumpukan (Transaksi terbaru: dua kolom dan sangat tinggi). Widget lain boleh
   ditumpuk dengan widget lain yang selebar sama (setengah baris, atau selebar baris). */
const HALF_FULL = [['half', 'Kecil'], ['full', 'Lebar']]

export const WIDGETS = {
  siklus: { label: 'Siklus ini', desc: 'Sisa siklus dan arus kas' },
  /* Jatah harian: sisa anggaran dibagi hari sampai gajian. Selebar baris, tepat di bawah Siklus ini. */
  jatah: { label: 'Jatah harian', desc: 'Batas aman belanja per hari', def: 'full', after: 'siklus' },
  /* Saran: kartu kuning sendiri (dulu tab di Siklus ini). */
  saran: { label: 'Saran', desc: 'Saran keuangan siklus ini', def: 'full', sizes: [['full', 'Lebar'], ['half', 'Kecil']], after: 'jatah' },
  /* Catat cepat: pengeluaran yang sering diulang; ketuk membuka form Catat yang sudah terisi. */
  cepat: { label: 'Catat cepat', desc: 'Pengeluaran yang sering kamu ulang', def: 'full', after: 'saran' },
  /* Kartu chart: isinya hanya cincin anggaran, jadi tingginya pendek dan
     lebarnya setengah baris (`half`) — cukup satu kotak kecil. `after` hanya
     dipakai saat tata letak lama (tanpa kartu ini) dimigrasi: kartunya muncul
     di bawah Siklus ini, bukan di ujung halaman. */
  anggaran: { label: 'Anggaran', desc: 'Cincin pemakaian anggaran', def: 'half', sizes: HALF_FULL, after: 'cepat' },
  kekayaan: { label: 'Total Kekayaan', desc: 'Saldo, investasi, dan kekayaan bersih', def: 'full', sizes: [['full', 'Grafik'], ['compact', 'Ringkas']] },
  hutang: { label: 'Hutang & piutang', desc: 'Piutang dan hutang berjalan', def: 'half', sizes: HALF_FULL },
  tujuan: { label: 'Tujuan tabungan', desc: 'Progres target tabungan', def: 'half', sizes: HALF_FULL },
  bersama: { label: 'Tabungan bersama', desc: 'Bagianmu di tabungan bersama', def: 'half', sizes: HALF_FULL },
  /* Enam widget One UI tambahan (data di lib/finance/widgetData.js).
     Hanya yang berpasangan di mockup yang punya pilihan ukuran; yang selebar baris (Pengeluaran bulan
     ini, Rajin mencatat) tidak. Tiap `after` menyambung ke yang sebelumnya supaya pengguna lama
     melihatnya berurutan di atas Transaksi terbaru. */
  tagihan: { label: 'Tagihan mendatang', desc: 'Tagihan 14 hari ke depan', def: 'half', sizes: HALF_FULL, after: 'bersama' },
  kategori: { label: 'Kategori teratas', desc: 'Pengeluaran terbesar bulan ini', def: 'half', sizes: HALF_FULL, after: 'tagihan' },
  bulanan: { label: 'Pengeluaran bulan ini', desc: 'Dibanding bulan lalu', def: 'full', after: 'kategori' },
  minggu: { label: 'Minggu ini', desc: 'Pengeluaran Senin sampai Minggu', def: 'half', sizes: HALF_FULL, after: 'bulanan' },
  portofolio: { label: 'Investasi', desc: 'Nilai dan perubahan hari ini', def: 'half', sizes: HALF_FULL, after: 'minggu' },
  /* Tiga widget dari mockup "Ringkasan, widget usulan" (data di lib/finance/widgetData.js). */
  rasio: { label: 'Rasio menabung', desc: 'Persen pemasukan yang tersisa', def: 'half', sizes: HALF_FULL, after: 'portofolio' },
  langganan: { label: 'Langganan bulanan', desc: 'Total jadwal berulang bulanan', def: 'half', sizes: HALF_FULL, after: 'rasio' },
  boros: { label: 'Hari paling boros', desc: 'Hari dengan pengeluaran tertinggi', def: 'full', after: 'langganan' },
  catat: { label: 'Rajin mencatat', desc: 'Hari berturut-turut mencatat', def: 'full', after: 'boros' },
  terbaru: { label: 'Transaksi terbaru', desc: 'Catatan terakhir', def: '5', sizes: [['3', '3 baris'], ['5', '5 baris'], ['10', '10 baris']], solo: true },
}

/* Urutan bawaan gaya widget One UI: Anggaran + Hutang sebaris, Total Kekayaan di tengah,
   Tujuan + Tabungan bersama sebaris. Tata letak tersimpan tidak berubah: `sanitize` menjaga
   urutan pengguna dan hanya menyisipkan widget baru; id asing dibuang, jadi tidak perlu migrasi. */
export const DEFAULT_ORDER = ['siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'hutang', 'kekayaan', 'tujuan', 'bersama', 'tagihan', 'kategori', 'bulanan', 'minggu', 'portofolio', 'rasio', 'langganan', 'boros', 'catat', 'terbaru']

export const defaultLayout = () => ({ order: [...DEFAULT_ORDER], hidden: [], sizes: {}, stacks: [], tujuanId: null })

const known = (id) => Object.hasOwn(WIDGETS, id)
const validSize = (id, v) => !!WIDGETS[id]?.sizes?.some(([val]) => val === v)

/* ---- Tumpukan buatan pengguna ---- */

/* Lebar yang menentukan siapa boleh serumah: setengah baris atau selebar baris (ukuran lain, mis. Ringkas, tetap selebar baris). */
const widthOf = (layout, id) => (layout.sizes?.[id] ?? WIDGETS[id]?.def ?? null) === 'half' ? 'half' : 'full'

export const stackOf = (layout, id) => layout.stacks.find((g) => g.includes(id)) ?? null

/* Anggota tiap tumpukan dijaga bersebelahan di `order`, di posisi anggota paling awal. Dengan begitu
   satu tumpukan = satu satuan yang bergerak utuh (`unitsOf`). */
function gather(order, stacks) {
  let out = [...order]
  for (const ids of stacks) {
    const at = Math.min(...ids.map((id) => out.indexOf(id)))
    out = [...out.slice(0, at), ...ids, ...out.slice(at).filter((x) => !ids.includes(x))]
  }
  return out
}

/* Data dari penyimpanan tidak dipercaya: id asing, `solo`, duplikat, tersembunyi, dan anggota yang lebarnya
   beda dari anggota pertama dibuang; tumpukan yang tinggal < 2 anggota dibuang. */
function cleanStacks(layout, list) {
  const seen = new Set()
  const out = []
  for (const g of Array.isArray(list) ? list : []) {
    if (!Array.isArray(g)) continue
    const ids = []
    for (const id of g) {
      if (typeof id !== 'string' || !known(id) || WIDGETS[id].solo || seen.has(id) || ids.includes(id) || layout.hidden.includes(id)) continue
      ids.push(id)
    }
    if (ids.length === 0) continue
    const w = widthOf(layout, ids[0])
    const same = ids.filter((id) => widthOf(layout, id) === w)
    if (same.length < 2) continue
    same.forEach((id) => seen.add(id))
    out.push(same.sort((a, b) => layout.order.indexOf(a) - layout.order.indexOf(b)))
  }
  return out
}

/* Tata letak lama punya satu saklar `stack: true`: Siklus, Hutang, Tujuan yang seukuran ditumpuk otomatis.
   Diubah jadi tumpukan sungguhan supaya tampilan pengguna lama tidak berubah. */
function legacyStacks(layout) {
  const by = new Map()
  for (const id of layout.order) {
    if (!['siklus', 'hutang', 'tujuan'].includes(id) || layout.hidden.includes(id)) continue
    const w = widthOf(layout, id)
    by.set(w, [...(by.get(w) ?? []), id])
  }
  return [...by.values()].filter((ids) => ids.length >= 2)
}

/* Satuan di `order`: satu widget, atau satu tumpukan utuh. */
function unitsOf(layout) {
  const units = []
  const done = new Set()
  for (const id of layout.order) {
    if (done.has(id)) continue
    const g = stackOf(layout, id)
    const ids = g ?? [id]
    ids.forEach((x) => done.add(x))
    units.push({ ids })
  }
  return units
}

/* Data dari localStorage tidak dipercaya: id asing dibuang, duplikat dibuang,
   ukuran yang tak dikenal dibuang. Widget baru (ada di DEFAULT_ORDER tapi belum
   di data lama) ditambahkan supaya muncul setelah pembaruan aplikasi — di
   belakang `after`-nya bila widget itu menyebut satu (mis. kartu chart anggaran
   di bawah Siklus ini), selain itu di akhir. */
export function sanitize(raw) {
  const out = defaultLayout()
  if (!raw || typeof raw !== 'object') return out
  const order = []
  for (const id of Array.isArray(raw.order) ? raw.order : []) {
    if (known(id) && !order.includes(id)) order.push(id)
  }
  for (const id of DEFAULT_ORDER) {
    if (order.includes(id)) continue
    const at = order.indexOf(WIDGETS[id].after)
    if (at >= 0) order.splice(at + 1, 0, id)
    else order.push(id)
  }
  out.order = order
  out.hidden = [...new Set(Array.isArray(raw.hidden) ? raw.hidden.filter(known) : [])]
  if (raw.sizes && typeof raw.sizes === 'object') {
    for (const id of Object.keys(raw.sizes)) if (known(id) && validSize(id, raw.sizes[id])) out.sizes[id] = raw.sizes[id]
  }
  const stacks = Array.isArray(raw.stacks) ? raw.stacks : raw.stack === true ? legacyStacks(out) : []
  out.stacks = cleanStacks(out, stacks)
  out.order = gather(out.order, out.stacks)
  out.tujuanId = typeof raw.tujuanId === 'string' && raw.tujuanId && raw.tujuanId.length <= 64 ? raw.tujuanId : null
  return out
}

export const sizeOf = (layout, id) => layout.sizes?.[id] ?? WIDGETS[id]?.def ?? null

export const isDefault = (layout) => {
  const d = defaultLayout()
  return layout.stacks.length === 0
    && (layout.tujuanId ?? null) === null
    && layout.hidden.length === 0
    && layout.order.every((id, i) => id === d.order[i])
    && DEFAULT_ORDER.every((id) => sizeOf(layout, id) === (WIDGETS[id].def ?? null))
}

/* ---- Perubahan (selalu mengembalikan objek baru) ---- */

/* Geser satu langkah di antara satuan yang SEDANG ADA (`avail`: widget yang tampil, anggota tumpukan ikut).
   Satuan tanpa widget yang ada (tidak punya data / disembunyikan) dilewati, kalau tidak tombol naik/turun
   terasa mati karena tetangganya tidak kelihatan. Tumpukan bergerak utuh; yang ditukar hanya dua posisi. */
export function moveWidget(layout, id, dir, avail) {
  const units = unitsOf(layout)
  const shown = units.filter((u) => u.ids.some((x) => avail.has(x)))
  const at = shown.findIndex((u) => u.ids.includes(id))
  const to = at + (dir < 0 ? -1 : 1)
  if (at < 0 || to < 0 || to >= shown.length) return layout
  const a = units.indexOf(shown[at])
  const b = units.indexOf(shown[to])
  ;[units[a], units[b]] = [units[b], units[a]]
  return { ...layout, order: units.flatMap((u) => u.ids) }
}

/* Pindah langsung ke indeks `to` (hasil seret) di antara satuan yang SEDANG ADA. Satuan lain yang ada
   ikut bergeser satu slot; yang tidak ada (tidak punya data / disembunyikan) tetap di posisinya. */
export function moveTo(layout, id, to, avail) {
  const units = unitsOf(layout)
  const shown = units.filter((u) => u.ids.some((x) => avail.has(x)))
  const from = shown.findIndex((u) => u.ids.includes(id))
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= shown.length || to === from) return layout
  const next = [...shown]
  const [unit] = next.splice(from, 1)
  next.splice(to, 0, unit)
  let k = 0
  const merged = units.map((u) => (shown.includes(u) ? next[k++] : u))
  return { ...layout, order: merged.flatMap((u) => u.ids) }
}

/* Menyembunyikan widget juga mengeluarkannya dari tumpukannya. */
export function toggleHidden(layout, id) {
  if (!known(id)) return layout
  if (layout.hidden.includes(id)) return { ...layout, hidden: layout.hidden.filter((x) => x !== id) }
  return { ...leaveStack(layout, id), hidden: [...layout.hidden, id] }
}

/* Mengganti ukuran yang membuat lebar widget beda dari anggota tumpukannya mengeluarkannya dari tumpukan. */
export function setSize(layout, id, value) {
  if (!validSize(id, value)) return layout
  const next = { ...layout, sizes: { ...layout.sizes, [id]: value } }
  const g = stackOf(next, id)
  return g && g.some((x) => x !== id && widthOf(next, x) !== widthOf(next, id)) ? leaveStack(next, id) : next
}

/* Keluarkan satu widget dari tumpukannya; tumpukan yang tinggal satu anggota bubar. */
export function leaveStack(layout, id) {
  const g = stackOf(layout, id)
  if (!g) return layout
  const left = g.filter((x) => x !== id)
  const stacks = layout.stacks.flatMap((s) => (s !== g ? [s] : left.length >= 2 ? [left] : []))
  return { ...layout, stacks, order: gather(layout.order, stacks) }
}

/* Bubarkan seluruh tumpukan yang memuat `id`; anggotanya jadi kartu biasa, tetap bersebelahan. */
export const unstack = (layout, id) => {
  const g = stackOf(layout, id)
  return g ? { ...layout, stacks: layout.stacks.filter((s) => s !== g) } : layout
}

/* Widget yang boleh ditumpuk bersama `id` (atau ditambahkan ke tumpukan `id`): ada isinya, tidak
   disembunyikan, belum di tumpukan mana pun, bukan `solo`, dan selebar sama. Urut menurut halaman. */
export function stackCandidates(layout, id, avail) {
  if (!known(id) || WIDGETS[id].solo) return []
  const w = widthOf(layout, id)
  return layout.order.filter((x) => x !== id && avail.has(x) && !layout.hidden.includes(x)
    && !WIDGETS[x].solo && !stackOf(layout, x) && widthOf(layout, x) === w)
}

/* Tumpuk `id` dengan `others` (yang tidak memenuhi syarat diabaikan). Bila `id` sudah di sebuah tumpukan,
   `others` ditambahkan ke sana. Tumpukan menempati posisi anggotanya yang paling awal. */
export function stackWith(layout, id, others, avail) {
  const ok = new Set(stackCandidates(layout, id, avail))
  const add = others.filter((x) => ok.has(x))
  if (add.length === 0) return layout
  const own = stackOf(layout, id)
  const members = [...(own ?? [id]), ...add].sort((a, b) => layout.order.indexOf(a) - layout.order.indexOf(b))
  const stacks = own ? layout.stacks.map((s) => (s === own ? members : s)) : [...layout.stacks, members]
  return { ...layout, stacks, order: gather(layout.order, [members]) }
}

/* Tujuan yang ditampilkan widget Tujuan. `null`/kosong = otomatis. Id yang sudah tidak ada
   tidak dibersihkan di sini (sanitize tidak tahu daftar tujuan); `featuredGoals` mengabaikannya. */
export const setTujuan = (layout, id) => ({ ...layout, tujuanId: id ? String(id) : null })

/* ---- Rencana render ---- */

/* `avail`: Set id widget yang punya isi sekarang. Hasil:
   - `shown`: item yang digambar berurutan — { kind: 'widget', id, size } atau
     { kind: 'stack', id, ids, size } (`id` = anggota pertamanya yang terlihat, `size` = 'half' | 'full').
   - `hidden`: id yang disembunyikan pengguna (untuk baki "Disembunyikan").
   Tumpukan tampil juga di mode atur, sebagai satu kartu. Anggota yang tidak punya data tidak ikut tampil;
   bila yang tersisa satu, ia tampil sebagai kartu biasa. */
export function plan(layout, avail) {
  const visible = (id) => avail.has(id) && !layout.hidden.includes(id)
  const hidden = layout.order.filter((id) => avail.has(id) && layout.hidden.includes(id))
  const shown = []
  for (const unit of unitsOf(layout)) {
    const ids = unit.ids.filter(visible)
    if (ids.length >= 2) shown.push({ kind: 'stack', id: ids[0], ids, size: widthOf(layout, ids[0]) })
    else if (ids.length === 1) shown.push({ kind: 'widget', id: ids[0], size: sizeOf(layout, ids[0]) })
  }
  return { shown, hidden }
}

/* Dua item `half` berurutan (kartu atau tumpukan) berbagi satu baris; `half` yang sendirian (atau
   bertetangga dengan kartu penuh) tampil selebar baris. */
export function toRows(items) {
  const rows = []
  for (const it of items) {
    const half = (it.kind === 'widget' || it.kind === 'stack') && it.size === 'half'
    const last = rows[rows.length - 1]
    if (half && last && last.half && last.items.length === 1) last.items.push(it)
    else rows.push({ half, items: [it] })
  }
  return rows
}

/* ---- Tata letak desktop (lg ke atas): grid 12 kolom ---- */

/* Lebar tiap kartu di grid desktop. Ukuran di desktop tetap (pilihan ukuran pengguna di HP diabaikan) dan
   mengikuti ukuran bawaan widget: Kecil = 3 kolom (empat sebaris), Siklus ini = 8, Transaksi terbaru = 12
   (memuat daftar Wallet dan transaksi berdampingan), Total Kekayaan dan kartu lebar bawaan = 4. */
export function spanOf(it) {
  const ids = it.kind === 'stack' ? it.ids : [it.id]
  if (ids.includes('siklus')) return 8
  if (ids.includes('terbaru')) return 12
  if (ids.includes('kekayaan')) return 4
  return WIDGETS[ids[0]]?.def === 'half' ? 3 : 4
}

/* Himpunan indeks (urut, paling awal lebih dulu, maksimal 4) dari `spans` yang jumlahnya pas `cap`; null bila tak ada. */
function exactFill(spans, cap, from = 0, depth = 4) {
  if (cap === 0) return []
  if (depth === 0) return null
  for (let i = from; i < spans.length; i++) {
    if (spans[i] > cap) continue
    const rest = exactFill(spans, cap - spans[i], i + 1, depth - 1)
    if (rest) return [i, ...rest]
  }
  return null
}

/* Susun item (urutan layar) menjadi baris grid 12 kolom untuk desktop. Urutan pengguna tetap jadi acuan:
   tiap baris dimulai dari item berikutnya, lalu diisi item dalam `look` berikutnya yang pas menutup sisa kolom.
   - Siklus ini selalu disandingkan dengan Total Kekayaan bila keduanya tampil.
   - Item 8 kolom yang bersisa 4 kolom: sisanya jadi kolom samping, sampai dua kartu 4 kolom bertumpuk.
   - Item 8 kolom yang sendirian melebar jadi 12 kolom. Kartu kecil yang tersisa tidak ditarik melebar.
   Hasil: [{ items: [{ it, span }], side: [it] }] — `side` selalu 4 kolom, di kanan `items`. */
export function desktopRows(items, cols = 12, look = 8) {
  const left = items.map((it) => ({ it, span: spanOf(it) }))
  const rows = []
  while (left.length) {
    const first = left.shift()
    const row = { items: [first], side: [] }
    let cap = cols - first.span
    if (first.it.id === 'siklus') {
      const k = left.findIndex((x) => x.it.id === 'kekayaan')
      if (k >= 0 && left[k].span <= cap) { row.items.push(left.splice(k, 1)[0]); cap -= row.items[1].span }
    }
    if (cap === 4 && first.span === 8) {
      for (let k = 0; k < Math.min(look, left.length) && row.side.length < 2;) {
        if (left[k].span === 4 && left[k].it.id !== 'kekayaan') row.side.push(left.splice(k, 1)[0].it)
        else k += 1
      }
      if (row.side.length) cap = 0
    } else if (cap > 0) {
      const win = left.slice(0, look)
      const pick = exactFill(win.map((x) => x.span), cap)
      if (pick) {
        for (const i of [...pick].reverse()) row.items.splice(1, 0, left.splice(i, 1)[0])
        cap = 0
      } else {
        for (let k = 0; k < Math.min(look, left.length) && cap > 0;) {
          if (left[k].span <= cap) { cap -= left[k].span; row.items.push(left.splice(k, 1)[0]) } else k += 1
        }
      }
    }
    if (row.items.length === 1 && !row.side.length && first.span === 8) first.span = cols
    rows.push(row)
  }
  return rows
}

/* Titik sisip untuk seret-lepas di mode atur. Dihitung dari POSISI JARI, bukan dari widget yang
   tertimpa, jadi ruang kosong di samping kartu Kecil yang sendirian juga jadi tujuan yang sah.
   - `items`: item yang sedang tampil (urutan layar); `dragId`: yang diseret.
   - `pt`: { x, y } jari; `rects`: id -> { left, top, right, bottom } (semua kartu selain yang diseret);
     `bounds`: { left, right } lebar daftar.
   - Kartu Kecil yang dilepas di baris Kecil: masuk di kiri/kanan kartu (menurut sisi jari). Selain itu
     (kartu Lebar, atau baris Lebar): masuk di atas/bawah baris terdekat (menurut separuh tinggi baris).
   Hasil: { to, mark } atau null. `to` = indeks akhir di antara kartu lain (untuk `moveTo`);
   `mark` = kotak penanda di layar: { box, left, top, width, height } (`box` = ruang kosong, bukan garis). */
export function dropSlot(items, dragId, pt, rects, bounds, gap = 16) {
  const dragged = items.find((it) => it.id === dragId)
  const others = items.filter((it) => it.id !== dragId)
  if (!dragged || others.length === 0) return null
  const at = (it) => others.findIndex((o) => o.id === it.id)
  const rows = []
  for (const row of toRows(items)) {
    const rest = row.items.filter((it) => it.id !== dragId && rects[it.id])
    if (rest.length === 0) continue
    const rs = rest.map((it) => rects[it.id])
    rows.push({ half: row.half, rest, rs, top: Math.min(...rs.map((r) => r.top)), bottom: Math.max(...rs.map((r) => r.bottom)) })
  }
  if (rows.length === 0) return null
  const away = (r) => (pt.y < r.top ? r.top - pt.y : pt.y > r.bottom ? pt.y - r.bottom : 0)
  const row = rows.reduce((best, r) => (away(r) < away(best) ? r : best), rows[0])
  const bar = 4

  if (!(dragged.size === 'half' && row.half)) {
    const after = pt.y > (row.top + row.bottom) / 2
    return {
      to: after ? at(row.rest[row.rest.length - 1]) + 1 : at(row.rest[0]),
      mark: { box: false, left: bounds.left, top: (after ? row.bottom + gap / 2 : row.top - gap / 2) - bar / 2, width: bounds.right - bounds.left, height: bar },
    }
  }

  const k = row.rest.filter((it) => (rects[it.id].left + rects[it.id].right) / 2 < pt.x).length
  const to = at(row.rest[0]) + k
  const first = row.rs[0]
  const last = row.rs[row.rs.length - 1]
  const height = row.bottom - row.top
  if (row.rest.length === 1) {
    /* Kartu yang tersisa di kiri atau kanan? Sisi satunya kosong; masuk ke sisi kosong = kotak putus-putus. */
    const emptyRight = (first.left + first.right) / 2 < (bounds.left + bounds.right) / 2
    if ((k === 1) === emptyRight) {
      return {
        to,
        mark: emptyRight
          ? { box: true, left: first.right + gap, top: row.top, width: bounds.right - first.right - gap, height }
          : { box: true, left: bounds.left, top: row.top, width: first.left - gap - bounds.left, height },
      }
    }
  }
  const x = k === 0 ? first.left - gap / 2 : k === row.rest.length ? last.right + gap / 2 : (row.rs[k - 1].right + row.rs[k].left) / 2
  return { to, mark: { box: false, left: x - bar / 2, top: row.top, width: bar, height } }
}

/* Pasangan sebaris di mode atur: id -> id tetangganya (hanya dua kartu Kecil berdampingan). */
export function pairMap(items) {
  const map = {}
  for (const row of toRows(items)) {
    if (row.items.length === 2) {
      map[row.items[0].id] = row.items[1].id
      map[row.items[1].id] = row.items[0].id
    }
  }
  return map
}

/* ---- Penyimpanan (per pengguna, per perangkat) ---- */

const keyFor = (uid) => `avara:ringkasan:${uid}`

export function readLayout(uid, storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage.getItem(keyFor(uid)) || 'null')) } catch { return defaultLayout() }
}

export function writeLayout(uid, layout, storage = globalThis.localStorage) {
  try {
    /* Tata letak bawaan tidak disimpan: pengguna yang pernah mengatur lalu
       "Atur ulang" kembali mengikuti bawaan versi aplikasi berikutnya. */
    if (isDefault(layout)) storage.removeItem(keyFor(uid))
    else storage.setItem(keyFor(uid), JSON.stringify(layout))
  } catch { /* penyimpanan penuh atau diblokir */ }
}
