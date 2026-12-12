/* Satu sumber ikon aplikasi — Google Material Symbols, gaya Rounded + Fill
   (bobot 500), dipasang sebagai SVG per-ikon (bukan webfont) supaya bundle
   hanya memuat yang dipakai dan tetap jalan offline.

   Kenapa gaya ini: panduan Iconography > Symbol One UI meminta simbol yang
   sederhana, solid, dan lengkap dengan bobot visual seragam. Rounded + Fill
   memberi ujung membulat dan siluet padat yang sama di semua ikon.

   Kunci di kiri adalah nama semantik lama (dulu nama Font Awesome) dan
   disimpan di kolom `categories.icon`, jadi JANGAN diganti. Hanya sumber
   gambarnya yang berubah. Butuh ikon baru?
     1. cari nama di https://fonts.google.com/icons (Style: Rounded, Fill: 1),
     2. tambahkan `import m_nama from '@material-symbols/svg-500/rounded/<nama>-fill.svg?raw'`,
     3. daftarkan di ICONS di bawah dan jalankan `node tests/test-oneui.mjs`.
   Jangan menyalin path SVG manual.

   Dependensi: npm i @material-symbols/svg-500   (hapus @fortawesome/*). */
import m_account_balance from '@material-symbols/svg-500/rounded/account_balance-fill.svg?raw'
import m_account_balance_wallet from '@material-symbols/svg-500/rounded/account_balance_wallet-fill.svg?raw'
import m_add from '@material-symbols/svg-500/rounded/add-fill.svg?raw'
import m_apartment from '@material-symbols/svg-500/rounded/apartment-fill.svg?raw'
import m_archive from '@material-symbols/svg-500/rounded/archive-fill.svg?raw'
import m_arrow_downward from '@material-symbols/svg-500/rounded/arrow_downward-fill.svg?raw'
import m_arrow_upward from '@material-symbols/svg-500/rounded/arrow_upward-fill.svg?raw'
import m_backpack from '@material-symbols/svg-500/rounded/backpack-fill.svg?raw'
import m_backspace from '@material-symbols/svg-500/rounded/backspace-fill.svg?raw'
import m_balance from '@material-symbols/svg-500/rounded/balance-fill.svg?raw'
import m_bar_chart from '@material-symbols/svg-500/rounded/bar_chart-fill.svg?raw'
import m_beach_access from '@material-symbols/svg-500/rounded/beach_access-fill.svg?raw'
import m_bed from '@material-symbols/svg-500/rounded/bed-fill.svg?raw'
import m_block from '@material-symbols/svg-500/rounded/block-fill.svg?raw'
import m_bolt from '@material-symbols/svg-500/rounded/bolt-fill.svg?raw'
import m_build from '@material-symbols/svg-500/rounded/build-fill.svg?raw'
import m_cake from '@material-symbols/svg-500/rounded/cake-fill.svg?raw'
import m_calendar_month from '@material-symbols/svg-500/rounded/calendar_month-fill.svg?raw'
import m_candlestick_chart from '@material-symbols/svg-500/rounded/candlestick_chart-fill.svg?raw'
import m_check from '@material-symbols/svg-500/rounded/check-fill.svg?raw'
import m_checkroom from '@material-symbols/svg-500/rounded/checkroom-fill.svg?raw'
import m_chevron_left from '@material-symbols/svg-500/rounded/chevron_left-fill.svg?raw'
import m_chevron_right from '@material-symbols/svg-500/rounded/chevron_right-fill.svg?raw'
import m_child_care from '@material-symbols/svg-500/rounded/child_care-fill.svg?raw'
import m_child_friendly from '@material-symbols/svg-500/rounded/child_friendly-fill.svg?raw'
import m_close from '@material-symbols/svg-500/rounded/close-fill.svg?raw'
import m_cloud from '@material-symbols/svg-500/rounded/cloud-fill.svg?raw'
import m_coffee from '@material-symbols/svg-500/rounded/coffee-fill.svg?raw'
import m_confirmation_number from '@material-symbols/svg-500/rounded/confirmation_number-fill.svg?raw'
import m_content_copy from '@material-symbols/svg-500/rounded/content_copy-fill.svg?raw'
import m_content_cut from '@material-symbols/svg-500/rounded/content_cut-fill.svg?raw'
import m_credit_score from '@material-symbols/svg-500/rounded/credit_score-fill.svg?raw'
import m_currency_exchange from '@material-symbols/svg-500/rounded/currency_exchange-fill.svg?raw'
import m_dark_mode from '@material-symbols/svg-500/rounded/dark_mode-fill.svg?raw'
import m_delete from '@material-symbols/svg-500/rounded/delete-fill.svg?raw'
import m_description from '@material-symbols/svg-500/rounded/description-fill.svg?raw'
import m_desktop_windows from '@material-symbols/svg-500/rounded/desktop_windows-fill.svg?raw'
import m_diamond from '@material-symbols/svg-500/rounded/diamond-fill.svg?raw'
import m_directions_boat from '@material-symbols/svg-500/rounded/directions_boat-fill.svg?raw'
import m_directions_bus from '@material-symbols/svg-500/rounded/directions_bus-fill.svg?raw'
import m_directions_car from '@material-symbols/svg-500/rounded/directions_car-fill.svg?raw'
import m_directions_car_filled from '@material-symbols/svg-500/rounded/directions_car-fill.svg?raw'
import m_download from '@material-symbols/svg-500/rounded/download-fill.svg?raw'
import m_eco from '@material-symbols/svg-500/rounded/eco-fill.svg?raw'
import m_edit from '@material-symbols/svg-500/rounded/edit-fill.svg?raw'
import m_expand_less from '@material-symbols/svg-500/rounded/keyboard_arrow_up-fill.svg?raw'
import m_expand_more from '@material-symbols/svg-500/rounded/keyboard_arrow_down-fill.svg?raw'
import m_factory from '@material-symbols/svg-500/rounded/factory-fill.svg?raw'
import m_family_restroom from '@material-symbols/svg-500/rounded/family_restroom-fill.svg?raw'
import m_format_bold from '@material-symbols/svg-500/rounded/format_bold-fill.svg?raw'
import m_format_size from '@material-symbols/svg-500/rounded/format_size-fill.svg?raw'
import m_fingerprint from '@material-symbols/svg-500/rounded/fingerprint-fill.svg?raw'
import m_fitness_center from '@material-symbols/svg-500/rounded/fitness_center-fill.svg?raw'
import m_flight from '@material-symbols/svg-500/rounded/flight-fill.svg?raw'
import m_grass from '@material-symbols/svg-500/rounded/grass-fill.svg?raw'
import m_grid_view from '@material-symbols/svg-500/rounded/grid_view-fill.svg?raw'
import m_group from '@material-symbols/svg-500/rounded/group-fill.svg?raw'
import m_groups from '@material-symbols/svg-500/rounded/groups-fill.svg?raw'
import m_handshake from '@material-symbols/svg-500/rounded/handshake-fill.svg?raw'
import m_headphones from '@material-symbols/svg-500/rounded/headphones-fill.svg?raw'
import m_help from '@material-symbols/svg-500/rounded/help-fill.svg?raw'
import m_home from '@material-symbols/svg-500/rounded/home-fill.svg?raw'
import m_house from '@material-symbols/svg-500/rounded/house-fill.svg?raw'
import m_image from '@material-symbols/svg-500/rounded/image-fill.svg?raw'
import m_info from '@material-symbols/svg-500/rounded/info-fill.svg?raw'
import m_inventory_2 from '@material-symbols/svg-500/rounded/inventory_2-fill.svg?raw'
import m_key from '@material-symbols/svg-500/rounded/key-fill.svg?raw'
import m_laptop_mac from '@material-symbols/svg-500/rounded/laptop_mac-fill.svg?raw'
import m_light_mode from '@material-symbols/svg-500/rounded/light_mode-fill.svg?raw'
import m_lightbulb from '@material-symbols/svg-500/rounded/lightbulb-fill.svg?raw'
import m_local_fire_department from '@material-symbols/svg-500/rounded/local_fire_department-fill.svg?raw'
import m_local_gas_station from '@material-symbols/svg-500/rounded/local_gas_station-fill.svg?raw'
import m_local_hospital from '@material-symbols/svg-500/rounded/local_hospital-fill.svg?raw'
import m_local_pizza from '@material-symbols/svg-500/rounded/local_pizza-fill.svg?raw'
import m_lock from '@material-symbols/svg-500/rounded/lock-fill.svg?raw'
import m_logout from '@material-symbols/svg-500/rounded/logout-fill.svg?raw'
import m_luggage from '@material-symbols/svg-500/rounded/luggage-fill.svg?raw'
import m_lunch_dining from '@material-symbols/svg-500/rounded/lunch_dining-fill.svg?raw'
import m_mail from '@material-symbols/svg-500/rounded/mail-fill.svg?raw'
import m_medical_services from '@material-symbols/svg-500/rounded/medical_services-fill.svg?raw'
import m_medication from '@material-symbols/svg-500/rounded/medication-fill.svg?raw'
import m_menu_book from '@material-symbols/svg-500/rounded/menu_book-fill.svg?raw'
import m_mic from '@material-symbols/svg-500/rounded/mic-fill.svg?raw'
import m_monitor_heart from '@material-symbols/svg-500/rounded/monitor_heart-fill.svg?raw'
import m_more_horiz from '@material-symbols/svg-500/rounded/more_horiz-fill.svg?raw'
import m_movie from '@material-symbols/svg-500/rounded/movie-fill.svg?raw'
import m_museum from '@material-symbols/svg-500/rounded/museum-fill.svg?raw'
import m_music_note from '@material-symbols/svg-500/rounded/music_note-fill.svg?raw'
import m_notifications from '@material-symbols/svg-500/rounded/notifications-fill.svg?raw'
import m_paid from '@material-symbols/svg-500/rounded/paid-fill.svg?raw'
import m_palette from '@material-symbols/svg-500/rounded/palette-fill.svg?raw'
import m_park from '@material-symbols/svg-500/rounded/park-fill.svg?raw'
import m_pause from '@material-symbols/svg-500/rounded/pause-fill.svg?raw'
import m_payments from '@material-symbols/svg-500/rounded/payments-fill.svg?raw'
import m_pedal_bike from '@material-symbols/svg-500/rounded/pedal_bike-fill.svg?raw'
import m_percent from '@material-symbols/svg-500/rounded/percent-fill.svg?raw'
import m_pets from '@material-symbols/svg-500/rounded/pets-fill.svg?raw'
import m_photo_camera from '@material-symbols/svg-500/rounded/photo_camera-fill.svg?raw'
import m_pie_chart from '@material-symbols/svg-500/rounded/pie_chart-fill.svg?raw'
import m_play_arrow from '@material-symbols/svg-500/rounded/play_arrow-fill.svg?raw'
import m_receipt_long from '@material-symbols/svg-500/rounded/receipt_long-fill.svg?raw'
import m_redeem from '@material-symbols/svg-500/rounded/redeem-fill.svg?raw'
import m_repeat from '@material-symbols/svg-500/rounded/repeat-fill.svg?raw'
import m_request_quote from '@material-symbols/svg-500/rounded/request_quote-fill.svg?raw'
import m_restaurant from '@material-symbols/svg-500/rounded/restaurant-fill.svg?raw'
import m_rice_bowl from '@material-symbols/svg-500/rounded/rice_bowl-fill.svg?raw'
import m_save from '@material-symbols/svg-500/rounded/save-fill.svg?raw'
import m_savings from '@material-symbols/svg-500/rounded/savings-fill.svg?raw'
import m_schedule from '@material-symbols/svg-500/rounded/schedule-fill.svg?raw'
import m_school from '@material-symbols/svg-500/rounded/school-fill.svg?raw'
import m_search from '@material-symbols/svg-500/rounded/search-fill.svg?raw'
import m_sell from '@material-symbols/svg-500/rounded/sell-fill.svg?raw'
import m_shield from '@material-symbols/svg-500/rounded/shield-fill.svg?raw'
import m_shopping_bag from '@material-symbols/svg-500/rounded/shopping_bag-fill.svg?raw'
import m_shopping_cart from '@material-symbols/svg-500/rounded/shopping_cart-fill.svg?raw'
import m_show_chart from '@material-symbols/svg-500/rounded/show_chart-fill.svg?raw'
import m_smartphone from '@material-symbols/svg-500/rounded/mobile-fill.svg?raw'
import m_sms from '@material-symbols/svg-500/rounded/sms-fill.svg?raw'
import m_sports_esports from '@material-symbols/svg-500/rounded/sports_esports-fill.svg?raw'
import m_storefront from '@material-symbols/svg-500/rounded/storefront-fill.svg?raw'
import m_swap_horiz from '@material-symbols/svg-500/rounded/swap_horiz-fill.svg?raw'
import m_swap_vert from '@material-symbols/svg-500/rounded/swap_vert-fill.svg?raw'
import m_sync from '@material-symbols/svg-500/rounded/sync-fill.svg?raw'
import m_text_fields from '@material-symbols/svg-500/rounded/text_fields-fill.svg?raw'
import m_toll from '@material-symbols/svg-500/rounded/toll-fill.svg?raw'
import m_train from '@material-symbols/svg-500/rounded/train-fill.svg?raw'
import m_trending_up from '@material-symbols/svg-500/rounded/trending_up-fill.svg?raw'
import m_tune from '@material-symbols/svg-500/rounded/tune-fill.svg?raw'
import m_two_wheeler from '@material-symbols/svg-500/rounded/two_wheeler-fill.svg?raw'
import m_upload from '@material-symbols/svg-500/rounded/upload-fill.svg?raw'
import m_visibility from '@material-symbols/svg-500/rounded/visibility-fill.svg?raw'
import m_visibility_off from '@material-symbols/svg-500/rounded/visibility_off-fill.svg?raw'
import m_volunteer_activism from '@material-symbols/svg-500/rounded/volunteer_activism-fill.svg?raw'
import m_warehouse from '@material-symbols/svg-500/rounded/warehouse-fill.svg?raw'
import m_warning from '@material-symbols/svg-500/rounded/warning-fill.svg?raw'
import m_water_drop from '@material-symbols/svg-500/rounded/water_drop-fill.svg?raw'
import m_work from '@material-symbols/svg-500/rounded/work-fill.svg?raw'

/* Varian garis (outline) khusus menu utama: Material 3 menandai tab aktif dengan
   ikon berisi dan tab lain dengan ikon garis. Hanya ikon menu yang punya varian ini;
   `<Icon outline />` untuk nama lain jatuh ke ikon berisi. */
import o_account_balance_wallet from '@material-symbols/svg-500/rounded/account_balance_wallet.svg?raw'
import o_candlestick_chart from '@material-symbols/svg-500/rounded/candlestick_chart.svg?raw'
import o_home from '@material-symbols/svg-500/rounded/home.svg?raw'
import o_pie_chart from '@material-symbols/svg-500/rounded/pie_chart.svg?raw'
import o_receipt_long from '@material-symbols/svg-500/rounded/receipt_long.svg?raw'

/* Ambil semua <path d="…"> dari berkas SVG mentah. */
const G = (svg) => Array.from(svg.matchAll(/<path[^>]*\sd="([^"]+)"/g), (m) => m[1])

/* Ikon asisten AI (satu bintang berkilau, ujung membulat, sisi cekung seperti bintang di logo).
   Digambar sendiri di kanvas Material 960 yang sama, jadi bukan dari Material Symbols. */
const AI_SPARKLE = [
  'M490.8 -834.8Q565.2 -565.2 834.8 -490.8Q880.0 -480.0 834.8 -469.2Q565.2 -394.8 490.8 -125.2Q480.0 -80.0 469.2 -125.2Q394.8 -394.8 125.2 -469.2Q80.0 -480.0 125.2 -490.8Q394.8 -565.2 469.2 -834.8Q480.0 -880.0 490.8 -834.8Z',
]

const ICONS = {
  home: G(m_home),
  chart: G(m_bar_chart),
  plan: G(m_pie_chart),
  users: G(m_group),
  trend: G(m_trending_up),
  invest: G(m_candlestick_chart),
  plus: G(m_add),
  cloud: G(m_cloud),
  'arrow-down': G(m_arrow_downward),
  'arrow-up': G(m_arrow_upward),
  swap: G(m_swap_horiz),
  grid: G(m_grid_view),
  repeat: G(m_repeat),
  sliders: G(m_tune),
  'chevron-left': G(m_chevron_left),
  'chevron-right': G(m_chevron_right),
  'chevron-down': G(m_expand_more),
  'chevron-up': G(m_expand_less),
  download: G(m_download),
  sun: G(m_light_mode),
  moon: G(m_dark_mode),
  font: G(m_text_fields),
  'text-size': G(m_format_size),
  'text-bold': G(m_format_bold),
  logout: G(m_logout),
  trash: G(m_delete),
  copy: G(m_content_copy),
  x: G(m_close),
  pencil: G(m_edit),
  search: G(m_search),
  mic: G(m_mic),
  calendar: G(m_calendar_month),
  clock: G(m_schedule),
  more: G(m_more_horiz),
  monitor: G(m_desktop_windows),
  check: G(m_check),
  alert: G(m_warning),
  info: G(m_info),
  question: G(m_help),
  camera: G(m_photo_camera),
  image: G(m_image),
  chat: G(m_sms),
  upload: G(m_upload),
  file: G(m_description),
  rotate: G(m_sync),
  lock: G(m_lock),
  mail: G(m_mail),
  fingerprint: G(m_fingerprint),
  backspace: G(m_backspace),
  eye: G(m_visibility),
  'eye-off': G(m_visibility_off),
  wallet: G(m_account_balance_wallet),
  bolt: G(m_bolt),
  ai: AI_SPARKLE,
  save: G(m_save),
  pause: G(m_pause),
  play: G(m_play_arrow),
  bell: G(m_notifications),
  ban: G(m_block),
  /* Ikon kategori (bawaan global & pilihan kategori buatan sendiri). Kuncinya
     stabil karena disimpan di kolom `categories.icon`; ikon tak dikenal → null
     (pemanggil jatuh ke inisial). */
  utensils: G(m_restaurant),
  'cart-shopping': G(m_shopping_cart),
  car: G(m_directions_car),
  'car-side': G(m_directions_car_filled),
  wrench: G(m_build),
  'file-invoice-dollar': G(m_request_quote),
  lightbulb: G(m_lightbulb),
  'heart-pulse': G(m_monitor_heart),
  'graduation-cap': G(m_school),
  'bag-shopping': G(m_shopping_bag),
  clapperboard: G(m_movie),
  'people-group': G(m_groups),
  gift: G(m_redeem),
  plane: G(m_flight),
  receipt: G(m_receipt_long),
  'shield-halved': G(m_shield),
  'hand-holding-dollar': G(m_credit_score),
  briefcase: G(m_work),
  'sack-dollar': G(m_paid),
  store: G(m_storefront),
  coins: G(m_toll),
  percent: G(m_percent),
  tag: G(m_sell),
  'piggy-bank': G(m_savings),
  landmark: G(m_museum),
  'chart-line': G(m_show_chart),
  building: G(m_apartment),
  droplet: G(m_water_drop),
  'gas-pump': G(m_local_gas_station),
  bus: G(m_directions_bus),
  motorcycle: G(m_two_wheeler),
  train: G(m_train),
  ship: G(m_directions_boat),
  bicycle: G(m_pedal_bike),
  'bowl-food': G(m_rice_bowl),
  'mug-hot': G(m_coffee),
  gamepad: G(m_sports_esports),
  music: G(m_music_note),
  book: G(m_menu_book),
  box: G(m_inventory_2),
  'mobile-screen': G(m_smartphone),
  laptop: G(m_laptop_mac),
  paw: G(m_pets),
  baby: G(m_child_care),
  child: G(m_child_friendly),
  children: G(m_family_restroom),
  scissors: G(m_content_cut),
  palette: G(m_palette),
  stethoscope: G(m_medical_services),
  pills: G(m_medication),
  hospital: G(m_local_hospital),
  bed: G(m_bed),
  school: G(m_backpack),
  tree: G(m_park),
  leaf: G(m_eco),
  seedling: G(m_grass),
  key: G(m_key),
  fire: G(m_local_fire_department),
  'money-bill-wave': G(m_payments),
  'money-bill-transfer': G(m_currency_exchange),
  'building-columns': G(m_account_balance),
  'circle-dollar-to-slot': G(m_volunteer_activism),
  'scale-balanced': G(m_balance),
  handshake: G(m_handshake),
  'umbrella-beach': G(m_beach_access),
  'pizza-slice': G(m_local_pizza),
  burger: G(m_lunch_dining),
  'cake-candles': G(m_cake),
  'suitcase-rolling': G(m_luggage),
  gem: G(m_diamond),
  ticket: G(m_confirmation_number),
  headphones: G(m_headphones),
  dumbbell: G(m_fitness_center),
  warehouse: G(m_warehouse),
  industry: G(m_factory),
  shirt: G(m_checkroom),
  house: G(m_house),
  archive: G(m_archive),
  'swap-v': G(m_swap_vert),
}

export const hasIcon = (name) => Boolean(name && ICONS[name])

const OUTLINE = {
  home: G(o_home),
  plan: G(o_pie_chart),
  wallet: G(o_account_balance_wallet),
  receipt: G(o_receipt_long),
  invest: G(o_candlestick_chart),
}

/* Pilihan ikon untuk kategori buatan sendiri (banyak pilihan). Kuncinya = nilai
   `categories.icon` di database. Urutan sengaja dikelompokkan agar mudah
   discan; label hanya untuk aksesibilitas/petunjuk. */
export const CATEGORY_ICONS = [
  { key: 'utensils', label: 'Makan & minum' },
  { key: 'bowl-food', label: 'Makanan' },
  { key: 'mug-hot', label: 'Minuman' },
  { key: 'pizza-slice', label: 'Camilan' },
  { key: 'burger', label: 'Cepat saji' },
  { key: 'cake-candles', label: 'Kue & perayaan' },
  { key: 'cart-shopping', label: 'Belanja' },
  { key: 'bag-shopping', label: 'Belanja pribadi' },
  { key: 'shirt', label: 'Pakaian' },
  { key: 'store', label: 'Toko / usaha' },
  { key: 'box', label: 'Barang' },
  { key: 'car', label: 'Transportasi' },
  { key: 'car-side', label: 'Mobil' },
  { key: 'motorcycle', label: 'Motor' },
  { key: 'bus', label: 'Bus' },
  { key: 'train', label: 'Kereta' },
  { key: 'plane', label: 'Pesawat' },
  { key: 'ship', label: 'Kapal' },
  { key: 'bicycle', label: 'Sepeda' },
  { key: 'gas-pump', label: 'Bensin' },
  { key: 'wrench', label: 'Servis kendaraan' },
  { key: 'house', label: 'Rumah' },
  { key: 'building', label: 'Gedung / sewa' },
  { key: 'lightbulb', label: 'Listrik' },
  { key: 'droplet', label: 'Air' },
  { key: 'bolt', label: 'Listrik / daya' },
  { key: 'fire', label: 'Gas' },
  { key: 'bed', label: 'Kamar / hunian' },
  { key: 'file-invoice-dollar', label: 'Tagihan' },
  { key: 'receipt', label: 'Nota / pajak' },
  { key: 'heart-pulse', label: 'Kesehatan' },
  { key: 'stethoscope', label: 'Medis' },
  { key: 'pills', label: 'Obat' },
  { key: 'hospital', label: 'Rumah sakit' },
  { key: 'graduation-cap', label: 'Pendidikan' },
  { key: 'school', label: 'Sekolah' },
  { key: 'book', label: 'Buku' },
  { key: 'clapperboard', label: 'Hiburan' },
  { key: 'gamepad', label: 'Game' },
  { key: 'music', label: 'Musik' },
  { key: 'headphones', label: 'Audio' },
  { key: 'ticket', label: 'Tiket' },
  { key: 'dumbbell', label: 'Olahraga' },
  { key: 'palette', label: 'Hobi / seni' },
  { key: 'camera', label: 'Foto' },
  { key: 'repeat', label: 'Langganan' },
  { key: 'mobile-screen', label: 'Pulsa / HP' },
  { key: 'laptop', label: 'Komputer' },
  { key: 'people-group', label: 'Keluarga' },
  { key: 'child', label: 'Anak' },
  { key: 'children', label: 'Anak-anak' },
  { key: 'baby', label: 'Bayi' },
  { key: 'paw', label: 'Hewan peliharaan' },
  { key: 'gift', label: 'Hadiah' },
  { key: 'handshake', label: 'Donasi / bantuan' },
  { key: 'umbrella-beach', label: 'Liburan' },
  { key: 'suitcase-rolling', label: 'Perjalanan' },
  { key: 'briefcase', label: 'Gaji / kerja' },
  { key: 'sack-dollar', label: 'Bonus / THR' },
  { key: 'hand-holding-dollar', label: 'Pinjaman / cicilan' },
  { key: 'money-bill-wave', label: 'Uang tunai' },
  { key: 'money-bill-transfer', label: 'Transfer masuk' },
  { key: 'coins', label: 'Koin / bunga' },
  { key: 'percent', label: 'Bunga / dividen' },
  { key: 'chart-line', label: 'Investasi / laba' },
  { key: 'piggy-bank', label: 'Tabungan' },
  { key: 'landmark', label: 'Bank / lembaga' },
  { key: 'building-columns', label: 'Perbankan' },
  { key: 'wallet', label: 'Dompet' },
  { key: 'shield-halved', label: 'Asuransi' },
  { key: 'scale-balanced', label: 'Hukum / pajak' },
  { key: 'tag', label: 'Penjualan / label' },
  { key: 'scissors', label: 'Jasa / potong' },
  { key: 'wrench', label: 'Perbaikan' },
  { key: 'key', label: 'Sewa / kunci' },
  { key: 'gem', label: 'Perhiasan' },
  { key: 'tree', label: 'Alam' },
  { key: 'leaf', label: 'Lingkungan' },
  { key: 'seedling', label: 'Kebun' },
  { key: 'warehouse', label: 'Gudang' },
  { key: 'industry', label: 'Industri' },
  { key: 'circle-dollar-to-slot', label: 'Donasi / amal' },
  { key: 'question', label: 'Lainnya' },
]

/* Bintang AI sebagai cetakan (mask) untuk latar bergradasi `.ai-star` (index.css): bentuknya sama persis
   dengan ikon `ai`, tetapi warnanya gradasi yang bergerak, bukan `currentColor`. */
const AI_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 -920 880 880">${AI_SPARKLE.map((d) => `<path d="${d}"/>`).join('')}</svg>`,
)}")`

export function AiStar({ size = 22, className = '' }) {
  return <span aria-hidden="true" className={'ai-star ' + className} style={{ width: size, height: size, '--ai-mask': AI_MASK }} />
}

export default function Icon({ name, size = 22, className = '', outline = false }) {
  const paths = (outline && OUTLINE[name]) || ICONS[name]
  if (!paths) return null
  return (
    <svg
      /* Kanvas Material 960 x 960 menyisakan ~10% ruang kosong di tiap sisi,
         jadi di ukuran px yang sama simbolnya tampak lebih kecil daripada ikon
         lama. viewBox dipangkas 4% dan `overflow: visible` mencegah bagian yang
         melebar (mis. "groups") terpotong. */
      viewBox="40 -920 880 880"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
      /* `baseline`: ikon duduk di garis dasar teks seperti sebelumnya
         (preflight Tailwind menyetel `middle`). */
      style={{ verticalAlign: 'baseline', overflow: 'visible' }}
    >
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>
  )
}
