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
import m_merge from '@material-symbols/svg-500/rounded/merge-fill.svg?raw'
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
import m_nutrition from '@material-symbols/svg-500/rounded/nutrition-fill.svg?raw'
import m_icecream from '@material-symbols/svg-500/rounded/icecream-fill.svg?raw'
import m_bakery_dining from '@material-symbols/svg-500/rounded/bakery_dining-fill.svg?raw'
import m_emoji_food_beverage from '@material-symbols/svg-500/rounded/emoji_food_beverage-fill.svg?raw'
import m_tv from '@material-symbols/svg-500/rounded/tv-fill.svg?raw'
import m_electrical_services from '@material-symbols/svg-500/rounded/electrical_services-fill.svg?raw'
import m_chair from '@material-symbols/svg-500/rounded/chair-fill.svg?raw'
import m_brush from '@material-symbols/svg-500/rounded/brush-fill.svg?raw'
import m_eyeglasses from '@material-symbols/svg-500/rounded/eyeglasses-fill.svg?raw'
import m_watch from '@material-symbols/svg-500/rounded/watch-fill.svg?raw'
import m_local_parking from '@material-symbols/svg-500/rounded/local_parking-fill.svg?raw'
import m_add_road from '@material-symbols/svg-500/rounded/add_road-fill.svg?raw'
import m_local_taxi from '@material-symbols/svg-500/rounded/local_taxi-fill.svg?raw'
import m_sports_motorsports from '@material-symbols/svg-500/rounded/sports_motorsports-fill.svg?raw'
import m_local_laundry_service from '@material-symbols/svg-500/rounded/local_laundry_service-fill.svg?raw'
import m_cleaning_services from '@material-symbols/svg-500/rounded/cleaning_services-fill.svg?raw'
import m_ac_unit from '@material-symbols/svg-500/rounded/ac_unit-fill.svg?raw'
import m_wifi from '@material-symbols/svg-500/rounded/wifi-fill.svg?raw'
import m_yard from '@material-symbols/svg-500/rounded/yard-fill.svg?raw'
import m_skillet from '@material-symbols/svg-500/rounded/skillet-fill.svg?raw'
import m_dentistry from '@material-symbols/svg-500/rounded/dentistry-fill.svg?raw'
import m_spa from '@material-symbols/svg-500/rounded/spa-fill.svg?raw'
import m_psychology from '@material-symbols/svg-500/rounded/psychology-fill.svg?raw'
import m_health_and_safety from '@material-symbols/svg-500/rounded/health_and_safety-fill.svg?raw'
import m_draw from '@material-symbols/svg-500/rounded/draw-fill.svg?raw'
import m_work_history from '@material-symbols/svg-500/rounded/work_history-fill.svg?raw'
import m_assignment from '@material-symbols/svg-500/rounded/assignment-fill.svg?raw'
import m_record_voice_over from '@material-symbols/svg-500/rounded/record_voice_over-fill.svg?raw'
import m_sports_soccer from '@material-symbols/svg-500/rounded/sports_soccer-fill.svg?raw'
import m_pool from '@material-symbols/svg-500/rounded/pool-fill.svg?raw'
import m_sports_tennis from '@material-symbols/svg-500/rounded/sports_tennis-fill.svg?raw'
import m_camping from '@material-symbols/svg-500/rounded/camping-fill.svg?raw'
import m_festival from '@material-symbols/svg-500/rounded/festival-fill.svg?raw'
import m_favorite from '@material-symbols/svg-500/rounded/favorite-fill.svg?raw'
import m_elderly from '@material-symbols/svg-500/rounded/elderly-fill.svg?raw'
import m_celebration from '@material-symbols/svg-500/rounded/celebration-fill.svg?raw'
import m_mosque from '@material-symbols/svg-500/rounded/mosque-fill.svg?raw'
import m_church from '@material-symbols/svg-500/rounded/church-fill.svg?raw'
import m_temple_hindu from '@material-symbols/svg-500/rounded/temple_hindu-fill.svg?raw'
import m_temple_buddhist from '@material-symbols/svg-500/rounded/temple_buddhist-fill.svg?raw'
import m_casino from '@material-symbols/svg-500/rounded/casino-fill.svg?raw'
import m_workspace_premium from '@material-symbols/svg-500/rounded/workspace_premium-fill.svg?raw'
import m_currency_bitcoin from '@material-symbols/svg-500/rounded/currency_bitcoin-fill.svg?raw'
import m_assignment_return from '@material-symbols/svg-500/rounded/assignment_return-fill.svg?raw'
import m_send_money from '@material-symbols/svg-500/rounded/send_money-fill.svg?raw'

/* Varian garis (outline) khusus menu utama: Material 3 menandai tab aktif dengan
   ikon berisi dan tab lain dengan ikon garis. Hanya ikon menu yang punya varian ini;
   `<Icon outline />` untuk nama lain jatuh ke ikon berisi. */
import o_lightbulb from '@material-symbols/svg-500/rounded/lightbulb.svg?raw'
import o_account_balance_wallet from '@material-symbols/svg-500/rounded/account_balance_wallet.svg?raw'
import o_candlestick_chart from '@material-symbols/svg-500/rounded/candlestick_chart.svg?raw'
import o_home from '@material-symbols/svg-500/rounded/home.svg?raw'
import o_receipt_long from '@material-symbols/svg-500/rounded/receipt_long.svg?raw'

/* Ambil semua <path d="…"> dari berkas SVG mentah. */
const G = (svg) => Array.from(svg.matchAll(/<path[^>]*\sd="([^"]+)"/g), (m) => m[1])

/* Ikon asisten AI (satu bintang berkilau, ujung membulat, sisi cekung seperti bintang di logo).
   Digambar sendiri di kanvas Material 960 yang sama, jadi bukan dari Material Symbols. */
const AI_SPARKLE = [
  'M490.8 -834.8Q565.2 -565.2 834.8 -490.8Q880.0 -480.0 834.8 -469.2Q565.2 -394.8 490.8 -125.2Q480.0 -80.0 469.2 -125.2Q394.8 -394.8 125.2 -469.2Q80.0 -480.0 125.2 -490.8Q394.8 -565.2 469.2 -834.8Q480.0 -880.0 490.8 -834.8Z',
]

/* Panah arus uang dan segitiga tren, digambar sendiri di kanvas Material 960 yang sama.
   Panah gemuk berujung bulat: `flow-in` (turun) = uang masuk, `flow-out` (naik) = uang keluar.
   Segitiga `trend-up`/`trend-down` hanya untuk perubahan angka (naik/turun), bukan arus uang.
   `arrow-up`/`arrow-down` bawaan Material tetap ada untuk keperluan umum (kirim, buka). */
const FLOW_OUT = ['M395.2 -500.0 L400.3 -499.5 L405.3 -497.9 L412.6 -493.3 L416.1 -489.5 L418.7 -485.0 L421.0 -476.7 L420.0 -459.8 L420.0 -240.2 L420.6 -231.7 L423.1 -221.1 L427.8 -210.4 L434.6 -200.8 L443.1 -192.7 L453.1 -186.4 L464.1 -182.2 L475.7 -180.2 L487.4 -180.5 L498.9 -183.1 L506.9 -186.4 L513.7 -190.4 L519.9 -195.2 L525.4 -200.8 L530.1 -207.0 L534.0 -213.9 L537.8 -224.1 L539.4 -231.7 L540.0 -240.2 L540.0 -459.8 L538.8 -474.9 L540.0 -481.8 L542.0 -486.5 L545.0 -490.8 L550.1 -495.5 L554.7 -497.9 L561.4 -499.8 L661.0 -500.1 L671.1 -501.7 L681.4 -505.6 L690.1 -511.1 L696.9 -517.5 L701.5 -523.6 L705.9 -531.9 L708.9 -541.7 L709.9 -549.3 L709.5 -558.7 L707.2 -568.6 L702.6 -578.7 L698.7 -584.3 L694.6 -588.9 L514.3 -766.1 L505.4 -772.4 L499.3 -775.3 L493.7 -777.2 L487.1 -778.6 L480.4 -779.0 L469.6 -778.0 L460.7 -775.3 L454.6 -772.4 L449.0 -768.8 L443.4 -764.0 L265.4 -588.9 L260.8 -583.6 L257.0 -578.0 L254.0 -571.8 L251.8 -565.4 L250.2 -556.1 L250.2 -548.4 L251.9 -538.4 L255.1 -529.6 L258.9 -522.9 L265.5 -515.0 L272.7 -509.1 L279.3 -505.2 L288.9 -501.7 L299.0 -500.1Z']
const FLOW_IN = ['M395.2 -460.0 L400.3 -460.5 L405.3 -462.1 L412.6 -466.7 L416.1 -470.5 L418.7 -475.0 L421.0 -483.3 L420.0 -500.2 L420.0 -719.8 L420.6 -728.3 L423.1 -738.9 L427.8 -749.6 L434.6 -759.2 L443.1 -767.3 L453.1 -773.6 L464.1 -777.8 L475.7 -779.8 L487.4 -779.5 L498.9 -776.9 L506.1 -774.0 L513.0 -770.1 L519.9 -764.8 L525.4 -759.2 L530.1 -753.0 L534.0 -746.1 L536.9 -738.9 L539.4 -728.3 L540.0 -719.8 L540.0 -500.2 L538.8 -485.1 L540.0 -478.2 L542.0 -473.5 L545.0 -469.2 L550.1 -464.5 L554.7 -462.1 L561.4 -460.2 L661.0 -459.9 L671.1 -458.3 L681.4 -454.4 L690.1 -448.9 L696.9 -442.5 L701.5 -436.4 L705.9 -428.1 L708.9 -418.3 L709.9 -410.7 L709.5 -401.3 L707.2 -391.4 L702.6 -381.3 L698.7 -375.7 L694.6 -371.1 L514.3 -193.9 L505.4 -187.6 L499.3 -184.7 L493.7 -182.8 L487.1 -181.4 L480.4 -181.0 L469.6 -182.0 L460.7 -184.7 L454.6 -187.6 L449.0 -191.2 L443.4 -196.0 L265.4 -371.1 L260.8 -376.4 L257.0 -382.0 L254.0 -388.2 L251.8 -394.6 L250.2 -403.9 L250.2 -411.6 L251.9 -421.6 L255.1 -430.4 L258.9 -437.1 L265.5 -445.0 L272.7 -450.9 L279.3 -454.8 L288.9 -458.3 L299.0 -459.9Z']
const TREND_UP = ['M515.3 -607.5 L509.4 -613.9 L504.8 -617.6 L499.8 -620.5 L491.6 -623.7 L482.9 -625.1 L474.2 -624.8 L468.4 -623.7 L462.9 -621.8 L457.7 -619.1 L452.8 -615.8 L446.5 -609.7 L272.2 -375.2 L269.1 -370.4 L265.6 -362.6 L263.8 -354.2 L263.5 -348.5 L264.4 -340.0 L267.0 -331.8 L271.1 -324.3 L276.6 -317.7 L280.9 -314.0 L285.6 -310.8 L293.4 -307.3 L299.0 -305.8 L307.5 -305.0 L652.5 -305.0 L661.0 -305.8 L666.6 -307.3 L671.8 -309.5 L676.8 -312.3 L681.3 -315.8 L687.2 -322.0 L690.4 -326.7 L694.0 -334.5 L696.1 -342.8 L696.5 -348.5 L696.2 -354.2 L695.1 -359.8 L693.4 -365.3 L689.5 -372.9Z']
const TREND_DOWN = ['M515.3 -352.5 L509.4 -346.1 L504.8 -342.4 L499.8 -339.5 L491.6 -336.3 L482.9 -334.9 L474.2 -335.2 L468.4 -336.3 L462.9 -338.2 L457.7 -340.9 L452.8 -344.2 L446.5 -350.3 L272.2 -584.8 L269.1 -589.6 L265.6 -597.4 L263.8 -605.8 L263.5 -611.5 L264.4 -620.0 L267.0 -628.2 L271.1 -635.7 L276.6 -642.3 L280.9 -646.0 L288.2 -650.5 L293.4 -652.7 L299.0 -654.2 L307.5 -655.0 L652.5 -655.0 L661.0 -654.2 L666.6 -652.7 L671.8 -650.5 L676.8 -647.7 L681.3 -644.2 L687.2 -638.0 L690.4 -633.3 L694.0 -625.5 L696.1 -617.2 L696.5 -611.5 L696.2 -605.8 L695.1 -600.2 L693.4 -594.7 L689.5 -587.1Z']

const ICONS = {
  home: G(m_home),
  chart: G(m_bar_chart),
  plan: G(m_lightbulb),
  users: G(m_group),
  trend: G(m_trending_up),
  invest: G(m_candlestick_chart),
  plus: G(m_add),
  cloud: G(m_cloud),
  'arrow-down': G(m_arrow_downward),
  'arrow-up': G(m_arrow_upward),
  'flow-in': FLOW_IN,
  'flow-out': FLOW_OUT,
  'trend-up': TREND_UP,
  'trend-down': TREND_DOWN,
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
  merge: G(m_merge),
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
  'apple-whole': G(m_nutrition),
  'ice-cream': G(m_icecream),
  'bread-slice': G(m_bakery_dining),
  'bubble-tea': G(m_emoji_food_beverage),
  'tv': G(m_tv),
  'plug': G(m_electrical_services),
  'couch': G(m_chair),
  'lipstick': G(m_brush),
  'glasses': G(m_eyeglasses),
  'watch': G(m_watch),
  'square-parking': G(m_local_parking),
  'road': G(m_add_road),
  'taxi': G(m_local_taxi),
  'helmet': G(m_sports_motorsports),
  'laundry': G(m_local_laundry_service),
  'broom': G(m_cleaning_services),
  'snowflake': G(m_ac_unit),
  'wifi': G(m_wifi),
  'pot-plant': G(m_yard),
  'skillet': G(m_skillet),
  'tooth': G(m_dentistry),
  'spa': G(m_spa),
  'brain': G(m_psychology),
  'first-aid': G(m_health_and_safety),
  'pen': G(m_draw),
  'freelance': G(m_work_history),
  'clipboard': G(m_assignment),
  'microphone': G(m_record_voice_over),
  'futbol': G(m_sports_soccer),
  'swimming': G(m_pool),
  'badminton': G(m_sports_tennis),
  'tent': G(m_camping),
  'festival': G(m_festival),
  'heart': G(m_favorite),
  'elderly': G(m_elderly),
  'wedding': G(m_celebration),
  'mosque': G(m_mosque),
  'church': G(m_church),
  'temple-hindu': G(m_temple_hindu),
  'temple-buddhist': G(m_temple_buddhist),
  'dice': G(m_casino),
  'gold': G(m_workspace_premium),
  'bitcoin': G(m_currency_bitcoin),
  'refund': G(m_assignment_return),
  'send-money': G(m_send_money),
  archive: G(m_archive),
  'swap-v': G(m_swap_vert),
}

export const hasIcon = (name) => Boolean(name && ICONS[name])

const OUTLINE = {
  home: G(o_home),
  plan: G(o_lightbulb),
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
  { key: 'apple-whole', label: 'Buah & sayur' },
  { key: 'ice-cream', label: 'Es krim & dessert' },
  { key: 'bread-slice', label: 'Roti & sarapan' },
  { key: 'bubble-tea', label: 'Boba & jus' },
  { key: 'tv', label: 'TV & streaming' },
  { key: 'plug', label: 'Elektronik' },
  { key: 'couch', label: 'Perabot' },
  { key: 'lipstick', label: 'Kosmetik' },
  { key: 'glasses', label: 'Kacamata' },
  { key: 'watch', label: 'Jam tangan' },
  { key: 'square-parking', label: 'Parkir' },
  { key: 'road', label: 'Tol & jalan' },
  { key: 'taxi', label: 'Taksi & ojek online' },
  { key: 'helmet', label: 'Helm & aksesori' },
  { key: 'laundry', label: 'Laundry' },
  { key: 'broom', label: 'Kebersihan' },
  { key: 'snowflake', label: 'AC & kipas' },
  { key: 'wifi', label: 'Internet' },
  { key: 'pot-plant', label: 'Taman' },
  { key: 'skillet', label: 'Peralatan dapur' },
  { key: 'tooth', label: 'Dokter gigi' },
  { key: 'spa', label: 'Salon & spa' },
  { key: 'brain', label: 'Kesehatan mental' },
  { key: 'first-aid', label: 'BPJS & asuransi kesehatan' },
  { key: 'pen', label: 'Alat tulis' },
  { key: 'freelance', label: 'Freelance' },
  { key: 'clipboard', label: 'Proyek' },
  { key: 'microphone', label: 'Seminar & acara' },
  { key: 'futbol', label: 'Sepak bola & futsal' },
  { key: 'swimming', label: 'Renang' },
  { key: 'badminton', label: 'Badminton' },
  { key: 'tent', label: 'Kemah & outdoor' },
  { key: 'festival', label: 'Konser & festival' },
  { key: 'heart', label: 'Pasangan' },
  { key: 'elderly', label: 'Orang tua' },
  { key: 'wedding', label: 'Pernikahan & hajatan' },
  { key: 'mosque', label: 'Masjid' },
  { key: 'church', label: 'Gereja' },
  { key: 'temple-hindu', label: 'Pura' },
  { key: 'temple-buddhist', label: 'Vihara' },
  { key: 'dice', label: 'Arisan & undian' },
  { key: 'gold', label: 'Emas' },
  { key: 'bitcoin', label: 'Kripto' },
  { key: 'refund', label: 'Refund' },
  { key: 'send-money', label: 'Kirim uang' },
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
