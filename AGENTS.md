# Avara — panduan untuk agen AI

Baca ini sebelum mengubah apa pun. Perbarui bagian **Status** setiap selesai satu pekerjaan.

## Arah
- Avara = React + Vite + Tailwind + Supabase. **Tidak ditulis ulang** (versi Flutter dihentikan karena terlalu lama).
- APK dibuat dengan **Capacitor 8** (`id.avara.app`) dari kode web yang sama.
- **Web/PWA di Vercel harus tetap berjalan** selama migrasi. Kode khusus Android dibungkus `Capacitor.isNativePlatform()`, perilaku web tidak berubah.
- Fitur native ditambahkan satu per satu, mulai dari yang tidak jalan di APK atau tidak bisa di PWA.

## Cara kerja
- Perubahan diserahkan sebagai **satu file patch** untuk `git apply`, tanpa zip atau berkas tambahan.
- Patch sudah menaikkan versi (`npm run versi`) dan berisi entri `CHANGELOG.md` berbahasa awam.
- Commit dan push lewat `commit.bat`.
- Berkas memakai akhiran baris CRLF (kecuali `.githooks/`).
- Fungsi database baru (`security definer` atau bukan) wajib `revoke all ... from public, anon` lalu `grant execute ... to authenticated` di migrasinya. Tanpa itu fungsi bisa dipanggil peran `anon`. Fungsi trigger dan tugas terjadwal tidak diberi `grant` sama sekali (lihat `20261223120000_kunci_fungsi_rpc.sql`).

## Build APK
- Workflow `.github/workflows/apk.yml`, hasilnya artifact `Avara-apk` (release, bertanda tangan).
- Secrets keystore: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD` (alias `avara`). Keystore tidak boleh diganti atau di-commit.
- Secrets: `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_GOOGLE_CLIENT_ID`.
- Folder `android/` **tidak di-commit**, dibuat ulang tiap build (`npx cap add android`). Izin atau pengaturan Android harus ditambahkan lewat langkah di workflow atau skrip, bukan diedit manual.

## Status (diuji di HP, 17 Des 2026, v4.4.9)
| Hal | Kondisi |
|---|---|
| Buka aplikasi | Normal |
| Galeri | Jalan |
| Tampilan atas/bawah | Aman, tetapi teks saat digulir tembus ke status bar |
| Login Google | Gagal: setelah login masuk ke PWA, tidak kembali ke APK |
| Mic / suara | Dikerjakan di v4.5.5, menunggu uji |
| Pindai Struk (kamera) | Belum jalan |
| Gestur back | Langsung keluar aplikasi |

Di v4.5.1 sudah dikerjakan back, status bar, dan izin kamera (`src/lib/view/native.js`, `scripts/android-setup.mjs`); sudah lolos uji di HP (17 Des 2026), begitu juga keystore.

v4.5.3: login Google di APK lewat browser HP + tautan `id.avara.app://login` (`src/lib/auth/oauth.js`); URL itu harus ada di Supabase → Redirect URLs. Login sudah lolos uji di HP.

v4.5.4: pembaruan dari dalam APK lewat GitHub Releases (`src/lib/view/apkUpdate.js`), service worker dimatikan di APK. **Menunggu uji di HP.** Google Drive (`drive.js`) masih memakai skrip web; ditangani di v4.5.7.

v4.5.5: suara di APK memakai pengenal suara bawaan HP (`@capacitor-community/speech-recognition`, izin `RECORD_AUDIO`, kode di `src/lib/view/voice.js`; Web Speech API tidak ada di WebView). Ikon APK diganti logo Avara: `npx cap add android` selalu membuat ikon bawaan Capacitor, jadi PNG ikon disimpan di `scripts/android-icons/` dan ditimpakan oleh `scripts/android-setup.mjs` (render ulang dari `public/pwa-512.png` dan `public/pwa-maskable-512.png` bila logo berubah). **Menunggu uji di HP.** Suara jawaban asisten (`speak.js`, `speechSynthesis`) belum diperiksa di APK.

v4.5.6: build Vercel gagal karena bundel utama > 2 MiB (batas workbox), diperbaiki dengan `maximumFileSizeToCacheInBytes` di `vite.config.js` (build APK tidak kena karena service worker dimatikan). Halaman rilis GitHub kini berisi catatan versi terbaru (`scripts/release-notes.mjs`, dipanggil `apk.yml`); data untuk pembaruan APK disimpan di komentar HTML di akhir isi rilis, dibaca `readReleaseBody` (`src/lib/util/changelog.js`).

## Urutan pengerjaan
1. **Back dan status bar.** `@capacitor/app` (`backButton` → mundur satu langkah, keluar hanya di layar utama). Beri latar pada area status bar.
2. **Kamera.** Izin `CAMERA` di manifest; kode ada di `src/lib/scan/camera.js`.
3. **Keystore tetap** (disimpan di GitHub Secrets) supaya APK baru menimpa yang lama.
4. **Login Google.** Buka di browser sistem, kembali lewat deep link; daftarkan URL itu di Supabase. Kode: `src/App.jsx`, `src/lib/auth/guest.js`. Cek juga Google Drive (`src/lib/data/drive.js`, memakai skrip web GSI).
5. **Suara.** Pengenal suara native menggantikan Web Speech API, izin `RECORD_AUDIO`. Kode: `src/lib/view/voice.js`.
6. **Fitur yang tidak bisa di PWA.** Daftarnya belum ditentukan pemilik proyek.

v4.5.7: izin Google Drive di APK lewat browser HP, karena jendela izin GIS tidak jalan di WebView: `drive.js` (`nativeToken`) membuka Google di browser, Google kembali ke `{VITE_APP_URL}/drive-callback.html` (`public/drive-callback.html`), halaman itu meneruskan ke `id.avara.app://drive#access_token=…`, dibaca `handleDriveReturn` (didaftarkan `native.js`). Token berlaku ±1 jam tanpa refresh, jadi cadangan otomatis di APK hanya jalan selama token masih ada; selebihnya pengingat. **Butuh pengaturan sekali:** secret GitHub `VITE_APP_URL` (alamat situs Vercel tanpa garis miring akhir) dan, di Google Cloud → Credentials → klien web → Authorized redirect URIs, tambahkan `{VITE_APP_URL}/drive-callback.html`. **Menunggu uji di HP.** "Simpan ke file" (`saveBackupFile`, unduhan `<a download>`) belum diperiksa di APK.

v4.5.8: kelancaran APK. Panel penuh dari avatar memakai cakram `transform` (`liteAnim` di `Modal.jsx`), bukan `clip-path`; blur lembar dipasang setelah lembar diam (`.scrim-lazy`); toast z-index 200 dan mulai dari status bar (`html.native`). Web tidak berubah kecuali z-index toast. **Menunggu uji di HP.**

v4.6.0: bilah navigasi Klasik naik 8 px (`Dock.jsx`, web ikut). Kelancaran APK lanjutan: blur lembar tidak lagi ditunda 340 ms, melainkan lapisan sendiri yang diam (`.sheet-blur`, dipakai `SheetModal` di `Modal.jsx` dan `BottomSheet`), lapisan gelapnya tanpa blur; animasi hias di belakang panel/lembar/tur dijeda selagi `html.scroll-locked` (`scrolllock.js`) atau `html.guide-on` (`GuideTour.jsx`) aktif, kecuali yang di dalam `[role=dialog]`; Guide: gambar topik di daftar tidak bergerak (`art-diam`) dan tur mengecek posisi sorotan tiap ±120 ms setelah diam. **Menunggu uji di HP.** v4.6.1: tur Guide yang berjalan tersendat diperbaiki di `GuideTour.jsx`: sorotan digerakkan langsung lewat DOM (`paintSpot`, transform) tanpa render React dan tanpa transisi selagi target bergerak (`data-follow`), elemen target di-cache, sudut dibaca sekali; state kartu baru berubah setelah target diam 3 frame. v4.6.2: tur Guide dibaca per ±80 ms (bukan tiap frame); sorotan dan kartu bergerak lewat transisi `transform` di compositor, bayangan penggelap `100vmax` (bukan 9999 px). Bila gulir Pengaturan masih tersendat, kandidat berikutnya: animasi tinggi header (`runAnim` di `OneHeader.jsx`, 450 ms) dipersingkat di APK.

v4.7.5: Pengaturan → Catat dari notifikasi (khusus APK, `NotifPage.jsx`). Plugin Capacitor lokal `AvaraNotif` + pendengar notifikasi ditulis di `scripts/android-native/` dan dipasang `scripts/android-setup.mjs` (menimpa `MainActivity.java` bawaan, menambah layanan dan izin `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` ke manifest). Parser teks notifikasi: `src/lib/finance/notifTx.js` (tes `tests/test-notif-tx.mjs`); baru ShopeePay (`com.shopee.id` dan `com.shopeepay.id` menampilkan teks kembar, digabung). Usulan tidak pernah tersimpan otomatis: tombol Catat membuka form Catat terisi, dan notifikasi baru ditandai selesai (`prefill.afterSave`) setelah tersimpan. Dompet lain butuh contoh teks notifikasi aslinya dulu. Layar Mulai otomatis (Xiaomi) dan dialog baterai belum pernah diuji di HP. **Menunggu uji di HP.**

v4.7.6: sidik jari di layar kunci (khusus APK). Plugin lokal `AvaraBio` (`scripts/android-native/AvaraBioPlugin.java`, BiometricPrompt, hanya biometrik KUAT) memakai dependensi `androidx.biometric:biometric:1.1.0` yang disisipkan `scripts/android-setup.mjs` ke `android/app/build.gradle` beserta izin `USE_BIOMETRIC`. Sengaja BUKAN WebAuthn/passkey: di WebView Capacitor tidak andal (rpId `localhost`, tanpa Digital Asset Links). Status disimpan di `avara:lock-bio:<uid>` terpisah dari konfigurasi PIN (`lib/auth/lock.js`: `bioOn`, `bioBlocked`, `bioNeedPin`); sidik jari gagal 3 kali (`BIO_MAX_GAGAL`) memblokirnya sampai PIN benar. Dialog muncul otomatis saat layar kunci tampil (`LockScreen.jsx`), saklar di Keamanan & Privasi (`LockSettings.jsx`) meminta satu sidik jari dulu sebelum menyala. Sidik jari hanya jalan pintas PIN, tingkat keamanannya sama (kunci tampilan). **Menunggu uji di HP**; face unlock Xiaomi tergolong lemah sehingga tidak diterima.

v4.7.x: kelola kategori. Kategori buatan pengguna bisa diarsipkan (`categories.archived_at`, migrasi `20261221110000_kategori_arsip.sql`) dan dipulihkan dari layar "Diarsipkan" di tab Kategori (`CategoryList.jsx`, `ArchivedCategories`; dialog `ArchiveCategory` di `CategorySheets.jsx`). Kategori arsip disembunyikan dari semua pemilih aktif (Catat, Anggaran, Berulang, Impor, Ubah massal, saran), dari `findSimilar` (`kategoriMirip.js`), dan dari opsi pengganti saat Hapus/Gabung. Lembar opsi kategori kini menampilkan statistik (jumlah transaksi sepanjang masa + total bulan ini, `countCategoryUse`) dan "Lihat transaksi" yang membuka Riwayat terfilter kategori itu (callback `onOpenTransactions` → `riwayatFocus` di Dashboard → prop `focusTxs` Riwayat, yang menyetel ulang filter lain dan melebarkan rentang tanggal ke seluruh riwayat). Pemulihan menolak nama yang bentrok dengan kategori aktif sejenis; ganti nama dari daftar arsip tidak punya induk lembar.

v4.8.2: kategori BAWAAN (barisnya milik bersama, tak boleh diubah) bisa disembunyikan dan diganti ikonnya lewat tabel per pengguna `category_prefs` (migrasi `20261221120000_kategori_pref.sql`; klien tetap jalan bila belum dijalankan). Saat memuat, `applyPrefs` (`src/lib/finance/kategoriPref.js`) menjadikan bawaan yang disembunyikan SAMA dengan kategori arsip (`archived_at` terisi + `arsip_bawaan`), jadi semua penyaring arsip yang sudah ada ikut bekerja. Pulihkan dan ikon memilih tabel menurut `user_id`. Preferensi ini belum masuk cadangan JSON. Peringatan anggaran melewati kategori arsip; filter kategori Riwayat tetap memuat arsip berlabel "(arsip)".

v4.8.8: kode dirapikan, perilaku tidak berubah. `pages/Riwayat.jsx` dipecah ke `components/riwayat/` (`format.js`, `gaya.js`, `SheetHead`, `FilterOption`, `ChangeChip`, `Donut`, `FlowChart`, `CategoryCard`). `styles/index.css` kini hanya memuat font + Tailwind lalu `@import` bagian-bagiannya di `styles/` (`tema`, `dasar`, `pembuka-masuk`, `snackbar`, `perpindahan`, `amoled`, `navigasi`, `form-bersama`, `asisten`, `impor`, `widget`); URUTAN import = urutan aturan lama, jangan ditukar karena memengaruhi kaskade. `lib/impor/impor.js` dan `lib/chat/voiceAsk.js` jadi pintu masuk yang meneruskan ekspor dari modul per tugas (daftarnya di komentar awal tiap berkas), jadi impor lama dan tes tetap jalan; berkas baru tidak boleh saling mengimpor melingkar (`askVoice` dan `answerVoice` sengaja satu berkas karena saling memanggil). Keluaran CSS build identik dan seluruh `tests/` memberi hasil sama seperti sebelum dipecah (`test-voice-niat.mjs` melaporkan 4 gagal sejak sebelumnya). Calon berikutnya: `ImportTransactions.jsx`, `Dashboard.jsx`, `AddTransaction.jsx`, `Settings.jsx`, `Investasi.jsx` (satu komponen besar berisi puluhan `useState`), dan `rowsFromPdfPages` (±300 baris dalam satu fungsi).
v4.9.1: catat cepat tanpa membuka aplikasi (khusus APK). Ubin "Catat Avara" di panel pengaturan cepat (`scripts/android-native/AvaraCatatTile.java`) dan dua pintasan tahan-lama ikon (Catat pengeluaran / pemasukan, `scripts/android-icons/xml/shortcuts.xml`), semuanya membuka `id.avara.app://catat?jenis=keluar|masuk`. Tautan dibaca `src/lib/view/catatLink.js` (dipasang di `native.js`), Dashboard membuka form Catat setelah data siap; PIN tetap berlaku karena Dashboard ter-mount di bawah layar kunci. Manifest dan sumber daya ditambahkan `scripts/android-setup.mjs`. **Menunggu uji di HP** (ubin harus ditambahkan sendiri lewat panel pengaturan cepat → ikon pensil).

v4.9.2: catat cepat lewat balasan notifikasi (khusus APK). Saklar "Balas dari notifikasi" di Pengaturan → Catat dari notifikasi memunculkan notifikasi tetap dengan kolom balas (`AvaraCatatCepat.java`; penerima `AvaraBalasReceiver.java`, boot `AvaraBootReceiver.java`; izin POST_NOTIFICATIONS di Android 13+). Teks yang diketik ("-5000 kopi tunai") masuk antrean `avara_notif` yang sama dengan notifikasi ShopeePay sebagai item `paket: 'avara-balas'`, dibaca `src/lib/finance/notifBalas.js` dengan `parseChat` bersama, dan jadi USULAN di halaman yang sama (diperiksa dulu di form Catat; teks tak terbaca tetap muncul sebagai "Tidak terbaca", tidak dibuang). Balasan tidak pernah basi. `useBalasanNotif` memberi toast "N catatan cepat menunggu dicek" saat aplikasi dibuka. Tes: `npm run test:balas`. **Menunggu uji di HP.**

v4.9.4: ketikan bebas di notifikasi "Catat cepat" dipahami Avara AI. Balasan yang gagal dibaca parser chat (`notifBalas.js`) dikirim ke `paham` lewat `askNiat` (jalur yang sama dengan catat suara) oleh `src/lib/finance/notifBalasAi.js`, dijalankan `notifBalasRun.js` saat Avara dibuka (`useBalasanNotif.js`) dan saat halaman Catat dari notifikasi dimuat. Hasil diingat per item di `localStorage` (`avara:balasai:<uid>`, 14 hari); gagal/offline tidak diingat. Tetap USULAN, tanggal lampau diberi tanda "beda hari". Tes: `npm run test:balas-ai`. **Menunggu uji di HP.**

v4.9.5: Avara AI jadi satu halaman percakapan (`components/ui/AvaraAiPage.jsx`), menggantikan pil ketik dan kartu jawaban yang melayang (`VoiceAnswerCard.jsx` tidak dipakai lagi, `VoicePill` tinggal mode tahan). Terbuka dengan ketuk tombol AI atau otomatis saat ada jawaban; entri riwayatnya berkunci `aipage` (`useVoiceUi.js`: `aiPage`, `closeAiPage`), terpisah dari pil (`ai`). `voiceAnswer` tetap jawaban TERBARU (dipakai `pickVoice`, `actVoice`, konteks lanjutan); riwayat pesannya dikumpulkan `pages/dashboard/useAiThread.js` (ucapan/ketikan lewat `thread.ask`, pembungkus `onVoice`; mulai ulang bila didiamkan 30 menit). Dikte di halaman ini: batang berhenti mengirim, silang membatalkan (`stopDictationSend`, `cancelDictation`). **Menunggu uji di HP.**
