/* Ilustrasi Avara Wrapped. Satu sumber untuk layar dan gambar yang dibagikan: geraknya lewat kelas
   di wrapped.css, jadi sebagai gambar SVG-nya tampil dalam keadaan akhir (diam dan utuh). */

/* Logo Avara (dua chevron bertumpuk) dalam kotak 100x100. */
const logo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s / 100})">
<rect width="100" height="100" rx="24" fill="#111a33"/><rect x="1" y="1" width="98" height="98" rx="23" fill="none" stroke="#fff" stroke-opacity=".35"/>
<g fill="none" stroke="#a6bce6" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
<path class="wa-draw" pathLength="100" d="M23.4 75.4 50 28.5 76.6 75.4"/><path class="wa-draw wa-draw2" pathLength="100" d="M38.3 76.2 50 56.3 61.7 76.2" opacity=".75"/></g></g>`

/* Koin bertanda chevron. `i` mengatur jeda gerak. */
const koin = (x, y, r, i) => `<g transform="translate(${x} ${y})"><g class="wa-float" style="--i:${i}">
<circle r="${r}" fill="#ffd34d" stroke="#fff" stroke-width="3"/><path d="M${-r * 0.45} ${r * 0.35} 0 ${-r * 0.4} ${r * 0.45} ${r * 0.35}" fill="none" stroke="#8a5a00" stroke-width="${r * 0.22}" stroke-linecap="round" stroke-linejoin="round"/></g></g>`

const bintang = (x, y, s, i) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="wa-twinkle" style="--i:${i}" fill="#fff" d="M0-10Q1.5-1.5 10 0 1.5 1.5 0 10-1.5 1.5-10 0-1.5-1.5 0-10Z"/></g>`

const ISI = {
  buka: () => `<g fill="none" stroke="#fff" stroke-width="1.5"><circle class="wa-pulse" style="--i:0" cx="120" cy="90" r="62"/><circle class="wa-pulse" style="--i:1" cx="120" cy="90" r="62"/></g>
<g class="wa-bob">${logo(70, 40, 100)}</g>${koin(40, 50, 17, 0)}${koin(204, 126, 14, 1)}${bintang(196, 36, 1.1, 0)}${bintang(44, 138, 0.8, 1)}`,
  /* Dompet dengan koin yang melompat keluar. */
  arus: () => `${koin(86, 44, 18, 0)}${koin(130, 28, 22, 1)}${koin(170, 52, 15, 2)}
<g class="wa-bob"><rect x="52" y="66" width="136" height="90" rx="20" fill="#fff"/><rect x="52" y="66" width="136" height="24" rx="12" fill="#cfe9df"/>
<rect x="140" y="96" width="60" height="38" rx="14" fill="#111a33"/><circle cx="157" cy="115" r="6" fill="#ffd34d"/>${logo(68, 102, 40)}</g>${bintang(36, 70, 0.9, 1)}`,
  /* Podium tiga besar, logo di puncak. */
  kategori: () => `<g fill="#fff"><g class="wa-rise" style="--i:1"><rect x="42" y="112" width="50" height="50" rx="10" opacity=".7"/></g>
<g class="wa-rise" style="--i:2"><rect x="95" y="88" width="50" height="74" rx="10"/></g><g class="wa-rise" style="--i:0"><rect x="148" y="126" width="50" height="36" rx="10" opacity=".55"/></g></g>
<g fill="#111a33" font-family="sans-serif" font-weight="800" font-size="22" text-anchor="middle"><text x="67" y="144">2</text><text x="120" y="126">1</text><text x="173" y="152">3</text></g>
<g class="wa-bob">${logo(95, 28, 50)}</g>${bintang(70, 56, 1.2, 0)}${bintang(172, 62, 1.4, 1)}${bintang(188, 100, 0.7, 2)}`,
  /* Kalender yang tercentang satu per satu. */
  rajin: () => `<g class="wa-bob"><rect x="56" y="30" width="128" height="128" rx="20" fill="#fff"/><path d="M56 62V50a20 20 0 0 1 20-20h88a20 20 0 0 1 20 20v12Z" fill="#111a33"/>
<g stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M86 22v18M154 22v18"/></g>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<g transform="translate(${84 + (n % 3) * 36} ${84 + Math.floor(n / 3) * 26})"><g class="wa-pop" style="--i:${n}"><circle r="10" fill="#2f7bff"/><path d="M-4.5 0-1 3.5 5-3.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></g>`).join('')}</g>
${logo(166, 118, 44)}${bintang(40, 56, 1, 0)}`,
  /* Struk panjang keluar dari logo. */
  royal: () => `<g class="wa-print"><path d="M80 52h80v108l-10-8-10 8-10-8-10 8-10-8-10 8-10-8-10 8Z" fill="#fff"/>
<g stroke="#b9c2d6" stroke-width="6" stroke-linecap="round"><path d="M94 76h52M94 94h34M94 112h44"/></g><path d="M94 132h52" stroke="#ff5a1f" stroke-width="9" stroke-linecap="round"/></g>
<rect x="66" y="44" width="108" height="14" rx="7" fill="#111a33"/><g class="wa-bob">${logo(100, 8, 40)}</g>${koin(46, 108, 16, 0)}${koin(196, 90, 19, 2)}${bintang(190, 38, 1.1, 1)}`,
  /* Chevron logo menjadi panah yang melesat naik. */
  tumbuh: () => `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
<g stroke-width="18"><path class="wa-launch" style="--i:0" d="M70 76 120 30 170 76"/><path class="wa-launch" style="--i:1" opacity=".65" d="M80 114 120 78 160 114"/><path class="wa-launch" style="--i:2" opacity=".35" d="M92 150 120 126 148 150"/></g></g>
${koin(46, 120, 16, 0)}${koin(196, 58, 20, 1)}${bintang(52, 40, 1.2, 1)}${bintang(188, 132, 0.9, 0)}`,
  /* Piala dengan logo. */
  rekap: () => `<g class="wa-bob"><path d="M76 34h88v38a44 44 0 0 1-88 0Z" fill="#ffd34d"/><path d="M76 46H56c0 26 12 38 28 40M164 46h20c0 26-12 38-28 40" fill="none" stroke="#ffd34d" stroke-width="9" stroke-linecap="round"/>
<path d="M110 114h20v24h-20Z" fill="#e8a915"/><rect x="88" y="136" width="64" height="20" rx="8" fill="#fff"/>${logo(100, 44, 40)}</g>${bintang(44, 110, 1.2, 0)}${bintang(198, 120, 1, 1)}${bintang(190, 24, 1.3, 2)}${bintang(52, 28, 0.8, 1)}`,
}

/* Rekap perjalanan: dua gambar baru, sisanya memakai ulang gambar Wrapped. */
ISI.tbuka = () => `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 10" opacity=".85"><path d="M22 150C62 152 76 124 104 120"/></g>
<g fill="#fff" opacity=".9"><ellipse cx="58" cy="152" rx="30" ry="11"/><ellipse cx="80" cy="146" rx="22" ry="10"/><ellipse cx="196" cy="140" rx="26" ry="10"/></g>
<g class="wa-bob"><path d="M96 112 206 46 168 132 138 110 118 140 112 106Z" fill="#fff"/><path d="M112 106 206 46 138 110Z" fill="#cfe3ff"/></g>
${logo(18, 22, 46)}${koin(58, 96, 13, 1)}${bintang(190, 24, 1.2, 0)}${bintang(132, 36, 0.8, 1)}`
ISI.trekap = () => `<g class="wa-bob"><path d="M96 46V34a8 8 0 0 1 8-8h32a8 8 0 0 1 8 8v12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
<rect x="56" y="46" width="128" height="104" rx="22" fill="#ffd34d"/><rect x="56" y="46" width="128" height="104" rx="22" fill="none" stroke="#fff" stroke-width="4"/>
<path d="M90 46v104M150 46v104" stroke="#e8a915" stroke-width="8"/>${logo(100, 72, 40)}</g>${bintang(34, 70, 1.2, 0)}${bintang(206, 100, 1, 1)}${bintang(196, 30, 1.3, 2)}${koin(34, 128, 13, 1)}`
ISI.tbiaya = ISI.arus
ISI.tkategori = ISI.kategori
ISI.thari = ISI.royal
ISI.tbudget = ISI.rekap
ISI.tlebih = ISI.arus

export const seni = (id) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 172" width="960" height="688">${ISI[id]()}</svg>`
