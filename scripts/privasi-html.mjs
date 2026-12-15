/* Halaman publik `/privasi.html` (tanpa login), dibuat dari lib/legal/privasi.js, sumber yang sama
   dengan Profil → Kebijakan privasi. Alamat ini dipasang di layar persetujuan Google dan di layar
   masuk. Berdiri sendiri: CSS di dalam berkas, tanpa skrip, ikut tema terang/gelap perangkat. */
import {
  PRIVASI, PRIVASI_JUDUL, PRIVASI_DIPERBARUI, PRIVASI_PEMBUKA, KONTAK_TEKS,
} from '../src/lib/legal/privasi.js'

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function privasiHtml() {
  const bagian = [...PRIVASI, { h: 'Kontak', p: [KONTAK_TEKS] }].map((s) => `
    <section>
      <h2>${esc(s.h)}</h2>
      ${s.p.map((t) => `<p>${esc(t)}</p>`).join('\n      ')}
      ${s.li ? `<ul>${s.li.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </section>`).join('')
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(PRIVASI_JUDUL)}</title>
<meta name="description" content="${esc(PRIVASI_PEMBUKA)}">
<style>
:root { color-scheme: light dark; --bg: #f2f2f2; --card: #fff; --ink: #1b2347; --muted: #5a6280; --brand: #3556a8; --line: #e1e5ee; }
@media (prefers-color-scheme: dark) { :root { --bg: #0f1320; --card: #171c2e; --ink: #edf0fa; --muted: #a6aec8; --brand: #8fa9ee; --line: #2a3150; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 680px; margin: 0 auto; padding: 24px 16px 48px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 24px; padding: 24px 20px; }
a { color: var(--brand); font-weight: 700; }
h1 { margin: 0; font-size: 28px; line-height: 1.15; letter-spacing: -0.02em; }
h2 { margin: 28px 0 0; font-size: 17px; letter-spacing: -0.01em; }
p, li { color: var(--muted); font-size: 15px; }
p { margin: 8px 0 0; }
ul { margin: 8px 0 0; padding-left: 20px; }
li { margin-top: 6px; }
.upd { margin-top: 8px; font-size: 13px; font-weight: 600; }
</style>
</head>
<body>
<main>
  <p><a href="/">&larr; Kembali ke Avara</a></p>
  <div class="card">
    <h1>${esc(PRIVASI_JUDUL)}</h1>
    <p class="upd">Diperbarui ${esc(PRIVASI_DIPERBARUI)}</p>
    <p>${esc(PRIVASI_PEMBUKA)}</p>${bagian}
  </div>
</main>
</body>
</html>
`
}
