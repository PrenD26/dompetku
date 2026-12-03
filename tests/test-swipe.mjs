/* Uji pengenal gestur geser menu tanpa browser: `node tests/test-swipe.mjs`. */
import { SWIPE, neighbor, swipeIntent, swipeLock } from '../src/lib/view/swipe.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

const g = (dx, dy, ms = 200) => swipeIntent({ dx, dy, ms })

eq(g(-80, 10), 1, 'geser kiri = menu berikutnya')
eq(g(80, 10), -1, 'geser kanan = menu sebelumnya')
eq(g(-80, 0), 1, 'geser lurus ke kiri')

eq(g(-55, 0), 0, 'di bawah ambang (55 < 56)')
eq(g(-SWIPE.minX, 0), 1, 'tepat di ambang tetap dihitung')
eq(g(-40, 5), 0, 'getaran kecil saat mengetuk diabaikan')

eq(g(-80, 60), 0, 'geser miring 60 px vertikal ditolak (80 < 60*1,4)')
eq(g(-80, 50), 1, 'geser miring 50 px vertikal masih diterima (80 > 70)')
eq(g(80, -120), 0, 'gulir vertikal cepat tidak mengganti menu')

eq(g(-90, 0, 900), 0, 'geseran terlalu lambat (> 700 ms) ditolak')
eq(g(-90, 0, 700), 1, 'tepat 700 ms masih diterima')
eq(swipeIntent({ dx: -90, dy: 0 }), 1, 'tanpa durasi = langsung dihitung')

eq(swipeIntent(), 0, 'tanpa argumen = 0')
eq(swipeIntent({ dx: NaN, dy: 0, ms: 100 }), 0, 'NaN ditolak')
eq(swipeIntent({ dx: -90, dy: 0, ms: -5 }), 0, 'durasi negatif ditolak')

eq(swipeIntent({ dx: -40, dy: 0, ms: 100, minX: 30 }), 1, 'ambang bisa ditimpa')
eq(swipeIntent({ dx: -80, dy: 40, ms: 100, slope: 3 }), 0, 'kemiringan bisa ditimpa')

/* Kunci arah gestur (`touchmove`): dipakai sebelum `preventDefault`, jadi
   ambigu harus tetap 0 dan gulir vertikal tidak boleh direbut. */
eq(swipeLock({ dx: 5, dy: 3 }), 0, 'gerak < 12 px = belum jelas')
eq(swipeLock({ dx: 30, dy: 4 }), 1, 'gerak horizontal dikunci ke geser menu')
eq(swipeLock({ dx: -30, dy: 4 }), 1, 'arah kiri juga horizontal')
eq(swipeLock({ dx: 4, dy: 30 }), -1, 'gulir vertikal tidak direbut')
eq(swipeLock({ dx: 12, dy: 12 }), -1, 'seri dimenangkan gulir (aman)')
eq(swipeLock(), 0, 'tanpa argumen = belum jelas')

const KEYS = ['ringkasan', 'riwayat', 'bersama', 'investasi']
eq(neighbor(KEYS, 'ringkasan', 1), 'riwayat', 'maju satu menu')
eq(neighbor(KEYS, 'investasi', -1), 'bersama', 'mundur satu menu')
eq(neighbor(KEYS, 'ringkasan', -1), null, 'ujung kiri tidak melingkar')
eq(neighbor(KEYS, 'investasi', 1), null, 'ujung kanan tidak melingkar')
eq(neighbor(KEYS, 'entah', 1), null, 'tab tak dikenal = null')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('\nSemua pemeriksaan geser menu lulus')
