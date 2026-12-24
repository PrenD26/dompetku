import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MENU } from '../src/components/settings/menu.js'

const read = (f) => readFileSync(new URL('../src/components/' + f, import.meta.url), 'utf8')
const icons = read('ui/navIcons.jsx')
const desktop = read('settings/DesktopSettings.jsx')
const mobile = read('settings/Settings.jsx')

for (const [key, m] of Object.entries(MENU)) {
  assert.ok(new RegExp(`(^|\\s)'?${m.icon}'?:`, 'm').test(icons), `ikon ${m.icon} belum kustom`)
  assert.ok(desktop.includes(`item('${key}'`), `menu ${key} tidak ada di laptop`)
  if (key !== 'avara') assert.ok(mobile.includes(`MENU.${key}`), `menu ${key} di HP tidak memakai MENU`)
}
console.log('ok menu Pengaturan HP dan laptop satu sumber')
