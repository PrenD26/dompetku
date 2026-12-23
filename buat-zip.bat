@echo off
setlocal
cd /d "%~dp0"

if not exist package.json (
  echo Taruh buat-zip.bat di folder utama proyek Avara.
  pause
  exit /b 1
)

set "OUT=Avara.zip"
if exist "%OUT%" del "%OUT%"

rem Kumpulkan semua folder dan file di folder utama, kecuali yang tidak perlu.
set "LIST="
for /f "delims=" %%F in ('dir /b /a') do call :tambah "%%F"

echo Membuat %OUT% ...
"%SystemRoot%\System32\tar.exe" -a -c -f "%OUT%" --exclude=supabase/.temp --exclude=.env* --exclude=*.jks --exclude=*.keystore --exclude=node_modules %LIST%

if errorlevel 1 (
  echo GAGAL membuat zip.
) else (
  echo Selesai: %CD%\%OUT%
)
pause
exit /b

:tambah
for %%X in (.git node_modules dist dist-ssr android sample samples local .vscode .idea .vercel) do if /i "%~1"=="%%X" exit /b
for %%X in (.zip .patch .jks .keystore .local) do if /i "%~x1"=="%%X" exit /b
set "NAMA=%~1"
if /i "%NAMA:~0,4%"==".env" exit /b
set LIST=%LIST% "%~1"
exit /b
