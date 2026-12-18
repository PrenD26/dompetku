/* Logika murni untuk pemilih ikon kategori (tanpa React, bisa diuji di Node).

   Tiga hal di sini:
   1. `ICON_GROUPS` + `POPULAR_ICONS` — pengelompokan chip di lembar "Pilih ikon".
      Daftar ikon sendiri (kunci + label) tetap milik `CATEGORY_ICONS` di
      Icon.jsx; file ini hanya mengatur urutan dan penyaringannya, jadi ikon baru
      yang ditambahkan di sana otomatis muncul (di grup "Lainnya").
   2. `pickIcons` — saring daftar menurut grup dan kata kunci pencarian.
   3. `suggestIcons` — saran ikon dari NAMA kategori yang sedang diketik
      ("Hobi" → palet, kamera, gamepad, musik, buku). */

/* Urutan "Semua": ikon yang paling sering dipakai dulu, sisanya menyusul
   sesuai urutan `CATEGORY_ICONS`. */
export const POPULAR_ICONS = [
  'utensils', 'mug-hot', 'cart-shopping', 'bag-shopping', 'gas-pump', 'car',
  'house', 'lightbulb', 'mobile-screen', 'repeat', 'palette', 'camera',
  'gamepad', 'music', 'headphones', 'book', 'graduation-cap', 'heart-pulse',
  'gift', 'tag', 'receipt', 'briefcase', 'wallet', 'money-bill-wave',
]

export const ICON_GROUPS = [
  { key: 'makan', label: 'Makan', keys: ['utensils', 'bowl-food', 'mug-hot', 'bubble-tea', 'pizza-slice', 'burger', 'bread-slice', 'ice-cream', 'apple-whole', 'cake-candles'] },
  { key: 'belanja', label: 'Belanja', keys: ['cart-shopping', 'bag-shopping', 'shirt', 'store', 'box', 'tag', 'gem', 'scissors', 'plug', 'couch', 'lipstick', 'glasses', 'watch'] },
  { key: 'transport', label: 'Transport', keys: ['car', 'car-side', 'motorcycle', 'bus', 'train', 'plane', 'ship', 'bicycle', 'taxi', 'square-parking', 'road', 'helmet', 'gas-pump', 'wrench'] },
  { key: 'rumah', label: 'Rumah', keys: ['house', 'building', 'lightbulb', 'droplet', 'bolt', 'fire', 'bed', 'key', 'file-invoice-dollar', 'receipt', 'mobile-screen', 'wifi', 'laptop', 'snowflake', 'laundry', 'broom', 'skillet', 'pot-plant', 'warehouse'] },
  { key: 'kesehatan', label: 'Kesehatan', keys: ['heart-pulse', 'stethoscope', 'pills', 'hospital', 'tooth', 'spa', 'brain', 'first-aid', 'dumbbell'] },
  { key: 'belajar', label: 'Belajar', keys: ['graduation-cap', 'school', 'book', 'pen', 'clipboard', 'microphone', 'freelance'] },
  { key: 'hiburan', label: 'Hiburan', keys: ['clapperboard', 'gamepad', 'music', 'headphones', 'ticket', 'palette', 'camera', 'repeat', 'festival', 'tv', 'futbol', 'swimming', 'badminton', 'tent', 'umbrella-beach', 'suitcase-rolling'] },
  { key: 'keluarga', label: 'Keluarga', keys: ['people-group', 'heart', 'child', 'children', 'baby', 'elderly', 'paw', 'gift', 'wedding', 'handshake', 'circle-dollar-to-slot', 'mosque', 'church', 'temple-hindu', 'temple-buddhist'] },
  { key: 'pemasukan', label: 'Pemasukan', keys: ['briefcase', 'sack-dollar', 'hand-holding-dollar', 'money-bill-wave', 'percent', 'chart-line', 'gold', 'bitcoin', 'refund'] },
  { key: 'uang', label: 'Uang', keys: ['money-bill-transfer', 'send-money', 'coins', 'piggy-bank', 'landmark', 'building-columns', 'wallet', 'shield-halved', 'scale-balanced', 'dice'] },
]

export const GROUP_ALL = 'semua'
export const GROUP_OTHER = 'lainnya'

/* Chip di atas kisi: Semua, grup bernama, lalu Lainnya (sisa yang tidak
   masuk grup mana pun). */
export const ICON_CHIPS = [
  { key: GROUP_ALL, label: 'Semua' },
  ...ICON_GROUPS.map(({ key, label }) => ({ key, label })),
  { key: GROUP_OTHER, label: 'Lainnya' },
]

const grouped = new Set(ICON_GROUPS.flatMap((g) => g.keys))

/* `CATEGORY_ICONS` memuat satu kunci dua kali (mis. `wrench`); React butuh key
   unik di kisi, jadi daftar dibersihkan dulu. */
export function uniqueIcons(items) {
  const seen = new Set()
  return items.filter((it) => (seen.has(it.key) ? false : seen.add(it.key)))
}

const norm = (s) => String(s ?? '').trim().toLowerCase()

/* items: [{ key, label }] (= CATEGORY_ICONS). Mengembalikan ikon yang tampil di
   kisi.
   - Ada kata kunci: cari di SEMUA ikon (grup diabaikan, supaya mengetik "mobil"
     tidak buntu hanya karena chip "Makan" sedang aktif). Semua kata harus
     cocok dengan label, kunci, atau nama grupnya.
   - Tanpa kata kunci: menurut grup. */
export function pickIcons(items, { group = GROUP_ALL, query = '' } = {}) {
  const all = uniqueIcons(items)
  const q = norm(query)

  if (q) {
    const words = q.split(/\s+/)
    const groupsOf = (key) => ICON_GROUPS.filter((g) => g.keys.includes(key)).map((g) => g.label)
    return all.filter((it) => {
      const hay = norm([it.label, it.key.replace(/-/g, ' '), ...groupsOf(it.key)].join(' '))
      return words.every((w) => hay.includes(w))
    })
  }

  if (group === GROUP_ALL) {
    const rank = new Map(POPULAR_ICONS.map((k, i) => [k, i]))
    const head = all.filter((it) => rank.has(it.key)).sort((a, b) => rank.get(a.key) - rank.get(b.key))
    return [...head, ...all.filter((it) => !rank.has(it.key))]
  }
  if (group === GROUP_OTHER) return all.filter((it) => !grouped.has(it.key))

  const g = ICON_GROUPS.find((x) => x.key === group)
  if (!g) return all
  const byKey = new Map(all.map((it) => [it.key, it]))
  return g.keys.map((k) => byKey.get(k)).filter(Boolean)
}

/* Kata kunci nama → ikon. Urutan ikon dalam satu aturan = urutan saran.
   Kata ≤ 3 huruf harus sama persis dengan satu kata di nama ("air" tidak
   boleh cocok dengan "airline"); kata lebih panjang cukup menjadi awalan
   ("makan" cocok dengan "makanan"). */
export const NAME_RULES = [
  /* Aturan khusus (kata lebih spesifik) di depan supaya ikon barunya jadi saran pertama. */
  [['parkir'], ['square-parking', 'car', 'road', 'taxi', 'gas-pump']],
  [['tol', 'toll'], ['road', 'car', 'square-parking', 'gas-pump', 'bus']],
  [['taksi', 'taxi'], ['taxi', 'car', 'bus', 'road', 'motorcycle']],
  [['helm', 'aksesori', 'aksesoris'], ['helmet', 'motorcycle', 'car', 'wrench', 'bag-shopping']],
  [['laundry', 'binatu', 'cuci'], ['laundry', 'broom', 'shirt', 'droplet', 'house']],
  [['kebersihan', 'bersih', 'sabun', 'deterjen'], ['broom', 'laundry', 'droplet', 'house', 'box']],
  [['ac', 'kipas', 'pendingin'], ['snowflake', 'bolt', 'plug', 'lightbulb', 'house']],
  [['wifi', 'internet', 'indihome', 'biznet'], ['wifi', 'laptop', 'mobile-screen', 'file-invoice-dollar', 'house']],
  [['taman', 'tanaman'], ['pot-plant', 'seedling', 'leaf', 'tree', 'house']],
  [['peralatan', 'panci', 'wajan'], ['skillet', 'house', 'couch', 'box', 'store']],
  [['perabot', 'furnitur', 'furniture', 'sofa', 'kasur', 'lemari'], ['couch', 'bed', 'house', 'box', 'store']],
  [['elektronik', 'gadget', 'tv', 'televisi', 'charger', 'kabel'], ['plug', 'tv', 'laptop', 'mobile-screen', 'headphones']],
  [['kosmetik', 'makeup', 'lipstik', 'bedak', 'parfum'], ['lipstick', 'spa', 'gem', 'bag-shopping', 'tag']],
  [['salon', 'spa', 'pijat', 'massage', 'skincare'], ['spa', 'scissors', 'lipstick', 'heart-pulse', 'gem']],
  [['kacamata', 'optik', 'softlens', 'lensa'], ['glasses', 'stethoscope', 'heart-pulse', 'store', 'tag']],
  [['jam', 'arloji', 'smartwatch'], ['watch', 'gem', 'tag', 'mobile-screen', 'store']],
  [['gigi', 'dokter gigi', 'behel'], ['tooth', 'stethoscope', 'hospital', 'pills', 'heart-pulse']],
  [['psikolog', 'psikiater', 'terapi', 'konseling', 'mental'], ['brain', 'heart-pulse', 'stethoscope', 'people-group', 'spa']],
  [['bpjs', 'jkn'], ['first-aid', 'shield-halved', 'heart-pulse', 'file-invoice-dollar', 'hospital']],
  [['atk', 'alat tulis', 'fotokopi', 'print', 'cetak'], ['pen', 'book', 'box', 'store', 'laptop']],
  [['freelance', 'lepas', 'remote'], ['freelance', 'laptop', 'briefcase', 'money-bill-wave', 'clipboard']],
  [['proyek', 'project', 'klien'], ['clipboard', 'laptop', 'briefcase', 'freelance', 'money-bill-wave']],
  [['webinar', 'workshop', 'pelatihan', 'konferensi'], ['microphone', 'graduation-cap', 'people-group', 'ticket', 'book']],
  [['futsal', 'bola', 'sepakbola', 'soccer'], ['futbol', 'dumbbell', 'ticket', 'heart-pulse', 'gamepad']],
  [['renang', 'kolam'], ['swimming', 'dumbbell', 'umbrella-beach', 'heart-pulse', 'ticket']],
  [['badminton', 'bulutangkis', 'raket', 'tenis'], ['badminton', 'dumbbell', 'futbol', 'heart-pulse', 'ticket']],
  [['camping', 'kemah', 'outdoor', 'hiking', 'gunung', 'mendaki'], ['tent', 'tree', 'umbrella-beach', 'suitcase-rolling', 'bicycle']],
  [['konser', 'festival', 'event'], ['festival', 'ticket', 'music', 'headphones', 'people-group']],
  [['pacar', 'pasangan', 'istri', 'suami', 'kencan', 'anniversary'], ['heart', 'gift', 'cake-candles', 'utensils', 'ticket']],
  [['lansia', 'kakek', 'nenek', 'mertua', 'orang tua'], ['elderly', 'people-group', 'house', 'gift', 'money-bill-transfer']],
  [['nikah', 'pernikahan', 'wedding', 'resepsi', 'mahar', 'lamaran', 'hajatan', 'kondangan'], ['wedding', 'gift', 'cake-candles', 'people-group', 'heart']],
  [['masjid', 'mushola', 'musala', 'tarawih'], ['mosque', 'circle-dollar-to-slot', 'handshake', 'book', 'people-group']],
  [['gereja', 'misa', 'kristen'], ['church', 'circle-dollar-to-slot', 'handshake', 'gift', 'people-group']],
  [['pura', 'banten', 'odalan'], ['temple-hindu', 'circle-dollar-to-slot', 'handshake', 'gift', 'people-group']],
  [['vihara', 'klenteng', 'waisak'], ['temple-buddhist', 'circle-dollar-to-slot', 'handshake', 'gift', 'people-group']],
  [['haji', 'umroh', 'umrah'], ['mosque', 'plane', 'suitcase-rolling', 'sack-dollar', 'piggy-bank']],
  [['arisan', 'undian', 'lotre'], ['dice', 'people-group', 'coins', 'piggy-bank', 'gift']],
  [['emas', 'antam', 'logam'], ['gold', 'coins', 'chart-line', 'piggy-bank', 'gem']],
  [['kripto', 'crypto', 'bitcoin', 'btc'], ['bitcoin', 'chart-line', 'coins', 'percent', 'landmark']],
  [['refund', 'retur', 'reimburse', 'pengembalian'], ['refund', 'money-bill-transfer', 'receipt', 'wallet', 'money-bill-wave']],
  [['kirim uang', 'transfer uang'], ['send-money', 'money-bill-transfer', 'people-group', 'wallet', 'handshake']],
  [['buah', 'sayur', 'sayuran', 'sembako'], ['apple-whole', 'cart-shopping', 'store', 'utensils', 'bowl-food']],
  [['es krim', 'eskrim', 'gelato'], ['ice-cream', 'cake-candles', 'pizza-slice', 'mug-hot', 'bowl-food']],
  [['sarapan', 'breakfast', 'roti', 'bakery'], ['bread-slice', 'utensils', 'mug-hot', 'cake-candles', 'bowl-food']],
  [['boba', 'jus', 'smoothie', 'milkshake'], ['bubble-tea', 'mug-hot', 'utensils', 'ice-cream', 'cake-candles']],
  /* Aturan umum. */
  [['hobi', 'hobby', 'koleksi'], ['palette', 'camera', 'gamepad', 'music', 'book']],
  [['makan', 'resto', 'restoran', 'kuliner', 'jajan', 'warung', 'catering', 'katering'], ['utensils', 'bowl-food', 'burger', 'pizza-slice', 'mug-hot']],
  [['kopi', 'minum', 'cafe', 'kafe', 'boba', 'teh'], ['mug-hot', 'utensils', 'cake-candles', 'pizza-slice', 'bowl-food']],
  [['snack', 'camilan', 'kue', 'roti', 'dessert'], ['pizza-slice', 'cake-candles', 'burger', 'mug-hot', 'bowl-food']],
  [['bensin', 'bbm', 'pertamax', 'pertalite', 'solar'], ['gas-pump', 'car', 'motorcycle', 'car-side', 'wrench']],
  [['transport', 'transportasi', 'ojek', 'ojol', 'grab', 'gojek', 'angkot', 'tol', 'parkir', 'taksi', 'taxi'], ['car', 'bus', 'motorcycle', 'train', 'gas-pump']],
  [['kereta', 'krl', 'mrt', 'lrt', 'busway', 'transjakarta'], ['train', 'bus', 'car', 'motorcycle', 'bicycle']],
  [['servis', 'service', 'bengkel', 'perbaikan', 'renovasi', 'tukang'], ['wrench', 'car-side', 'motorcycle', 'house', 'key']],
  [['langganan', 'subscription', 'netflix', 'spotify', 'youtube', 'streaming', 'premium'], ['repeat', 'clapperboard', 'music', 'mobile-screen', 'headphones']],
  [['listrik', 'pln', 'token'], ['lightbulb', 'bolt', 'house', 'file-invoice-dollar', 'receipt']],
  [['air', 'pdam', 'galon'], ['droplet', 'house', 'file-invoice-dollar', 'receipt', 'lightbulb']],
  [['gas', 'lpg', 'elpiji'], ['fire', 'house', 'gas-pump', 'file-invoice-dollar', 'receipt']],
  [['internet', 'wifi', 'indihome', 'pulsa', 'kuota', 'hp', 'telepon'], ['mobile-screen', 'laptop', 'bolt', 'receipt', 'file-invoice-dollar']],
  [['kos', 'kost', 'kontrakan', 'sewa', 'rumah', 'apartemen', 'kpr', 'ipl'], ['house', 'key', 'building', 'bed', 'file-invoice-dollar']],
  [['tagihan', 'bayar', 'cicilan', 'angsuran'], ['file-invoice-dollar', 'receipt', 'hand-holding-dollar', 'wallet', 'scale-balanced']],
  [['pajak', 'denda', 'tilang', 'stnk'], ['receipt', 'scale-balanced', 'file-invoice-dollar', 'landmark', 'car']],
  [['belanja', 'shopping', 'grocery', 'groceries', 'supermarket', 'pasar', 'dapur'], ['cart-shopping', 'bag-shopping', 'store', 'box', 'tag']],
  [['baju', 'pakaian', 'fashion', 'sepatu', 'outfit'], ['shirt', 'bag-shopping', 'tag', 'store', 'gem']],
  [['kesehatan', 'dokter', 'obat', 'apotek', 'klinik', 'rumah sakit', 'rs', 'medis', 'vitamin'], ['heart-pulse', 'stethoscope', 'pills', 'hospital', 'dumbbell']],
  [['olahraga', 'gym', 'fitness', 'futsal', 'badminton', 'lari', 'renang'], ['dumbbell', 'bicycle', 'heart-pulse', 'gamepad', 'ticket']],
  [['sekolah', 'kuliah', 'pendidikan', 'kursus', 'les', 'spp', 'ukt', 'belajar', 'buku', 'seminar'], ['graduation-cap', 'school', 'book', 'laptop', 'people-group']],
  [['hiburan', 'nonton', 'bioskop', 'film', 'game', 'konser', 'wisata'], ['clapperboard', 'gamepad', 'ticket', 'music', 'headphones']],
  [['musik', 'music', 'lagu', 'band'], ['music', 'headphones', 'clapperboard', 'ticket', 'gamepad']],
  [['foto', 'kamera', 'fotografi', 'video'], ['camera', 'clapperboard', 'palette', 'laptop', 'headphones']],
  [['liburan', 'travel', 'jalan', 'trip', 'staycation', 'hotel', 'tiket', 'pantai'], ['umbrella-beach', 'plane', 'suitcase-rolling', 'ship', 'ticket']],
  [['hadiah', 'kado', 'ulang', 'ultah', 'traktir', 'angpao'], ['gift', 'cake-candles', 'handshake', 'people-group', 'gem']],
  [['donasi', 'zakat', 'sedekah', 'infaq', 'amal', 'sumbangan', 'persembahan', 'kolekte'], ['handshake', 'circle-dollar-to-slot', 'gift', 'people-group', 'hand-holding-dollar']],
  [['anak', 'bayi', 'popok', 'susu', 'mainan', 'baby'], ['child', 'baby', 'children', 'gift', 'school']],
  [['keluarga', 'orangtua', 'ortu', 'ibu', 'bapak', 'kirim'], ['people-group', 'house', 'gift', 'money-bill-transfer', 'child']],
  [['hewan', 'kucing', 'anjing', 'pet', 'peliharaan'], ['paw', 'heart-pulse', 'bowl-food', 'cart-shopping', 'house']],
  [['asuransi', 'bpjs', 'proteksi'], ['shield-halved', 'heart-pulse', 'file-invoice-dollar', 'receipt', 'landmark']],
  [['tabungan', 'nabung', 'dana darurat'], ['piggy-bank', 'wallet', 'coins', 'landmark', 'sack-dollar']],
  [['investasi', 'saham', 'reksadana', 'reksa', 'crypto', 'kripto', 'emas', 'obligasi'], ['chart-line', 'coins', 'percent', 'piggy-bank', 'landmark']],
  [['dividen', 'bunga', 'kupon', 'cashback'], ['percent', 'coins', 'chart-line', 'money-bill-wave', 'piggy-bank']],
  [['gaji', 'salary', 'upah', 'honor', 'payroll', 'kerja'], ['briefcase', 'money-bill-wave', 'wallet', 'sack-dollar', 'building']],
  [['bonus', 'thr', 'insentif', 'komisi'], ['sack-dollar', 'gift', 'money-bill-wave', 'coins', 'briefcase']],
  [['freelance', 'usaha', 'bisnis', 'jualan', 'jual', 'penjualan', 'omzet', 'toko', 'dagang', 'proyek'], ['store', 'tag', 'laptop', 'briefcase', 'money-bill-wave']],
  [['transfer', 'kiriman', 'pinjaman', 'utang', 'hutang', 'piutang', 'kembalian'], ['money-bill-transfer', 'hand-holding-dollar', 'wallet', 'handshake', 'money-bill-wave']],
  [['salon', 'cukur', 'potong', 'perawatan', 'skincare', 'laundry', 'jasa'], ['scissors', 'gem', 'shirt', 'heart-pulse', 'store']],
  [['kebun', 'tanaman', 'taman', 'bunga hias', 'pertanian'], ['seedling', 'leaf', 'tree', 'house', 'store']],
]

/* Saran bila nama kosong atau tak dikenali. */
const FALLBACK = {
  pengeluaran: ['tag', 'cart-shopping', 'utensils', 'car', 'house'],
  pemasukan: ['briefcase', 'money-bill-wave', 'sack-dollar', 'coins', 'chart-line'],
}

const tokens = (name) => norm(name).split(/[^a-z0-9]+/).filter(Boolean)
const hit = (token, word) => (word.length <= 3 ? token === word : token.startsWith(word))

/* Kata kunci berisi spasi ("rumah sakit") dicocokkan pada nama utuh. */
function ruleHits(name, words) {
  const n = norm(name)
  const toks = tokens(name)
  return words.some((w) => (w.includes(' ') ? n.includes(w) : toks.some((t) => hit(t, w))))
}

/* → { keys, matched }. `keys` selalu berisi `max` ikon unik; `matched` true bila
   nama cocok dengan sebuah aturan (saat itu `keys[0]` layak dipasang otomatis).
   Aturan kata tunggal dipakai menurut urutan kata di nama, jadi "Bensin & parkir"
   lebih dulu menyarankan ikon bensin. */
export function suggestIcons(name, kind = 'pengeluaran', max = 5) {
  const out = []
  const add = (k) => { if (!out.includes(k)) out.push(k) }
  const used = new Set()
  let matched = false
  const take = (i, icons) => { used.add(i); matched = true; icons.forEach(add) }

  /* Kata kunci dua kata ("rumah sakit", "dana darurat") lebih spesifik daripada
     kata tunggal ("rumah"), jadi diperiksa lebih dulu terhadap nama utuh. */
  NAME_RULES.forEach(([words, icons], i) => {
    if (words.some((w) => w.includes(' ')) && ruleHits(name, words)) take(i, icons)
  })
  for (const t of tokens(name)) {
    NAME_RULES.forEach(([words, icons], i) => {
      if (!used.has(i) && ruleHits(t, words)) take(i, icons)
    })
  }

  ;(FALLBACK[kind] ?? FALLBACK.pengeluaran).forEach(add)
  return { keys: out.slice(0, max), matched }
}

/* Kategori bawaan tidak bisa diubah pengguna, jadi ikonnya harus sudah ada: tanpa ini
   yang ikonnya kosong tampil sebagai huruf dan tak bisa diganti. Ikon dari database
   dipakai bila ada. Bila kosong, dipilih dari NAMA lewat aturan yang sama dengan
   saran ikon saat menambah kategori. Dalam satu jenis tiap ikon dipakai sekali
   (selama masih ada pilihan), jadi dua kategori bawaan tidak berikon sama.
   Kategori buatan pengguna tidak disentuh: miliknya tetap boleh tanpa ikon. */
export function withBuiltinIcons(list) {
  const used = { pengeluaran: new Set(), pemasukan: new Set() }
  for (const c of list) if (!c.user_id && c.icon) (used[c.kind] ??= new Set()).add(c.icon)
  return list.map((c) => {
    if (c.user_id || c.icon) return c
    const taken = (used[c.kind] ??= new Set())
    const { keys } = suggestIcons(c.name, c.kind, 40)
    const icon = keys.find((k) => !taken.has(k)) ?? keys[0]
    taken.add(icon)
    return { ...c, icon }
  })
}
