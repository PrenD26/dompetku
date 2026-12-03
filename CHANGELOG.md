# Changelog

Catatan ini tampil untuk pengguna di **Profil → Catatan perubahan**, jadi tulis dengan bahasa awam:
apa yang berubah **bagi mereka** (fitur baru, yang jadi lebih baik, yang diperbaiki, yang dihapus).
Jangan menulis nama berkas, fungsi, atau istilah kode. Detail teknis cukup di pesan commit.

Cara kerjanya:
- Tulis catatan di bawah `## [Belum dirilis]`, dikelompokkan dengan judul `### Fitur baru`, `### Peningkatan`, `### Perbaikan`, atau `### Dihapus`.
- Saat `git commit`, hook menaikkan versi satu langkah dan memindahkan catatan itu ke judul versi baru beserta tanggalnya. Bila kosong, dibuatkan catatan "Penyempurnaan dan perbaikan kecil".
- Skema versi: 1.0.0, 1.0.1, … 1.0.9, lalu 1.1.0, … 1.9.9, lalu 2.0.0. Lewati sekali dengan `SKIP_BUMP=1 git commit …`.

## [Belum dirilis]

### Fitur baru
- **Catatan perubahan** di Profil: lihat apa saja yang baru di setiap versi aplikasi, lengkap dengan tanggalnya.

## [1.0.0] — 2026-12-03

### Fitur baru
- Nomor versi aplikasi kini tampil di Profil.

### Peningkatan
- Aplikasi dibersihkan dan dirapikan di balik layar supaya tetap ringan dan stabil.
