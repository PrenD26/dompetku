@echo off
git add -A
set SKIP_BUMP=1
git commit -m %1
set SKIP_BUMP=
git push