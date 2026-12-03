# Changelog

Semua perubahan penting pada Avara (Dompetku) dicatat di sini. Satu versi = satu commit/push.

Cara kerjanya:
- Tulis catatan perubahan di bawah **`## [Belum dirilis]`**, dikelompokkan dengan judul `### Ditambah`, `### Diubah`, `### Diperbaiki`, `### Dihapus`.
- Saat `git commit`, hook (`.githooks/pre-commit`) menaikkan versi satu langkah di `package.json` dan `package-lock.json`, lalu memindahkan isi "Belum dirilis" ke judul versi baru. Bila kosong, dibuatkan catatan otomatis dari daftar berkas.
- Skema versi: `1.0.0 → 1.0.1 … 1.0.9 → 1.1.0 … 1.9.9 → 2.0.0` (patch dan minor maksimal 9).
- Versi tampil di Profil sebagai "Build v…". Lewati sekali dengan `SKIP_BUMP=1 git commit …`.

## [Belum dirilis]

### Ditambah
- Profil → **Catatan perubahan**: lembar yang menampilkan changelog tiap build beserta tanggalnya (terbaru di atas, build yang terpasang diberi lencana). Isinya dibaca langsung dari `CHANGELOG.md`, jadi otomatis ikut bertambah tiap rilis. Tombol back perangkat menutup lembarnya dulu. Ada uji `npm run test:changelog`.

### Diubah
- Baris "Versi" di Profil kini bisa diketuk dan menjadi pintu ke Catatan perubahan.

## [1.0.0] — 2026-12-03

### Ditambah
- Sistem versi otomatis: tiap commit menaikkan versi (`scripts/bump-version.mjs`, hook `.githooks/pre-commit`, dipasang oleh `npm install`) dan memperbarui changelog ini. Ada uji `npm run test:version`.
- Baris **Versi** (`Build v1.0.0`) di Profil, diambil dari `package.json` lewat `__APP_VERSION__` di `vite.config.js`.

### Dihapus
- Dependensi dev yang tidak terpakai: `@types/react` dan `@types/react-dom` (proyek ini JavaScript murni, tanpa TypeScript), beserta `csstype` di lockfile.
- Kode mati: `hasLogo`, `ONEUI`, `NAV_LEFT`, `NAV_RIGHT`, `isMasked`, `isPending`, komponen `Group`, `SettingRow`, `Segmented` (Controls), serta `SheetTile` dan `TILE` (PanelParts). Tidak ada satu pun yang diimpor atau dipakai di dalam berkasnya sendiri.
- CSS mati: kelas `.anim-page`, `.anim-grow`, `.sheen`, `.pfill-white` beserta keyframes `page-in` dan `grow-x`; token `--b1..--b3`, `--color-brand-200`, `--radius-3xl`.

### Diubah
- Merapikan permukaan modul: puluhan `export` yang hanya dipakai di dalam berkasnya sendiri dijadikan lokal (komponen, `lib/chat`, `lib/data`, `lib/view`, `components/layout`). Modul logika murni (`lib/finance`, `lib/impor`, `lib/scan`, `lib/pasar`, `lib/util`) sengaja tidak disentuh supaya tetap mudah diuji.
- Re-export `TINTS` lewat `ui/Controls` dihapus; `SavingsGoals` kini mengimpor langsung dari `lib/view/tints`. Re-export di `lib/chat/chatLink.js` dipangkas ke yang dipakai (`newToken`).
- Versi proyek dari `0.0.0` menjadi `1.0.0`.
