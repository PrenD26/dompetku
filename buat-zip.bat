@echo off
setlocal
cd /d "%~dp0"

rem Pakai: buat-zip.bat            (hasil: Avara.zip di folder induk proyek)
rem        buat-zip.bat D:\kirim\Avara.zip   (lokasi sendiri)
rem Isi zip sama seperti zip kiriman: berkas proyek langsung di akar, tanpa .git dan node_modules.
rem Jendela menutup sendiri setelah sukses; bila gagal jendela ditahan agar error terbaca.

if "%~1"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\buat-zip.ps1"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\buat-zip.ps1" -Out "%~f1"
)
if errorlevel 1 goto :gagal

echo.
echo Zip dibuat. Jendela ini menutup sendiri.
timeout /t 4 /nobreak >nul
exit /b 0

:gagal
echo.
echo Gagal membuat zip. Baca pesan di atas.
pause
exit /b 1
