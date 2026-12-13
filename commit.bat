@echo off
setlocal
cd /d "%~dp0"

rem Pakai: commit.bat                    (pesan dibuat otomatis dari CHANGELOG.md)
rem        commit.bat pesan commit sendiri
rem Jendela menutup sendiri setelah commit dan push berhasil; bila gagal jendela ditahan agar error terbaca.
rem Versi + changelog dinaikkan manual lewat `npm run versi`, jadi hook dilewati di sini.

set "MSG=%*"
if defined MSG set "MSG=%MSG:"=%"

rem Tanpa pesan: ambil dari catatan versi teratas di CHANGELOG.md.
if not defined MSG (
  for /f "usebackq delims=" %%M in (`node "%~dp0scripts\commit-msg.mjs" 2^>nul`) do set "MSG=%%M"
)
rem Node tidak ada atau changelog kosong: pesan cadangan berisi tanggal dan jam.
if not defined MSG set "MSG=Perubahan %date% %time:~0,5%"
rem Tanda kutip ganda di dalam pesan dibuang agar perintah git tidak rusak.
set "MSG=%MSG:"=%"

git add -A
git diff --cached --quiet
if not errorlevel 1 (
  echo Tidak ada perubahan untuk di-commit.
  timeout /t 3 /nobreak >nul
  exit /b 0
)

echo Pesan commit: "%MSG%"
echo.
set SKIP_BUMP=1
git commit -m "%MSG%"
if errorlevel 1 goto :gagal
git push
if errorlevel 1 goto :gagal

echo.
echo Selesai. Jendela ini menutup sendiri.
timeout /t 3 /nobreak >nul
exit /b 0

:gagal
echo.
echo Commit atau push gagal. Baca pesan di atas.
pause
exit /b 1
