/* Data penting aset fisik: label dokumen, pajak tahunan, tautan hutang, dan
   pengingat pajaknya. Jalankan: `node tests/test-aset-dokumen.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  labelDokumen, punyaPajak, labelPajak, hariKe, tanggalPajakBerikutnya,
  teksHari, infoPajak, hutangTerkait, sisaHutang,
} from '../src/lib/finance/asetFisik.js'
import { jadwalPengingat } from '../src/lib/finance/pengingat.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('label dokumen menyesuaikan jenis aset', () => {
  assert.equal(labelDokumen({ type: 'kendaraan' }), 'Nomor BPKB/STNK')
  assert.equal(labelDokumen({ type: 'properti' }), 'Nomor sertifikat')
  assert.equal(labelDokumen({ type: 'emas', subtype: 'perhiasan' }), 'Nomor sertifikat')
  assert.equal(labelDokumen({ type: 'barang' }), 'Nomor seri / nota')
  assert.equal(labelDokumen({ type: 'emas', subtype: 'batangan' }), 'Nomor dokumen')
})

check('pajak hanya untuk properti dan kendaraan', () => {
  assert.equal(punyaPajak({ type: 'properti' }), true)
  assert.equal(punyaPajak({ type: 'kendaraan' }), true)
  for (const t of ['barang', 'emas', 'saham', 'deposito', 'reksadana', 'crypto', 'lainnya']) {
    assert.equal(punyaPajak({ type: t }), false, t)
  }
  assert.equal(labelPajak({ type: 'properti' }), 'PBB')
  assert.equal(labelPajak({ type: 'kendaraan' }), 'Pajak kendaraan')
  assert.equal(labelPajak({ type: 'barang' }), '')
})

check('hariKe, tanggalPajakBerikutnya, dan teksHari', () => {
  assert.equal(hariKe('2026-12-31', '2026-12-28'), 3)
  assert.equal(hariKe('2026-12-20', '2026-12-28'), -8)
  assert.equal(hariKe('bukan-tanggal', '2026-12-28'), null)
  assert.equal(tanggalPajakBerikutnya('2026-12-31', '2026-12-28'), '2026-12-31')
  assert.equal(tanggalPajakBerikutnya('2026-06-30', '2026-12-28'), '2027-06-30')
  assert.equal(tanggalPajakBerikutnya('2024-06-30', '2026-12-28'), '2027-06-30')
  assert.equal(tanggalPajakBerikutnya('', '2026-12-28'), '')
  assert.equal(teksHari(-2), 'lewat 2 hari')
  assert.equal(teksHari(0), 'hari ini')
  assert.equal(teksHari(5), '5 hari lagi')
})

check('infoPajak memakai tanggal tahunan berikutnya', () => {
  const p = infoPajak({ type: 'properti', asset_tax_due: '2026-06-30' }, '2026-12-28')
  assert.equal(p.due, '2027-06-30')
  assert.equal(p.label, 'PBB')
  assert.ok(p.days > 0 && p.dekat === false)
  assert.equal(infoPajak({ type: 'barang', asset_tax_due: '2026-12-31' }, '2026-12-28'), null)
  assert.equal(infoPajak({ type: 'properti' }, '2026-12-28'), null)
  const dekat = infoPajak({ type: 'kendaraan', asset_tax_due: '2026-12-31' }, '2026-12-28')
  assert.equal(dekat.days, 3)
  assert.equal(dekat.dekat, true)
})

check('tautan hutang dan sisa hutang', () => {
  const debts = [
    { id: 'd1', type: 'hutang', contact_name: 'Bank', remaining: 5000000, status: 'active' },
    { id: 'd2', type: 'hutang', contact_name: 'Lunas', remaining: 0, status: 'paid' },
  ]
  const h = { id: 'a', asset_debt_id: 'd1' }
  assert.equal(hutangTerkait(h, debts)?.id, 'd1')
  assert.equal(hutangTerkait({ id: 'a' }, debts), null)
  assert.equal(sisaHutang(h, debts), 5000000)
  assert.equal(sisaHutang({ id: 'a', asset_debt_id: 'd2' }, debts), 0)
  assert.equal(sisaHutang({ id: 'a', asset_debt_id: 'hilang' }, debts), 0)
})

check('pengingat pajak: H-3 dan H-0 tahunan', () => {
  const list = jadwalPengingat({
    investments: [
      { id: 'k', type: 'kendaraan', name: 'Mobil Avanza', asset_tax_due: '2026-12-31' },
      { id: 'p', type: 'properti', name: 'Rumah Bandung', asset_tax_due: '2026-06-30' },
      { id: 'b', type: 'barang', name: 'Jam', asset_tax_due: '2026-12-31' },
    ],
  }, new Date('2026-12-28T07:00:00'))
  const pajak = list.filter((x) => x.extra.type === 'pajak')
  assert.equal(pajak.length, 4, 'kendaraan 2 + properti tahun depan 2; barang diabaikan')
  const mobil = pajak.filter((x) => x.extra.ref === 'k')
  assert.deepEqual(mobil.map((x) => x.at.getDate()), [28, 31])
  assert.equal(mobil[0].at.getHours(), 8)
  assert.equal(mobil[0].title, 'Pajak kendaraan Mobil Avanza')
  assert.equal(mobil[0].body, 'Jatuh tempo 3 hari lagi.')
  assert.equal(mobil[1].body, 'Jatuh tempo hari ini.')
  const rumah = pajak.filter((x) => x.extra.ref === 'p')
  assert.equal(rumah.length, 2)
  assert.equal(rumah[0].at.getFullYear(), 2027)
  assert.equal(rumah[0].title, 'PBB Rumah Bandung')
  assert.equal(pajak.some((x) => x.extra.ref === 'b'), false)
})

check('pengingat pajak tidak ikut bila aset tidak punya tanggal', () => {
  const list = jadwalPengingat({
    investments: [{ id: 'k', type: 'kendaraan', name: 'Motor', asset_tax_due: null }],
  }, new Date('2026-12-28T07:00:00'))
  assert.equal(list.length, 0)
})

check('migrasi dan kebijakan storage aset fisik', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261231130000_aset_fisik_dokumen.sql', import.meta.url), 'utf8')
  for (const c of ['asset_photo', 'asset_plate', 'asset_doc', 'asset_tax_due', 'asset_debt_id']) {
    assert.ok(new RegExp(`add column if not exists ${c}\\b`).test(sql), `kolom ${c}`)
  }
  assert.ok(/insert into storage\.buckets[\s\S]*'aset-fisik'/.test(sql), 'bucket aset-fisik dibuat')
  assert.ok(/for select to authenticated[\s\S]*bucket_id = 'aset-fisik'[\s\S]*auth\.uid\(\)/.test(sql), 'kebijakan baca terikat pengguna')
  for (const cmd of ['insert', 'update', 'delete']) {
    assert.ok(new RegExp(`for ${cmd} to authenticated[\\s\\S]*bucket_id = 'aset-fisik'`).test(sql), `kebijakan ${cmd}`)
  }
  assert.ok(!/(create or replace function|grant execute)/i.test(sql), 'tidak ada fungsi baru yang perlu hak')
})

console.log(`\n${n} pemeriksaan lulus`)
