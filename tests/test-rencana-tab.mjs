/* Menu Rencana (HP): dua tab, Tujuan satu daftar, ikon gir (npm run test:rencana-tab). */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8').replace(/\r/g, '')
let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok  ' + name) }

const rencana = read('src/pages/Rencana.jsx')
const guide = read('src/lib/view/guide.js')

check('Rencana memakai UnderlineTabs dua tab, bukan SegTabs', () => {
  assert.ok(rencana.includes("import UnderlineTabs from"))
  assert.ok(!rencana.includes('SegTabs'))
  assert.match(rencana, /const TOP = \[\s*\{ key: 'anggaran', label: 'Anggaran' \},\s*\{ key: 'tabungan', label: 'Tujuan' \},\s*\]/)
})

check('HP: Rutin dibaca sebagai Anggaran, Tabungan bersama sebagai Tujuan', () => {
  assert.ok(rencana.includes("sub === 'rutin' ? 'anggaran'"))
  assert.ok(rencana.includes("sub === 'bersama' ? 'tabungan'"))
})

check('ikon gir membuka lembar Pengaturan Rencana, kartu gajian tidak ganda di HP', () => {
  assert.ok(rencana.includes("setModal({ type: 'pengaturan' })"))
  assert.ok(rencana.includes('showSettings={isDesktop}'))
  assert.ok(read('src/components/budget/BudgetForm.jsx').includes('export function AlertCard'))
})

check('Guide memakai selektor tab garis bawah untuk Bagian Rencana', () => {
  assert.ok(!guide.includes("seg('Bagian Rencana'"))
  assert.ok(guide.includes("tab('Bagian Rencana', 'tabungan')"))
  assert.ok(guide.includes("tab('Bagian Rencana', 'anggaran')"))
})

check('label tablist Investasi tidak sama dengan menu Aset', () => {
  assert.ok(read('src/pages/Investasi.jsx').includes('<UnderlineTabs label="Bagian Investasi"'))
  assert.ok(read('src/pages/Kekayaan.jsx').includes('label="Bagian Aset"'))
})

check('Tujuan di HP satu daftar: tanpa chip Pribadi/Bersama/Tahunan dan tanpa Pos tahunan', () => {
  assert.ok(!rencana.includes('TujuanChips'))
  assert.ok(!rencana.includes('PosTahunan'))
  assert.ok(!rencana.includes('setChip'))
  assert.ok(rencana.includes('more={isDesktop ? null : savingsMore}'))
})

check('tab Rencana dan Investasi memakai TabMenempel (latar penutup saat menempel)', () => {
  assert.ok(rencana.includes('<TabMenempel>'))
  assert.ok(read('src/pages/Investasi.jsx').includes('<TabMenempel>'))
  const tm = read('src/components/ui/TabMenempel.jsx')
  assert.ok(tm.includes('IntersectionObserver'))
  assert.ok(tm.includes('bg-[var(--base)]'))
})

check('Anggaran HP: satu kartu siklus dan satu kartu perkiraan+saran', () => {
  const ph = read('src/components/budget/PlanHome.jsx')
  assert.ok(ph.includes('{ringPhone}') && ph.includes('{planCard}'))
  assert.ok(!/\{ringPhone\}\s*\{stats\}/.test(ph))
  assert.ok(rencana.includes("setModal({ type: 'pengaturan' })"))
})

check('istilah: tujuan pribadi disebut Tujuan, bukan Tabungan baru', () => {
  assert.ok(!read('src/components/budget/PlanHome.jsx').includes('Tabungan baru'))
  assert.ok(!read('src/components/budget/SavingsGoals.jsx').includes('Tabungan baru'))
  assert.ok(read('src/components/layout/items.js').includes("label: 'Tujuan', icon: 'av-piggy'"))
})

check('laptop: sidebar tetap punya Rutin', () => {
  assert.ok(read('src/components/layout/items.js').includes("key: 'rutin'"))
})

console.log(`\n${n} pemeriksaan lolos`)
