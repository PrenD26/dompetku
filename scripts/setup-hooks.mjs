/* Memasang hook git proyek (`.githooks/`) — dijalankan otomatis oleh `npm install`
   (skrip `prepare`). Aman dijalankan di mana saja: di luar repo git (mis. build di
   Vercel dari tarball) ia diam saja. */
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

if (existsSync('.githooks')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' })
  } catch { /* bukan repo git */ }
}
