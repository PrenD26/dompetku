/* Perintah suara "buka menu …": pemetaan nama menu → tab/panel/halaman.
   Jalankan: `node tests/test-voice-menu.mjs` */
import assert from 'node:assert/strict'
import { parseMenuVoice } from '../src/lib/chat/voiceMenu.js'

let n = 0
const ok = (text, want, label) => {
  assert.deepEqual(parseMenuVoice(text), want, label)
  n += 1
}

const panel = (p, extra = {}) => ({ kind: 'menu', panel: p, ...extra })

/* Tab utama */
ok('buka menu riwayat', { kind: 'menu', tab: 'riwayat', label: 'Riwayat' }, 'tab riwayat')
ok('tampilkan investasi', { kind: 'menu', tab: 'investasi', label: 'Investasi' }, 'tab investasi')
ok('buka beranda', { kind: 'menu', tab: 'ringkasan', label: 'Ringkasan' }, 'alias beranda')

/* Pengaturan */
ok('buka menu preferensi', panel('menu', { page: 'prefs', label: 'Preferensi' }), 'preferensi')
ok('tolong buka preferensi dong', panel('menu', { page: 'prefs', label: 'Preferensi' }), 'sapaan + partikel')
ok('buka halaman keamanan', panel('menu', { page: 'lock', label: 'Keamanan' }), 'keamanan')
ok('menu cadangan data', panel('menu', { page: 'data', label: 'Impor, ekspor & cadangan' }), 'cadangan tanpa "buka"')
ok('buka ekspor', panel('menu', { page: 'data', label: 'Impor, ekspor & cadangan' }), 'ekspor membuka halaman data')
ok('buka menu kunci aplikasi', panel('menu', { page: 'lock', label: 'Keamanan' }), 'alias kunci aplikasi')
ok('buka menu ai', panel('menu', { page: 'avara', label: 'Avara AI' }), 'alias ai')

/* Panel Kelola */
ok('buka menu wallet dan kategori', panel('kelola', { label: 'Wallet dan kategori' }), 'kelola')
ok('buka kategori', panel('kelola', { kelolaTab: 'kategori', label: 'Kategori' }), 'tab kategori')
ok('buka menu hutang piutang', panel('hutang-piutang', { label: 'Hutang & Piutang' }), 'hutang piutang')
ok('buka menu tabungan bersama', panel('bersama', { label: 'Tabungan bersama' }), 'tabungan bersama')
ok('buka menu tujuan tabungan', panel('tujuan', { label: 'Tujuan tabungan' }), 'tujuan tabungan')
ok('buka impor transaksi', panel('impor', { label: 'Impor transaksi' }), 'impor')
ok('buka menu transaksi berulang', panel('berulang', { label: 'Transaksi berulang' }), 'berulang')
ok('buka menu rincian kekayaan', panel('kekayaan', { label: 'Rincian kekayaan' }), 'kekayaan')

/* Bukan perintah buka menu → null (tetap jalur catat/cari) */
ok('buka wallet bca', null, 'nama bebas bukan menu')
ok('buka menu rahasia', null, 'menu tak dikenal')
ok('menu ayam bakar', null, 'menu makanan bukan navigasi')
ok('catat kopi 20 ribu', null, 'perintah catat')
ok('berapa saldo bca', null, 'pertanyaan')
ok('', null, 'kosong')

console.log(`OK — ${n} pemeriksaan`)
