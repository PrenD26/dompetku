import assert from 'node:assert/strict'
import { DEFAULT_ORDER, DESKTOP_MAIN, desktopAvail, desktopItems, defaultLayout, plan, setSize, moveWidget } from '../src/lib/finance/ringkasan.js'
import { urgentToday } from '../src/lib/finance/insights.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const side = (layout) => desktopItems(plan(layout, desktopAvail(new Set(DEFAULT_ORDER))).shown)

check('Total Kekayaan dan Transaksi terbaru tidak masuk kolom widget', () => {
  const ids = side(defaultLayout()).map((x) => x.id)
  for (const id of DESKTOP_MAIN) assert.ok(!ids.includes(id))
  assert.equal(ids.length, DEFAULT_ORDER.length - 2)
})
check('ukuran pilihan di HP diabaikan di desktop', () => {
  const l = setSize(defaultLayout(), 'anggaran', 'full')
  assert.equal(side(l).find((x) => x.id === 'anggaran').size, 'half')
  assert.equal(side(l).find((x) => x.id === 'siklus').size, 'full')
})
check('mengatur widget di desktop tidak menghilangkan widget utama dari tata letak HP', () => {
  const l = moveWidget(defaultLayout(), 'jatah', -1, desktopAvail(new Set(DEFAULT_ORDER)))
  assert.deepEqual([...l.order].sort(), [...DEFAULT_ORDER].sort())
})
const due = [{ id: 'r1' }]
const insights = [
  { id: 'a', tone: 'urgent', action: { kind: 'due', item: { id: 'r1' } } },
  { id: 'b', tone: 'urgent' },
  { id: 'c', tone: 'info' },
]
check('tagihan yang sudah punya pita Catat tidak muncul lagi sebagai saran', () => {
  assert.deepEqual(urgentToday(insights, due).map((i) => i.id), ['b'])
  assert.deepEqual(urgentToday(insights, []).map((i) => i.id), ['a', 'b'])
})

console.log(`\n${n} pemeriksaan lulus`)
