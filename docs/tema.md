# Tema & tampilan

Catatan keputusan desain supaya agen berikutnya tidak mengulang kesalahan yang sama.
Token ada di `src/styles/index.css`; perilaku tema (mode/aksen) ada di `src/lib/view/theme.js`.

**Keadaan sekarang: satu gaya permukaan.** Profil → Kustomisasi punya **Mode**
(Terang/Sistem/Gelap), **Warna aksen**, dan Suara. Pilihan mode disimpan di
`avara:theme`; nilai tak dikenal jatuh ke Sistem. Tema Kaca sudah dihapus total —
tidak ada pemilih Gaya, `data-style`, `avara:style`, atau material translusen.
Mengganti Mode memakai peralihan halus berbasis View Transitions (lihat "Peralihan tema").

## Token utama

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--base` (di `html`) | `#F2F3F7` | `#0f1528` | warna dasar halaman; `body` tetap transparan |
| `.bg-white` | `#FFFFFF` rata (tanpa radial) | `#1d243a`, **tanpa** gradient | semua kartu, sheet, modal. **Kecuali tombol di panel layar penuh di mode terang** (`html:not(.dark) [data-panel-full] button.bg-white`): radial dimatikan supaya tidak ada lapisan yang telat tergambar saat subtree diraster ulang di akhir animasi buka — lihat catatan "kedip putih" di `AGENTS.md` |
| `--surface` | `#FFFFFF` | `#1d243a` | permukaan penuh yang butuh opak (sheet, header, tombol kecil) |
| `--field` | `#FFFFFF` | `#232a44` | input, select, textarea |
| `--line` | `rgba(15,23,42,.06)` | `rgba(255,255,255,.09)` | garis dan border |
| `--skel` | `rgba(15,23,42,.08)` | `rgba(255,255,255,.10)` | tulang kerangka muat (*skeleton*) di `BersamaSkeleton.jsx`. Token, bukan warna langsung, supaya ikut mode gelap; denyutnya `animate-pulse motion-reduce:animate-none` |
| `--shadow` | `0 1px 1px` + `0 10px 40px -14px` | `0 10px 60px -28px` | bayangan kartu |
| `--chip` | `a600` 10% | `atd` 12% | latar ikon/chip lembut |
| `--edge` | transparan | transparan | garis dalam (tidak dipakai) |

Kelas `.surface` adalah nama baru dari `.glass-strong`; nilainya sama dengan
`--surface` dan dipakai sheet, header, dan tombol kecil. Jangan menghapus
`!important` di aturan turunannya.

### Token widget Ringkasan (`.wgt`)

Dipakai hanya oleh halaman Ringkasan (rencana di `docs/redesign-ringkasan.md`). Kelasnya `.wgt` (sudut 28, tanpa border,
latar `--surface`), `.wgt-tint`, `.wgt-solid`, `.wgt-pos`, `.wgt-neg`, `.wgt-warn`, dan `.wgt-ink` untuk teks label di atas tint.
**Jangan memakai `.bg-white` untuk widget baru** dan jangan mengubah `.bg-white` demi widget.

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--wgt-tint` | `--a100` | `--atd` 16% di atas `--surface` | latar kartu berwarna lembut (Anggaran) |
| `--wgt-ink` | `--a600` | `--atd` | teks label di atas tint |
| `--wgt-solid` | `--a600` | `--db1` | kartu berwarna penuh (Total Kekayaan) |
| `--wgt-on-solid` | `#fff` | `#fff` | teks di atas kartu solid |
| `--wgt-bar` | `--a200` | `--atd` 26% di atas `--surface` | batang strip pengeluaran harian (Siklus ini) |
| `--wgt-bar-on` | `--a500` | `--atd` | batang hari ini |

Kelas tambahan Fase 2: `.wgt-wide` (padding 18 untuk kartu selebar baris; `.wgt` saja 16) dan `.ring-track-wgt` (trek cincin berwarna `--surface`, dipakai `Ring thick`).

Tint hijau, merah, dan kuning tidak punya token sendiri: `.wgt-pos`, `.wgt-neg`, `.wgt-warn` mencampur `--pos`, `--neg`, `--amber`
(12-14%) ke `--surface`, jadi ikut mode gelap dan AMOLED. Kontras teks di atas semua tint dan semua aksen (terutama kuning,
yang `--a600`-nya gelap) diperiksa di Fase 4.

### Token dock navigasi (`.dock`)

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--dock-bg` | `rgba(255,255,255,.88)` | `rgba(29,36,58,.92)` | permukaan pil dock & rail — translusen, **tanpa blur** |
| `--dock-edge` | `rgba(15,23,42,.06)` | `rgba(255,255,255,.10)` | garis tepi pil |
| `--dock-pill` | `a500` 12% | `atd` 16% | pil indikator tab aktif |
| `--dock-lit` | `rgba(255,255,255,.92)` | `rgba(255,255,255,.10)` | highlight spekular `inset 0 1px 0` |
| `--dock-shadow` | `0 16px 34px -18px rgba(15,23,42,.30)` + `0 2px 6px -2px rgba(15,23,42,.08)` | `0 16px 40px -20px rgba(0,0,0,.72)` + `0 2px 8px -2px rgba(0,0,0,.45)` | bayangan melayang pil dock |

Kelasnya `.dock`, `.dock-indicator`, `.dock-indicator-rail`, `.dock-scrim`, `.dock-row` di akhir
`src/styles/index.css`. Perubahan tema cukup menimpa token ini; jangan mengubah kelas atau menyalin
markup ke komponen lain. Aksen hanya dipakai pil indikator dan tombol Catat — hover baris
`.dock-row` netral (`--ink` 6%), dan baris profil di rail dipisah garis, bukan kartu, karena
permukaannya sama dengan rail.

### Kaca beku (frosted glass) — dock HP dan SegTabs

Dock HP (`Dock.jsx`, kelas `.dock-glass`) dan semua SegTabs (`.dock-seg`) memakai kaca beku:
`backdrop-filter: blur(22px) saturate(170%)` dengan latar `--dock-glass-bg` (putih 55% / `#1d243a` 55%) dan
tepi `--dock-glass-edge`. **Blur ada di pseudo-elemen `::before` (z-index -1, `isolation: isolate`),
bukan di `<nav>`.** Pil indikator dan tombol dilukis di atas lapisan itu, jadi gerakan pil tidak ikut
masuk ke area yang di-blur. Larangan lama "jangan `backdrop-filter` di elemen nav" tetap berlaku untuk
elemen nav itu sendiri. Rail (laptop) tidak berubah: tetap `--dock-bg` tanpa blur.

Belum pernah diuji di perangkat: kedip lama muncul saat nav memakai blur langsung. **Uji di HP asli
(Chrome Android) sebelum rilis**, termasuk gulir cepat di Ringkasan/Riwayat dan pindah tab. Kalau
kedip muncul, hapus blok "Kaca beku" di `src/styles/index.css` — dock dan SegTabs kembali ke `--dock-bg`.
`prefers-reduced-transparency` dan browser tanpa `backdrop-filter` otomatis memakai permukaan lama.

Tombol Catat bukan lagi bagian dari kapsul dock: lingkaran 64 px (56 px di bawah 360 px) di kanan kapsul.

`body::before` memakai empat lapis gradasi aksen: radial `a400` 16% di kiri atas, radial 10% di
20% 12%, linear 140° 8%, dan radial 4% di tengah atas. Semuanya tipis — kanvas tetap terbaca
netral, bukan diwarnai aksen.

**Mode gelap tidak memakai gradasi itu sama sekali**: aturan `.dark body::before
{ background-image: none }` mematikannya, jadi kanvas gelap rata `--base` (`#0f1528`). Alasannya
panel Profil (dan sheet penuh lain) berlatar opak `--base` dan tidak terkena lapisan gradasi, jadi
pendar membuat tepi panel terbaca sebagai kotak yang nadanya beda dari halaman di belakangnya; selain
itu nada kanvas ikut berubah tiap aksen ColorPicker. Terukur di 390 px: `::before` `none`, piksel
latar `rgb(13,19,36)` (sama di kiri-atas, tengah, kaki layar, dan kanan) untuk aksen biru, kuning,
maupun merah — tanpa pendar; kartu tetap `#1d243a`. Mode terang **tidak** diubah: `::before` masih
empat lapis gradasi dan aksennya masih terbaca (`#E4EAF5`-an di kiri atas).

**Permukaan kartu juga rata di gelap.** `background-image` kartu gelap
(`.dark .bg-white`), kolom isian (`input/select/textarea.bg-white`), dan lapisan `.hero-wash`
semuanya `none`; kartu hanya dibedakan dari kanvas oleh `--shadow` + garis `--line`.
Terukur di Riwayat gelap 390 px: piksel di dalam hero dan di dalam kartu biasa
`rgb(29,36,58)` **identik** di empat kedalaman (50/70/90/120 px), sama untuk aksen biru dan kuning.
Mode terang tidak berubah (hero masih bergradasi `rgb(244,247,252)` → `rgb(235,241,252)`).

Catatan: nilai lama (kanvas = `--lbase`, gradasi 58%/46%, kartu gelap campuran aksen 30%) **sudah
tidak berlaku**. Angka di tabel di atas yang dipakai kode. Token `--glass`/`--glass-strong` era Kaca
sudah dihapus; penggantinya `--surface`.

### Segmen kontrol (`.dock-seg`, SegTabs) — gaya One UI 9

Jalur kapsul `--chip` tanpa garis tepi + pil aktif `--surface` dengan bayangan lembut (gelap:
aksen 24% di atas `--surface`, tanpa bayangan). Aksen hanya lewat `--chip` dan teks aktif
`text-brand-600`, jadi ikut semua aksen dan kedua mode. Font tidak diubah. Berlaku untuk semua
pemakai `.dock-seg`, termasuk navigator bulan di Riwayat. Pil tetap satu elemen yang digeser
`transform`, mekanismenya tidak berubah.

### Pendar hero (`.hero-wash`)

Dipakai **lima** tempat: kartu Total Kekayaan (Ringkasan), "Total tabungan bersama" (daftar
Bersama), "Saldo Tabungan" (detail tabungan), "Saldo Bersih" (Riwayat), dan "Nilai Portofolio"
(Investasi). Kelimanya `bg-white` + lapisan `.hero-wash`. Lapisannya `<div class="hero-wash">` absolut di dalam kartu, bukan warna dasar
`bg-white`: kalau digabung ke `.bg-white`, aturan `.dark .bg-white`
(spesifisitasnya lebih tinggi) yang menang. Kartu pembungkus wajib `relative overflow-hidden`, isi
kartu wajib `relative` supaya tetap di atas lapisan.

| Tema | Resep | Hasil terukur (aksen biru) |
|---|---|---|
| Terang | radial `a400` 28% (1100×380 di `50% -95%`) + linear `transparent 36% → a400 20%` | atas `#FFFFFF` → bawah `#E8EFFC`; luminansi tetap ±0,86–1,00, jadi aksen hanya menambah **warna** |
| Gelap | **`background-image: none; box-shadow: none`** — pendar hero dimatikan, kartu hero sama rata dengan kartu lain (`#1d243a`) | piksel di dalam hero `rgb(29,36,58)` di empat kedalaman (50/70/90/120 px), identik dengan kartu biasa dan tidak berubah antar aksen |

Resep gelap yang lama (radial `a500` 30% di tepi atas + linear putih 3,5% → hitam 17% + inset)
**sudah tidak dipakai**; angkanya disimpan sebagai catatan: atas `#29375C` (L 0,040) → dasar
`#1D243A` (L 0,018) → bawah `#1A2033` (L 0,015). Alasan resep itu dulu dibalik: `a400` 20% di bawah
kartu menaikkan kecerahan `#1d243a` → `#2D3C5D` sehingga sumber cahaya terlihat dari bawah dan kartu
terbaca berkabut. Sekarang pilihannya rata total, jadi tidak ada arah cahaya sama sekali.

Catatan yang mahal kalau dilupakan:

- `--a500` tetap dipakai di tempat lain, **bukan** `--atd`. `atd` sudah dicampur 52% putih, jadi
  pada alfa rendah ia hanya menambah terang dan hue-nya hilang — aksen kuning berubah jadi abu-abu
  (terukur `#3F4147`, nyaris tanpa kuning).
- Jangan menghidupkan pendar hero di gelap tanpa permintaan pemilik: kartunya akan beda nada dari
  kartu biasa, dari panel penuh, dan dari kanvas yang sudah rata.
- Ini satu-satunya tempat yang boleh melewati batas "gradasi tipis 4–16%" (aturan 8), karena
  lapisannya menutupi satu kartu, bukan seluruh kanvas — dan sekarang hanya di mode terang.

Pembanding resep gelap ada di `/mockups/hero-wash.html` (`?theme=dark&acc=merah&hero=A|B|C`):
A = pendar penuh (aksen sampai tengah kartu), B = resep gelap lama, C = netral tanpa aksen. Ketiganya
sekarang **historis** — di aplikasi, mode gelap memakai `none` (kartu rata).

**Kartu pendek.** Kartu "Saldo Bersih" di Riwayat hanya ±152 px (kartu Ringkasan ±200 px), jadi ia
mengambil bagian teratas pendar yang paling kuat. Sampel piksel tegak di tengah kartu
(`mockups/riwayat-live.html`, aksen biru):

| Versi | atas | tengah | bawah |
|---|---|---|---|
| Terang | `#EAF0FB` L 0,868 | `#F2F6FC` L 0,918 | `#E2EBFA` L 0,825 |
| Gelap (sekarang) | `#1D243A` L 0,018 | `#1D243A` L 0,018 | `#1D243A` L 0,018 |
| Gelap s.d. `ca88cff` (tidak dipakai) | `#2E477F` L 0,066 | `#233462` L 0,037 | `#1B2A50` L 0,025 |

Dua baris terakhir sengaja disimpan: angka lama itu yang membuat permukaan gelap terasa "menyala",
dan sekarang diganti rata total. Terukur ulang di `mockups/riwayat-live.html` (390 px): piksel hero
gelap `rgb(29,36,58)` di kedalaman 50/70/90/120 px, sama untuk aksen biru maupun kuning, dan sama
dengan kartu biasa di halaman yang sama.

## Peralihan tema

Ganti Mode memanggil `withThemeTransition(fn)` (`src/lib/view/theme.js`) dan melakukan
`setState` + `setTheme` di dalam `flushSync`, supaya keadaan React (pil `SegTabs`) sudah final saat
snapshot baru diambil.

1. **Jalur utama: View Transitions API.** Perubahan DOM terjadi di dalam callback
   `document.startViewTransition`; yang dianimasikan hanya dua gambar snapshot (lama →
   baru, crossfade **260 ms**). Tidak ada repaint penuh per frame, jadi tidak ada kedip.
   Chrome 111+ / Safari 18+.
2. **Fallback** (browser tanpa VT): kelas `html.theme-fade` menyalakan transisi warna
   `FADE_MS`. Jangan mengganti ini dengan animasi `clip-path`/lingkaran: tepi raster itulah
   penyebab kedip putih yang sudah pernah dikejar.
3. **Dilewati** (perubahan langsung, tanpa animasi) bila `prefers-reduced-motion` atau masih ada
   transisi lain (kunci `busy` bersama navigasi lapisan, lihat `src/lib/view/vt.js`).
4. Durasi CSS `::view-transition-old/new(root)` **wajib** sama dengan `FADE_MS` (260 ms).
   Animasi hanya `opacity`; `mix-blend-mode: normal` supaya snapshot tidak saling
   menggelapkan.
5. Perubahan mode dari OS saat `Terang/Sistem/Gelap = Sistem` juga lewat jalur ini, tetapi
   hanya bila tab sedang terlihat; tab latar belakang langsung diterapkan.

## Navigasi di dalam lapisan

Ganti tampilan **di dalam** panel/sheet yang sudah terbuka memakai `navTransition(kind, fn)`
(`src/lib/view/vt.js`). Mekanismenya sama dengan peralihan tema (snapshot View Transitions),
jadi tidak ada repaint penuh per frame. **Gestur geser vertikal tetap milik buka/tutup panel** —
jangan dipakai untuk pindah halaman di dalamnya.

1. **`push` / `back`** — snapshot bergeser horizontal (lama ke `-30%`/`100%`, baru masuk
   dari `100%`/`-30%`, 300 ms). **Hanya untuk panel penuh** (Profil → Edit/Kustomisasi/
   Cadangan/Keamanan/Hapus data): saat panel penuh terbuka dock tersembunyi, jadi tidak
   ada chrome yang ikut bergeser. Saat `back`, halaman lama dicat **di atas** halaman baru
   (`z-index`), karena bawaan browser menaruh snapshot baru paling atas.
2. **`fade`** — silang-pudar 260 ms memakai keyframe tema. Dipakai untuk ganti isi sheet
   dan halaman di dalam tab: Kelola (daftar ↔ form), AddWallet (`pick` ↔ `new`),
   Investasi (portofolio ↔ riwayat jual), Hutang & Piutang, dan Transaksi berulang.
   Dock/header yang identik tidak terlihat berubah.
3. **Tidak dipudarkan saat menggeser.** Dua snapshot geser yang saling bertumpuk dan
   sama-sama transparan menghasilkan hantu dobel; keyframe `nav-push-*`/`nav-back-*`
   hanya mengubah `transform`.
4. **Dilewati** (perubahan langsung) bila `prefers-reduced-motion`, `panel-opening`, atau
   transisi lain masih berjalan. `panel-opening` dipasang `Modal` selama animasi buka
   (520 ms panel penuh, 340 ms sheet) — mengganti isi di tengah animasi buka menghasilkan
   snapshot setengah jadi.
5. `flushSync` dipanggil di dalam callback VT supaya snapshot baru memuat halaman tujuan.
   Tanpa itu React menunda commit dan kedua snapshot berisi DOM lama.
6. **Jangan** memakai `clip-path` untuk navigasi: itu penyebab pita raster/kedip yang sudah
   pernah dikejar. Browser tanpa VT hanya menerapkan perubahan state tanpa animasi — tetap benar.

## Aturan yang mudah bikin rusak

1. **`html` yang punya warna latar, `body` wajib transparan.** Gradasi ada di `body::before`
   (`position: fixed; z-index: -1`). Kalau `body` diberi `background-color` opak, gradasi tertutup
   dan semua permukaan berubah jadi rata. Bug ini pernah terjadi (commit `00fe18a`, diperbaiki di
   `44a6422`).
2. **Jangan menambah warna latar langsung di komponen.** Permukaan memakai kelas `.bg-white`
   global. Butuh permukaan berbeda? Buat kelas baru, jangan mengubah `--surface` global.
3. **Kartu gelap netral `#1d243a`, bukan campuran aksen.** Aturan `.dark .bg-white` tidak boleh
   diberi fill berwarna atau gradient; semua permukaan gelap rata dan dibedakan lewat garis +
   bayangan.
4. **Bilah menu bawah adalah dock translusen** (`.dock`, token `--dock-*`), bukan `.nav-glass`.
   Geometri: pil **64 px** radius 30, margin bawah 12 px, pil indikator 44 px (radius **14**) yang
   lebarnya mengikuti isi, FAB Catat 52 px terangkat 18 px (total 94 px dari tepi layar +
   `safe-area-inset-bottom`). Radius 14 dipakai, bukan kapsul penuh 22: label tab duduk rendah
   (dasarnya 5 px di atas tepi pil), dan pada radius 22 lengkung tepi memotong ujung bawah huruf
   pertama/terakhir label panjang. **Jangan memasang `backdrop-filter` di elemen nav** — pil
   indikator bergerak, blur di sana akan di-snapshot ulang tiap frame.
5. **Jangan menghapus `!important` pada `.surface`** — dipakai modal dan sheet layar penuh.
6. **Warna teks/permukaan selalu lewat token:** `text-ink`, `text-muted`, `border-line`,
   `bg-brand-*`, `brand-100`, `text-pos/neg`, `bg-neg`. Hex langsung hanya untuk warna khusus
   (mis. chip status hijau/kuning) yang sudah ada contohnya.
7. **Uji dengan aksen merah.** Merah paling mudah "bocor" ke latar; kalau merah aman, aksen lain
   aman.
8. **Gradasi latar sengaja tipis (4–16%), dan di mode gelap tidak ada sama sekali.** Percobaan
   mencampur aksen 58% membuat seluruh layar terasa diwarnai aksen dan ditolak; jangan menaikkan
   angkanya tanpa diminta. Di gelap `.dark body::before` mematikan gradasi kanvas, dan
   `.dark .hero-wash` + kartu gelap (`.dark .bg-white`) memakai
   `background-image: none` supaya permukaan rata `#1d243a` seperti panel Profil — jangan
   menghidupkannya lagi tanpa permintaan pemilik. Satu-satunya pengecualian yang tersisa: lapisan
   `.hero-wash` di **mode terang** (satu kartu, bukan kanvas) — lihat bagian "Pendar hero" di atas.
9. **Kedip saat ganti tab masih belum diketahui sebabnya** (lihat log `AGENTS.md`, commit
   `4b0913c`); ganti **tema** sekarang dijaga `withThemeTransition` + `flushSync` (lihat
   "Peralihan tema") — jangan menggantinya dengan animasi `clip-path`. Jangan menambah
   `backdrop-filter` di lapisan yang **sedang dianimasikan**; jangan mengulang percobaan yang sudah
   di-revert tanpa riset di perangkat.
   Dugaan terkuat sekarang: `body` memakai `min-height: 100dvh`, dan `dvh` ikut berubah saat address
   bar Chrome mobile buka/tutup — pindah tab mengubah tinggi dokumen, viewport dihitung ulang, satu
   frame ter-paint ulang. Karena itu nilainya diganti **`100svh`** (tinggi viewport "kecil", tidak
   berubah). Belum terbukti; buktinya diambil dengan `?navdebug=1` (`src/components/layout/NavDebug.jsx`:
   garis magenta tepi layar + bacaan `visualViewport`). Kalau `vv` berubah tepat saat kedip, arah
   perbaikannya ada di viewport, bukan di CSS permukaan. Jangan mengembalikan `100dvh` tanpa bukti
   baru.

## Cara memeriksa cepat

- `npm run dev`, lalu Profil → **Kustomisasi**: ganti Mode (Terang/Sistem/Gelap) dan Warna aksen
  (uji Merah + Biru). Hanya ada satu gaya permukaan; tidak boleh ada kontrol Gaya.
- Peralihan tema: VT dipakai, snapshot baru sudah memuat kelas `dark` + pil aktif
  (flushSync), luminansi tiap bingkai berada di antara awal/akhir (tanpa kilat putih), fallback
  `theme-fade`, dan `prefers-reduced-motion` melewati animasi.
- Navigasi di dalam lapisan (`navTransition` + `Modal`): kelas dan keyframe `nav-push-*`/
  `nav-back-*`, snapshot baru sudah memuat halaman tujuan (flushSync), halaman lama di
  atas saat back, silang-pudar sheet tanpa kelas arah, guard `panel-opening`,
  `prefers-reduced-motion`, dan fallback tanpa VT.
- Grafik bisa di-scrub: gestur memilih titik yang benar, pilihan bertahan setelah jari dilepas,
  tombol **Terbaru** bekerja, dan angka/tanggal/delta hero ikut berubah (termasuk masker).
  `data-no-swipe` pada grafik interaktif mencegah gestur tab merebut seretannya.
- Halaman yang padat: Ringkasan (hero Total Kekayaan + kartu kecil + anggaran), Riwayat (daftar
  panjang), Bersama (kartu aksen besar), dan Profil (layar penuh).
- Uji flicker: ganti tab, buka/tutup panel Profil (lingkaran) dan Catat (geser), buka ColorPicker,
  buka sheet/modal, dan gulir halaman panjang.
- Mockup statis, screenshot pembanding, dan probe CDP sudah dihapus bersama folder `mockups/`;
  rujukan `/mockups/...` di berkas ini hanya catatan sejarah pengukuran.
- Di Windows PowerShell, `npm` polos bisa diblokir execution policy; pakai `npm.cmd run lint` dan
  `npm.cmd run build`.

## Riwayat keputusan

| Commit | Isi |
|---|---|
| `00fe18a` | `html` diberi warna latar untuk menutup pita putih di mode gesture (menimbulkan efek samping) |
| `44a6422` | `body` dibuat transparan agar gradasi kembali; tema gelap dirombak |
| `348f88e` | gradasi dicampur warna dasar; nav dapat `.nav-glass` |
| `a65e241` | gelap dinaikkan ke `#0E1524`, kartu lebih terang, bayangan dua lapis |
| `50a912b` | gelap dapat warna lagi: gradasi 46% + kartu campuran aksen 26% (hasil yang disetujui saat itu) |
| `4b0913c` | percobaan perbaikan kedip di-revert; keadaan kembali ke `9bb86ea` |
| `2c43062` | **gaya Kaca dinonaktifkan sementara**, semua tampilan dipaksa Klasik, pemilih Gaya dilepas |
| `7bc0b1d`…`efded8e` | kanvas dijadikan netral `#f7f8fa` + glow aksen tipis; gradasi aksen diturunkan ke 2–16%; dark mode lebih dalam dan kartu netral `#1d243a` |
| `961c64b`…`68e3ddb` | Ringkasan jadi hero Total Kekayaan + sparkline; saldo/investasi jadi kartu kecil; kartu anggaran maksimal 2 kategori yang ada progres |
| (dock) | navigasi ditulis ulang: dock melayang translusen **tanpa blur** (pil 72 px radius 30, pil indikator meluncur, FAB Catat terangkat 17 px) + rail laptop bertoken sama; `body` pindah ke `100svh` sebagai dugaan perbaikan kedip |
| (hero-wash) | pendar kartu Total Kekayaan & Total tabungan bersama dipindah ke satu kelas `.hero-wash`. Mode gelap dibalik: pendar `a500` di tepi atas + cahaya netral dari atas, badan kartu menggelap ke bawah (dulu aksen `a400` 20% di bawah kartu membuatnya berkabut dan sumber cahaya terlihat dari bawah) |
| (hero-wash, Riwayat) | `.hero-wash` dipakai kartu "Saldo Bersih" di Riwayat (konsumen keempat, tinggi ±152 px). Resep tidak berubah; angka sampel kartu pendek dicatat di bagian "Kartu pendek". Tidak ada token baru, `--chip`/`--chip2` dipakai apa adanya untuk chip jenis dan chip lembar filter |
| (hero-wash, Investasi) | `.hero-wash` dipakai hero "Nilai Portofolio" (konsumen kelima). Resep tidak berubah; tinggi kartu 320 px: 176,5 px (tanpa baris) / 207,75 px (satu baris) / 244,75 px (dua baris) — **sebelum** garis nilai ditambahkan. Badge untung/rugi memakai `--ok-bg`/`--alert-bg` yang sudah ada, bukan token baru |
| (Investasi, garis hero) | garis nilai portofolio 30 titik di kaki hero memakai aksen `--a400` (gradasi 26% → 0 + polyline 2,2 px `vector-effect`), **bukan** hijau/merah — sinyal untung/rugi sudah dipegang badge, dan aksen kustom dari ColorPicker tidak bisa diberi pasangan hijau/merah. Menempel tepi dalam kartu (`-mx-5 -mb-5`, lebar `calc(100%+2.5rem)`) sehingga hanya menambah **44 px** (56 px garis − 20 px padding bawah + 8 px jarak): 320 px jadi 251,75 px (satu baris) / 288,75 px (dua baris). Warna ditulis lewat `style`, bukan atribut presentasi (`stroke="var(--a400)"` tidak resolve). Garis tetap tampil saat angka disamarkan |
| (Investasi) | filter jenis memakai `SegTabs` (pil `.dock-indicator`; latar tombol tidak pernah berubah, jadi tidak ada kedip), tombol halaman 2 teks + satu ikon, dan kotak tinted `bg-brand-100` di kartu aset diganti baris hairline + chip untung/rugi `--ok-bg`/`--alert-bg`. Tidak ada token baru; wadah daftar aset wajib `grid-cols-1` + `min-w-0` per sel |
| (Profil, animasi) | panel Profil tidak lagi "foto → cakram polos → melebar": foto 56 px di panel ikut bergerak dari avatar header (shared element WAAPI) bersama `clip-path` **540 ms** `cubic-bezier(.22,.61,.25,1)` (tanpa overshoot, ekor panjang), dan fade isi saat membuka dihapus. `scale(1.015)` di kontainer scroll dibuang (transform di scroller = rasterisasi ulang tiap frame). Foto dinaikkan `position: relative; z-index: 20` **selama animasi** supaya tidak masuk ke belakang header sticky `z-10` bertulisan "Profil" (turun lagi setelah buka selesai; saat menutup dibiarkan sampai panel dilepas). Tidak ada token/warna baru; tutup 440 ms `cubic-bezier(.4,0,.2,1)`, panel memudar mulai 55% + isi memudar 280 ms `linear`, dan Dashboard menahan panel 460 ms |
| (kanvas gelap) | `.dark body::before { background-image: none }` — kanvas gelap rata `#0f1528` tanpa pendar aksen. Alasan: panel Profil/sheet penuh berlatar opak `--base` dan tidak terkena lapisan gradasi, jadi pendar membuat tepi panel beda nada dari halaman; nada kanvas juga ikut berubah tiap aksen ColorPicker. Terukur 390 px: latar `rgb(13,19,36)` identik di empat titik untuk aksen biru/kuning/merah, kartu tetap `#1d243a`, `::before` `none`. Mode **terang tidak diubah** (gradasi tetap) dan `.hero-wash` tidak disentuh |
| (permukaan gelap rata) | lanjutan dari baris di atas: kartu gelap (`.dark .bg-white`), kolom isian (`input/select/textarea.bg-white`), dan `.hero-wash` semuanya `background-image: none` (+ `box-shadow: none` di hero-wash). Kelima hero jadi `#1d243a` sama seperti kartu biasa; pembedaannya lewat ukuran, tipografi, dan garis. Terukur 390 px di Riwayat gelap: hero & kartu `rgb(29,36,58)` identik di kedalaman 50/70/90/120 px, sama untuk aksen biru/kuning; terang tetap bergradasi (`rgb(244,247,252)` → `rgb(235,241,252)`). Tidak ada token baru |
| (hero kosong) | hero Ringkasan tanpa data tidak lagi menempel di tepi bawah kartu: pembungkus isi dapat `pb-5 lg:pb-7` **hanya** saat sparkline tidak dirender. Terukur `?empty=1`: jarak tinta ke tepi kartu 21 px (320/390) dan 29 px (1280), dan 1 px (garis tepi saja) bila `padding-bottom` dicabut — bukti kausal. Kartu yang punya grafik tidak berubah |
| (animasi panel, buka/tutup) | keluhan pemilik pada panel Catat: "tidak halus, asal animasinya tidak sesuai letak tombol". Tiga penyebab diperbaiki tanpa mengubah bentuk lingkaran: (1) `EASE_OPEN` `cubic-bezier(.22,.61,.25,1)` punya kemiringan awal 2,77× kecepatan rata-rata → pada 54 ms radius sudah ±280 px, jadi asal tombol tak terbaca; diganti `cubic-bezier(.35,.12,.2,1)` (0,34×) dengan `DUR_CLIP` 540 → **460 ms**. Terukur di harness 390 px: pada ~15% durasi radius baru ±116 px dari 749 px. (2) Panel menutup dulu mulai memudar di 55% durasi (radius masih ±173 px), jadi terbaca hilang di tengah layar; sekarang opak sampai **80%** lalu 0 di akhir, isi memudar **340 ms** — cakram terlihat mendarat di tombol. (3) Frame pertama dijamin lewat `fill: 'backwards'` pada animasi `clip` buka (tanpa itu ada peluang satu frame panel penuh sebelum `startTime` WAAPI selesai). Geometri asal sudah benar dan tidak diubah: pusat lingkaran frame pertama & terakhir = pusat tombol, selisih **0,00 px** di 390 px dan 1280 px |
| (animasi panel Catat, geser) | baris `fade` di bawah **diganti** ini: permintaan pemilik "ganti animasi panel Catat jadi slide up/down". Panel Catat (dan ubah transaksi) sekarang memakai pasangan kelas yang sudah ada — `anim-swipe` 300 ms `cubic-bezier(.32,.72,.24,1)` `backwards` (`translate3d(0,100%,0)` → `none`) saat buka, `anim-swipe-out` 240 ms `cubic-bezier(.4,0,.2,1)` `forwards` saat tutup. Prop `reveal` di `Modal` **dihapus** (mode dipilih dari `origin` saja: ada asal → lingkaran Profil, tidak ada → geser) dan `@keyframes panel-in/panel-out` + `.anim-panel*` ikut dibuang. Alasan geser aman terhadap kedip lama: bug-nya adalah **tepi `clip-path`** yang menyuruh Chrome meraster hanya daerah terlihat (pita 256 px tergambar kosong satu frame); `translate3d` menggeser panel utuh, jadi tidak ada tepi yang meminta raster bertahap. Keyframe berakhir `transform: none`, jadi lembar `position: fixed` di dalam panel tetap menempel viewport (terukur: lembar wallet left 0, selebar layar, menempel bawah). **Jangan dikembalikan ke `clip-path`**; kalau kedip muncul lagi, langkah berikutnya keyframes sendiri (slide + `opacity` 0→1 di ±40% pertama), bukan menambah tambalan warna. Tidak ada token warna baru |
| (animasi panel Catat, fade — sudah tidak dipakai) | reveal `clip-path` untuk panel Catat **ditinggalkan**: pita raster Chrome (256 px) yang baru dimasuki tepi lingkaran sempat tergambar kosong satu frame (baris ubin di y 137/187/237/287/337 pada 390×780 → "kategori 8 seterusnya berkedip, 2 baris atas aman"). Tiga ronde menambal warna/komposisi (`dd35969`, `a84ff11`, dua aturan `[data-panel-full]` di berkas ini) dan satu ronde memaksa raster lebih dulu (`b494478`) tidak menyembuhkan. Sekarang `Modal` punya prop `reveal`: Catat memakai **`'fade'` di ukuran penuh** — `.anim-panel` 220 ms `ease-out` `backwards` / `.anim-panel-out` 180 ms `ease-in` `forwards`, tanpa `transform`/`will-change`. Fade tidak punya tepi, jadi raster yang telat hanya tampak lebih pudar, bukan putih. **Profil tetap lingkaran** (460/440 ms) — aturan `[data-panel-full]` (tint opak, gradasi tombol dimatikan) tetap dipakai panel Profil. Tidak ada token warna baru |
| (navigasi di dalam lapisan) | permintaan pemilik: animasi untuk pindah tampilan **di dalam** panel/sheet yang sudah terbuka, tanpa memakai gestur geser vertikal (itu milik buka/tutup). Solusi hibrida lewat View Transitions bersama: `src/lib/view/vt.js` mengekspor `navTransition(kind, fn)` + kunci `busy` yang dipakai bersama `withThemeTransition`. `push`/`back` = snapshot bergeser horizontal 300 ms, **hanya panel penuh** (Profil: `go`, `goBack`, popstate) karena dock tersembunyi; saat back halaman lama di atas (`z-index`) dan snapshot tidak dipudarkan (hindari hantu dobel, `old` geser `-30%`). `fade` = silang-pudar 260 ms (keyframe tema) untuk Kelola, AddWallet, Investasi, Hutang & Piutang, Transaksi berulang, dan menu Kelola di Dashboard. `flushSync` di dalam callback VT supaya snapshot baru final. Guard `html.panel-opening` dipasang `Modal` 520 ms (penuh) / 340 ms (sheet) agar ganti isi tidak memotret panel setengah jadi. Dilewati saat reduced-motion / transisi lain; fallback tanpa VT tetap mengganti tampilan tanpa animasi. Bukti CDP (probe sudah dihapus): keyframe & kelas arah benar, snapshot final, z-index back, silang-pudar tanpa kelas arah, guard + reduced-motion + fallback lulus |
| (hapus tema Kaca) | permintaan pemilik: "hapus tema kaca". Seluruh jalur gaya dihapus — `avara:style`, `getStyle`/`setStyle`/`STYLES`/`GLASS_ENABLED`, `data-style`, kelas `.glass*`, `no-blur`/`glass-wait`/`glass-in`, `glassReady` di `Modal`, material blur dock/panel, dan semua mockup/probe/screenshot Kaca. `--glass-strong`/`.glass-strong` diganti `--surface`/`.surface`; nilai token gelap era Klasik dilipat ke `.dark`. Profil → Kustomisasi kini hanya Mode + Warna aksen + Suara. Peralihan tema/navigasi tetap memakai View Transitions. |
| (One UI, terang) | permintaan pemilik: kiblat desain iOS terbaru / One UI 9. Kanvas terang jadi rata `#F2F3F7` (`html:not(.dark) body::before { background-image: none }`), `.bg-white` dan `.hero-wash` terang tanpa gradasi/pendar — sama rata seperti gelap. Ini **menggantikan** catatan lama "mode terang tidak diubah", "pendar hero terang", dan "gradasi 4–16%" di atas. `--radius-3xl` 1,75rem (28 px) di `@theme`, jadi semua `rounded-3xl` ikut lebih bulat. Header HP: kapsul tiga tombol dipecah jadi tiga ikon terpisah; judul besar (`TITLES`, 34 px) kini juga ada di Ringkasan. Mode Atur Ringkasan: ikon mata diganti `Switch` |
| (One UI, Atur tampilan + tumpukan) | mode Atur Ringkasan ditulis ulang jadi daftar baris (`EditList`): pegangan seret (pointer events, `touch-action: none` hanya di pegangan; panah atas/bawah di pegangan sebagai jalur tanpa gestur), sakelar sembunyikan, segmented ukuran per kartu, tanpa pratinjau kartu; baris kartu setengah lebar tampil satu kolom di mode atur. `moveTo()` di `lib/ringkasan.js` (dites di `test:ringkasan`). `CardStack`: tinggi wadah mengikuti slide yang tampil (diinterpolasi saat digeser; `overflow-y-hidden`, `pb-3` untuk bayangan) — dulu memakai slide tertinggi dan meninggalkan ruang kosong di bawah kartu pendek. Anggota tumpukan hanya kartu yang tingginya hampir sama — Siklus ini, Hutang & piutang, Tujuan tabungan (`stackable` di `WIDGETS`); Saldo/Investasi (setengah lebar) tidak ikut. Perubahan tinggi karena isi (ganti tab Anggaran/Arus kas/Saran, data masuk) dianimasikan halus lewat `setHeight` (`lib/smooth.js`, 260 ms, mati bila `prefers-reduced-motion`); saat digeser jari tinggi mengikuti jari (interpolasi per frame, tanpa transisi; lihat baris (tumpukan, geser)). `AnimatedHeight` menganimasikan tab `CycleCard` di luar tumpukan dan otomatis diam di dalamnya (konteks `InStack`) supaya dua animasi tidak bertumpuk |
| (Redesign rincian + atur tampilan) | Halaman rincian Total Kekayaan, Total Saldo (`WalletDetail`), dan Arus kas kini panel layar penuh (`KELOLA_FULL`) dengan bahasa tampilan yang sama: `SummaryCard`, `ShareBar`, `GroupCard`, `ListRow` di `DetailParts.jsx`; nominal semuanya lewat `maskedRupiah` (rincian saldo dulu tidak tersamar). `CashflowChart` (area, garis nol, titik awal/akhir/terendah) dipakai kartu dan panel arus kas; status aman/menipis/minus jadi satu pil (`CashflowStatus`). Mode Atur: `EditBar` tidak lagi sticky dan dipindah ke paling atas (kartu "Hari ini" disembunyikan selama mengatur); `EditList` menggulir halaman otomatis saat baris diseret mendekati tepi layar, posisi dihitung dalam koordinat dokumen supaya baris tetap menempel di jari, dan baris yang diangkat diberi cincin aksen `CardStack` menembus padding halaman sampai tepi layar (`-mx-4 px-4`, jarak antar-slide = padding; pembungkus Ringkasan di Dashboard ikut menembus) dan slide yang menjauh memudar (`.stack-fade`, timeline gulir CSS) agar kartu tinggi tidak terlihat terpotong saat wadah menyusut; kartu Siklus tidak punya judul zona supaya sejajar dengan kartu lain di tumpukan |
| (tumpukan, geser) | permintaan pemilik: geser antar kartu tumpuk terasa patah-patah, lalu desain "tinggi dipasang saat snap selesai" terasa delay; sekalian judul zona "Kekayaan" dihapus (kartu sudah menulis "Total Kekayaan") dan tumpukan dibuat melingkar. Penyebab patah-patah: `onScroll` di `CardStack` membaca `offsetLeft` tiap event (layout sinkron karena event sebelumnya menulis `height`) dan `fade` menulis `transform: scale()` + opacity tiap frame (raster ulang kartu - kelas bug yang sama dengan catatan `scale(1.015)` di baris Profil). Sekarang: stride/tinggi diukur sekali lewat `ResizeObserver`; `scroll` hanya memperbarui titik dan menjadwalkan satu `requestAnimationFrame` yang menulis tinggi interpolasi tanpa transisi (mengikuti jari; biaya yang tersisa: satu layout per frame, bukan layout sinkron + raster); pudar slide pindah ke timeline gulir CSS `.stack-fade` (`animation-timeline: view(inline)`, opacity saja, tanpa scale, mati saat reduced-motion). Melingkar: kartu terakhir disalin di depan dan kartu pertama di belakang (salinan `inert` + `aria-hidden`); begitu gulir snap di salinan (`scrollend`, cadangan timer 160 ms, hanya bila posisi sudah bulat), `scrollLeft` dilompatkan ke kartu aslinya - isi identik, jadi tidak terlihat; tanpa salinan `scroll-snap` mati di ujung. Bukti CDP harness sementara 390 px (kartu 152/232/192 px): mulai di kartu asli (374 px = 1 langkah), tinggi 152 px; seret 3,2 -> 3,8 langkah menghasilkan tinggi 178/172/166 px (mengikuti jari); berhenti di tengah (3,8) tidak melompat; dari salinan depan (4 langkah) lompat ke 374 px, titik 1, tinggi 152 px; dari salinan belakang (0) lompat ke 1122 px, titik 3, tinggi 192 px; tombol titik juga mendarat di 1122 px dengan opacity kartu aktif 1 dan tetangga 0. Rasa di perangkat sentuh tetap dinilai pemilik |
| (One UI, header dua keadaan) | permintaan pemilik: di One UI header tidak bisa berhenti di tengah, begitu judul besar digulir sedikit ia langsung menutup jadi judul kecil; di Avara header mengikuti jari 1:1 sehingga judul besar dan kecil sempat tampil menumpuk dan judul kecil melayang di atas avatar. `OneHeader` kini dua keadaan (aturan murni di `lib/view/headerSnap.js`, dites `tests/test-header.mjs`): gulir > **8 px** menutup (tinggi area judul turun ke jarak tempel baris aksi, **500 ms** `cubic-bezier(.2,0,0,1)`, emphasized Material 3), membesar lagi hanya saat isi sampai paling atas (<= **1 px**, atau tarik ke bawah di atas). Judul besar memudar **150 ms** (accelerate) dulu, judul kecil masuk **280 ms** (decelerate) setelah jeda **220 ms** (sebaliknya saat membesar: kecil keluar 120 ms, besar masuk 300 ms setelah 200 ms), jadi tidak pernah menumpuk. Tidak ada token/warna baru; `overflow-anchor: none` di scroller; `prefers-reduced-motion` pindah tanpa animasi. Ikon cari di baris aksi Dashboard (`.hdr-pop`) muncul **400 ms** `cubic-bezier(.05,.7,.1,1)` skala .7 → 1 + geser 12 px tanpa pantulan, hilang **200 ms** accelerate. Subtitle Ringkasan tak lagi terpotong (lebar pembungkus penuh). Bukti harness Chromium 392 px: gulir 5 px tetap besar; 12 px menutup dalam ±150 ms dengan tumpang tindih judul 0 dan pusat judul kecil = pusat avatar (28 px); naik ke 30 px dan 2 px tetap kecil, 0 px membesar. Rasa di perangkat sentuh tetap dinilai pemilik |
| (One UI, header: snap setelah jari lepas) | permintaan pemilik: header dua keadaan terasa melompat, karena begitu gulir lewat **8 px** (jari masih menempel) tinggi area judul langsung dianimasikan menutup. Sekarang `OneHeader` tidak mengganti keadaan selama jari menempel: `touchstart` menandai `touching`, judul besar dan isi bergulir biasa (tinggi area tetap), dan `scroll` hanya memanggil `earlyBar` (judul kecil + latar bilah boleh muncul lebih awal begitu judul besar seluruhnya di balik bilah, `titleUnderBar` dengan histeresis 16 px, tanpa mengubah tinggi). Snap dijadwalkan `touchend`/`touchcancel` + **`SETTLE_MS` 120 ms** tanpa kejadian gulir (menunggu luncuran), lalu `settle` memakai aturan lama (`nextCollapsed`: > 8 px menutup, <= 1 px membuka); kalau masih dalam kunci animasi, ditunda. Penutupan memakai `keptScroll`: selama tinggi area judul menyusut (`getBoundingClientRect` tiap rAF, mengikuti transisi CSS 500 ms), `scrollTop` dikurangi sebesar penyusutan (minimal 2 px) sehingga isi yang sudah di bawah judul tetap diam di layar; gulir kecil membuat isi meluncur naik ke posisi akhir. Handler `touchmove` (tarik 14 px membesarkan seketika) dihapus: tarik ke bawah di paling atas lalu lepas membesarkan lewat `settle`; roda tetikus tetap membesarkan seketika. Sentuhan baru menghentikan kompensasi gulir. Tidak ada token/warna baru. Rasa di perangkat sentuh tetap dinilai pemilik |
| (One UI, header: pudar ikut gulir + snap lebih halus) | permintaan pemilik: selama jari menempel judul besar harus memudar dan judul kecil masuk mengikuti gulir (berbalik saat digulir naik), dan animasi snap lebih halus. Selama jari menempel `follow()` menulis `--bt/--tp/--bb` langsung dari `scrollTop` lewat `fadeLevels(y, fadeR)` (tanpa transisi): judul besar habis pada **separuh** jarak, baru judul kecil masuk (tak pernah bersamaan), latar bilah mulai di **40%**. `fadeR` = `fadeRange`: jarak gulir sampai dasar judul besar seluruhnya di balik bilah (dasar judul = `regionTop + safeTop + (full - safeTop)/2 + h1/2`, bilah = `safeTop + 56`, dikurangi 20 px), minimal 32 px (83 px di layar tinggi tanpa poni). Hanya berlaku saat keadaan masih BESAR; keadaan KECIL tidak membesarkan judul di tengah halaman (judul besar di sana menimpa isi). Saat snap, `paint()` mengganti nilai dan transisi opacity bersamaan, jadi pudar menyambung dari nilai terakhir (besar keluar **140 ms**, kecil masuk **260 ms** setelah jeda **170 ms**; sebaliknya kecil keluar 110 ms, besar masuk 280 ms setelah 170 ms). Tinggi area judul tidak lagi transisi CSS, tapi digerakkan rAF (`runAnim`): `--hh` dan `scrollTop` ditulis pada frame yang sama, kurva `SNAP_EASE` **cubic-bezier(.3, 0, .1, 1)** (awal landai, endapan panjang), **450 ms** (kunci 490 ms); tinggi yang dibaca ulang tiap frame dari rect dihapus. Sentuhan di tengah gerak menghentikan animasi (`stopAnim`), `settle()` melanjutkan ke tinggi tujuan setelah jari lepas; `run()` ditunda selama animasi. Tidak ada token/warna baru. Rasa di perangkat sentuh tetap dinilai pemilik |
| (One UI, header: keadaan terakhir antar menu) | permintaan pemilik: pindah menu (Ringkasan, Riwayat, Investasi, dst.) membuat header melompat bila keadaan terakhir menu asal (mini) berbeda dengan keadaan tersimpan menu tujuan (besar, gulir 0): `OneHeader` bersama itu memulihkan gulir tiap menu lewat Dashboard, lalu `settle` menyamakan header dengan posisi gulir, jadi membesar/mengecil dengan animasi. Sekarang header **mengikuti keadaan terakhir**: Dashboard memberi `viewKey={tab}`; pada commit pindah menu `arrive()` (efek layout kedua, setelah efek utama) menyimpan `{ y, h }` menu asal ke `winView.memo`, mengukur ulang (`fit`), memasang header sesuai `winView.mini` (hanya bila menu tujuan bisa digulir: mode `snap`; menu pendek tetap besar tanpa menghapus keadaan terakhir), lalu menaruh gulir menu tujuan di `arrivalScroll(y, h, H) = max(0, y + H - h)` supaya isinya tetap di tempat yang sama terhadap layar. Menu yang belum pernah digulir mendarat di gulir 0 dengan header kecil (`pinned`): `nextCollapsed(..., hold)` menahannya kecil sampai pengguna menarik ke bawah lalu melepas jari (`touchmove` >= 14 px di paling atas menandai `pulled`; roda tetikus ke atas membesarkan seketika); `pinned` hilang begitu gulir > 1 px. Menu yang ditinggalkan dalam keadaan kecil dan dalam bisa tetap tampil kecil walau menu asalnya besar (header besar tidak mungkin pada gulir dalam). `winView` ada di tingkat modul karena efek utama dipasang ulang saat `right` berganti (detail Bersama), dan `run(true)` menahan header kecil di gulir 0 bila `winView.mini`. Pemulihan gulir per menu di Dashboard hanya berlaku di laptop (`desktopNow`). Tidak ada token/warna baru. Rasa di perangkat sentuh tetap dinilai pemilik |
| (One UI, header: selalu besar saat pindah menu) | permintaan pemilik: menggantikan baris di atas. Pindah menu kini SELALU mendarat di gulir 0 dengan header besar, tidak lagi mengikuti keadaan terakhir menu asal, dan gulir per menu tidak diingat di HP (di laptop tetap lewat `scrollByTab`). Agar peralihan dari header kecil tidak melompat, `arrive()` (efek layout kedua, `viewKey`) menghentikan animasi berjalan, mencatat tinggi area judul saat itu (`from`), memasang keadaan besar lewat `fit()` (dengan `arriving` supaya `fit` tidak memaksa pudar instan di mode non-snap), menaruh gulir di 0, lalu bila `from` berbeda dari tinggi tujuan memasang `from` kembali dan menjalankan `runAnim(to, false)` (kurva `SNAP_EASE`, 450 ms) bersama `paint(false, true)` (judul kecil keluar cepat, judul besar masuk menunggu gerak hampir selesai), sehingga isi menu baru turun halus mengikuti header yang membesar. Pindah menu lagi di tengah gerak melanjutkan dari tinggi saat itu. Gulir saat animasi diabaikan lewat `lockUntil`, dan sentuhan di tengah gerak menghentikannya lalu `settle` melanjutkan ke tinggi besar. `arrivalScroll`, `winView.memo`, dan `winView.y/h` dihapus; `winView.mini` tinggal untuk memulihkan header kecil setelah panel ditutup (`run(true)`). `prefers-reduced-motion`: pindah tanpa animasi. Tidak ada token/warna baru |

Tampilan default yang berlaku sekarang adalah hasil perombakan `2c43062`…`68e3ddb` dengan satu gaya
permukaan. Jangan mengembalikan Kaca, `data-style`, atau kartu gelap berwarna aksen tanpa permintaan
pemilik.

### Bilah navigasi HP (Material 3) — `Dock.jsx`

Dock HP tidak lagi kaca beku melayang. Sekarang bilah penuh di dasar layar (`.nav-bar`): permukaan solid
`a500` 8% di atas `--surface`, garis tepi atas `--dock-edge`, tanpa blur (jadi tidak ada risiko kedip saat gulir).
Isi menunya sama dengan varian Dock: empat menu `NAV_ITEMS_MOBILE` di `items.js` (Ringkasan, Riwayat, Rencana, Kekayaan), tanpa tombol Pengaturan; foto profil di header yang membukanya. Pilihan Dock/Klasik hanya mengganti bentuk bilah, bukan layout menu. Label selalu tampil;
penanda aktif `.nav-pill` 60 x 30 memakai `--dock-pill`; tinggi bilah ±62 px. Tombol Catat: FAB persegi membulat 52 px di kanan
atas bilah; **tahan 400 ms** membuka menu cepat (Scan struk, Transfer, Pemasukan, Pengeluaran). Menu itu mendorong satu entri riwayat
(kunci `fab`), jadi back menutup menu dulu; pilihan menunggu popstate sebelum membuka panelnya. Petunjuk "Tahan + untuk pilihan cepat"
tampil sekali (`avara:hint-tahan`). Kelas `.dock-glass`,
`.dock-indicator`, dan `.dock-scrim` tidak dipakai Dock HP lagi (Rail dan SegTabs tetap memakai `.dock` / `.dock-seg`).
Kamera dan Kelola dikeluarkan dari header HP; pencarian + kamera pindah ke kolom Cari di bawah foto profil. Header laptop
dan Rail tidak berubah. Saat header HP jadi mini, kolom Cari ikut terlipat (slot `fold` di `OneHeader`: tingginya dianimasikan bersama tinggi judul; isinya meluncur naik ke balik baris aksi sambil mengecil ke skala .94 dan memudar, bukan memudar di tempat; selama jari menempel ia bergulir biasa dan baru melipat setelah jari dilepas) dan diganti ikon cari di kanan baris aksi (sejajar foto profil; muncul lewat `data-mini="true"` di akar `OneHeader`, bukan lagi dihitung dari posisi gulir). Saat membesar, judul kecil keluar **90 ms** (accelerate) dulu, baru judul besar masuk **210 ms** setelah jeda **90 ms** (kolom Cari meluncur turun bersama tinggi area judul), jadi tak ada saat keduanya terlihat bersamaan. Judul kecil di sebelah foto profil dimulai **80 px** dari tepi kiri (jarak 16 px dari foto, sama dengan jarak dari panah kembali). Padding bawah halaman 8,5 rem supaya FAB tidak menutupi isi terakhir.

## Kalau mengubah token

1. Ubah angka di `src/styles/index.css` (dan `theme.js` bila menyangkut perilaku, bukan angka).
2. Ambil screenshot sebelum/sesudah: Terang + Gelap, aksen Merah + Biru.
3. Tambahkan baris di tabel riwayat di atas, sebutkan alasannya.
4. `npm run lint` (0 error) dan `npm run build` wajib lulus.

## Fase 4: kontras widget Ringkasan (v3.4.1)

Diperiksa dengan skrip hitung untuk 3 mode (terang, gelap navy, AMOLED) x 6 aksen (biru, hijau, kuning, lilac, oranye, merah):
teks `--ink`, `--muted`, `.wgt-ink`, `--pos`, `--neg`, `--amber` di atas permukaan, tint aksen, `.wgt-pos`, `.wgt-neg`, `.wgt-warn`,
dan teks putih (juga 82%) di atas `.wgt-solid`. Semua >= 4,5:1 setelah penyesuaian berikut:

| Token | Sebelum | Sesudah | Alasan |
| --- | --- | --- | --- |
| `--wgt-tint` (gelap) | aksen 16% | aksen 12% | `--muted` di atas tint hanya 4,1 sampai 4,4:1 |
| `.wgt-pos`, `.wgt-neg` | 12% | 10% | `--pos` di atas tint terang 4,47:1 |
| `.wgt-warn` | 14% | 12% | `--neg` dan `--muted` di atas pita Hari ini |
| `--wgt-solid` (kuning, terang) | `--a600` | `#6F5500` | teks putih 82% hanya 4,0:1 |

Teks kartu solid tetap putih, bukan `--on-accent`: `--on-accent` untuk aksen kuning gelap, sedangkan `--wgt-solid` kuning sudah gelap.
`.gauge-track` dan `.ring-track-wgt` di mode gelap dan AMOLED lebih terang dari `--surface` supaya lintasannya tidak hilang di atas tile.
Aksen kustom (`applyTheme`) tidak ikut diperiksa.
