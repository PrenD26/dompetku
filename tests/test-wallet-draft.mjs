/* Uji isian "Tambah wallet" banyak sekaligus: `node tests/test-wallet-draft.mjs`. */
import { MAX_WALLETS, SUGGEST_MAX, activePart, applySuggestion, parsePart, parseSaldo, parseWalletDraft, removePart, splitParts, suggestWallets, toggleName } from '../src/lib/util/walletDraft.js'
import { walletKind, walletLabel } from '../src/lib/util/walletLogo.js'

let fails = 0
const check = (ok, label, got) => {
  if (ok) console.log(`ok   ${label}`)
  else { fails++; console.log(`FAIL ${label}: ${JSON.stringify(got)}`) }
}

// ---- jenis otomatis ----
for (const [name, kind] of [['OVO', 'ewallet'], ['gopay', 'ewallet'], ['DANA', 'ewallet'], ['ShopeePay', 'ewallet'], ['LinkAja', 'ewallet'],
  ['Sakuku', 'ewallet'], ['XYZPay', 'ewallet'], ['BCA', 'bank'], ['Bank BCA', 'bank'], ['Mandiri', 'bank'], ['Jago', 'bank'],
  ['SeaBank', 'bank'], ['Tabungan Nikah', 'bank'], ['Dana Darurat', 'bank']]) {
  check(walletKind(name) === kind, `jenis "${name}" → ${kind}`, walletKind(name))
}
check(walletLabel('bca') === 'BCA' && walletLabel('gopay') === 'GoPay', 'nama katalog dirapikan')
check(walletLabel('Tabungan Nikah') === null, 'nama bebas tidak punya label')

// ---- saldo ----
for (const [raw, want] of [['150rb', 150000], ['2jt', 2000000], ['1,5jt', 1500000], ['2.5jt', 2500000], ['2.500.000', 2500000], ['2500000', 2500000],
  ['999', null], ['2', null], ['abc', null], ['1.2.3jt', null], ['500 ribu', 500000]]) {
  check(parseSaldo(raw) === want, `saldo "${raw}" → ${want}`, parseSaldo(raw))
}

// ---- satu potongan ----
{
  check(parsePart('BCA 2jt')?.opening === 2000000 && parsePart('BCA 2jt')?.name === 'BCA', 'nama + saldo disatukan')
  check(parsePart('ovo Rp 150.000')?.name === 'OVO' && parsePart('ovo Rp 150.000')?.opening === 150000, '"Rp" dibuang, nama dirapikan')
  check(parsePart('Tabungan 2')?.name === 'Tabungan 2' && parsePart('Tabungan 2')?.opening === 0, 'angka kecil tetap bagian nama')
  check(parsePart('12345') === null, 'tanpa huruf diabaikan')
  check(parsePart('Dana Darurat')?.name === 'Dana Darurat', 'nama bebas utuh')
}

// ---- banyak sekaligus ----
{
  const list = parseWalletDraft('BCA, ovo 150rb; GoPay\nJago 2jt, Tabungan Nikah')
  check(list.length === 5, 'lima wallet dari satu isian', list.map((e) => e.name))
  check(list.map((e) => e.kind).join() === 'bank,ewallet,ewallet,bank,bank', 'jenis otomatis per wallet', list.map((e) => e.kind))
  check(list[1].opening === 150000 && list[3].opening === 2000000 && list[0].opening === 0, 'saldo per wallet', list.map((e) => e.opening))
  check(list.every((e) => e.dup === null), 'tidak ada yang bentrok')
}
{
  const list = parseWalletDraft('BCA, bca, OVO, shopee pay', { taken: ['ovo', 'ShopeePay'] })
  check(list[0].dup === null && list[1].dup === 'dobel', 'nama dobel di isian ditandai', list.map((e) => e.dup))
  check(list[2].dup === 'ada' && list[3].dup === 'ada', 'sudah ada (huruf/spasi beda) ditandai', list.map((e) => e.dup))
  const key = parseWalletDraft('Tabungan Nikah')[0].key
  check(parseWalletDraft('Tabungan Nikah', { over: { [key]: { kind: 'ewallet' } } })[0].kind === 'ewallet', 'jenis bisa ditimpa pengguna')
  check(parseWalletDraft(Array.from({ length: 40 }, (_, i) => `Bank ${i}x`).join(',')).length === MAX_WALLETS, `maksimal ${MAX_WALLETS}`)
}

// ---- chip & hapus ----
{
  check(toggleName('', 'BCA') === 'BCA', 'chip pertama mengisi')
  check(toggleName('BCA', 'OVO') === 'BCA, OVO', 'chip berikutnya menambah')
  check(toggleName('BCA, OVO 150rb', 'ovo') === 'BCA', 'chip yang sama mencabut (saldo ikut)')
  check(toggleName('bca', 'BCA') === '', 'nama sama beda huruf dianggap sama')
  check(removePart('BCA, OVO, DANA', 1) === 'BCA, DANA', 'hapus potongan ke-n')
  check(splitParts(' a ,, b;\n c ').join('|') === 'a|b|c', 'pemisah campur dan kosong dibuang')
}

// ---- saran saat mengetik ----
{
  const names = (text, taken) => suggestWallets(text, { taken }).map((s) => s.name)
  check(activePart('BCA, se') === 'se' && activePart('BCA, ') === '' && activePart('') === '' && activePart('a;b\nc') === 'c', 'potongan aktif = setelah pemisah terakhir')
  check(names('sea').join() === 'SeaBank', '\"sea\" → SeaBank', names('sea'))
  check(names('BCA, sea').join() === 'SeaBank', 'hanya potongan terakhir yang dicari', names('BCA, sea'))
  check(names('s').length === 0 && names('').length === 0 && names('BCA, ').length === 0, 'kurang dari 2 huruf atau habis koma: tanpa saran')
  check(names('bank').length === 0, 'kata umum tidak diberi saran')
  check(names('brimo').join() === 'BRI', 'sebutan lain (BRImo) → BRI', names('brimo'))
  check(names('shop').includes('Shopee Pay'), 'awalan nama e-wallet', names('shop'))
  check(names('OVO 150rb').length === 0, 'potongan bersaldo tidak diberi saran')
  check(names('mand')[0] === 'Mandiri', 'yang cocok persis di awal paling atas', names('mand'))
  check(names('BCA, BCA').every((n) => n !== 'BCA'), 'nama yang sudah tertulis di potongan lain tidak diusulkan lagi', names('BCA, BCA'))
  check(names('mand').length <= SUGGEST_MAX && names('bca').length <= SUGGEST_MAX, `maksimal ${SUGGEST_MAX} saran`)
  {
    const r = suggestWallets('gopay', { taken: ['GoPay'] })
    check(r.length === 1 && r[0].ada === true, 'wallet yang sudah ada tetap muncul, bertanda ada', r)
    check(suggestWallets('sea', { taken: ['x'] })[0].ada === false, 'yang belum ada tidak bertanda')
    check(suggestWallets('gopay', { taken: ['go pay'] })[0].ada === true, 'tanda ada memakai kunci nama (spasi diabaikan)')
  }
  check(applySuggestion('BCA, sea', 'SeaBank') === 'BCA, SeaBank, ', 'saran mengganti potongan aktif dan menutup dengan koma')
  check(applySuggestion('sea', 'SeaBank') === 'SeaBank, ' && applySuggestion('', 'OVO') === 'OVO, ', 'isian satu potongan / kosong')
  check(applySuggestion('BCA, ', 'OVO') === 'BCA, OVO, ', 'setelah koma: ditambahkan, bukan menimpa')
  check(parseWalletDraft(applySuggestion('BCA, sea', 'SeaBank')).map((e) => e.name).join() === 'BCA,SeaBank', 'hasilnya terbaca benar oleh parser')
}

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nsemua lulus')
