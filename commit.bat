@echo off
setlocal
cd /d "%~dp0"

rem Pakai: commit.bat pesan commit   (atau: commit.bat "pesan commit")
rem Klik dua kali juga bisa: pesannya akan ditanyakan.
rem Versi + changelog dinaikkan manual lewat `npm run versi`, jadi hook dilewati di sini.
set "ASKED="
set "MSG=%*"
if defined MSG set "MSG=%MSG:"=%"
if not defined MSG (
  set "ASKED=1"
  set /p "MSG=Pesan commit: "
)
if not defined MSG (
  echo Pesan commit kosong, dibatalkan.
  pause
  exit /b 1
)
rem Tanda kutip ganda di dalam pesan dibuang agar perintah git tidak rusak.
set "MSG=%MSG:"=%"

git add -A
set SKIP_BUMP=1
git commit -m "%MSG%"
set "RC=%errorlevel%"
if not "%RC%"=="0" (
  echo.
  echo Commit gagal atau tidak ada perubahan. Push dibatalkan.
  if defined ASKED pause
  exit /b %RC%
)
git push
set "RC=%errorlevel%"
if defined ASKED pause
exit /b %RC%
