/* Snapshot skema produksi (supabase/snapshot) vs kode klien: perubahan yang mematahkan asumsi klien atau melonggarkan RLS
   ketahuan di sini. Perbarui snapshot (docs/aturan-saldo.md) setiap skema berubah.
   Jalankan: `node tests/test-skema-snapshot.mjs` */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

let n = 0
const ok = (v, msg) => { assert.ok(v, msg); n += 1 }
const rel = (p) => new URL(p, import.meta.url)
const policies = JSON.parse(readFileSync(rel('../supabase/snapshot/kebijakan-rls.json'), 'utf8'))
const constraints = JSON.parse(readFileSync(rel('../supabase/snapshot/constraint.json'), 'utf8'))
const fungsi = readFileSync(rel('../supabase/snapshot/fungsi-saldo.sql'), 'utf8')
const conOf = (tabel, nama) => constraints.find((c) => c.tabel === tabel && c.conname === nama)?.definisi

/* 1. Setiap tabel yang disentuh klien punya kebijakan RLS (tanpa kebijakan = ditolak semua, atau RLS mati). */
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : /\.(jsx?|mjs)$/.test(f) ? [p] : []
})
const dipakai = new Set()
for (const f of walk(new URL('../src/', import.meta.url).pathname)) {
  for (const m of readFileSync(f, 'utf8').matchAll(/\.from\('([a-z_]+)'\)/g)) dipakai.add(m[1])
}
/* `avatars` = bucket Storage; `account_balances` = view (mengikuti tabel accounts/transactions). */
for (const t of ['avatars', 'account_balances']) dipakai.delete(t)
ok(dipakai.size > 15, 'tabel yang dipakai klien terbaca')
const bertabel = new Set(policies.map((p) => p.tablename))
for (const t of dipakai) ok(bertabel.has(t), `tabel "${t}" punya kebijakan RLS`)

/* 2. Kebijakan terbuka hanya yang disengaja; sisanya terikat ke pemilik atau anggota grup. */
const TERBUKA = new Set(['harga pasar terbaca', 'impor_profil_baca'])
for (const p of policies) {
  const teks = `${p.qual ?? ''} ${p.with_check ?? ''}`
  if (TERBUKA.has(p.policyname)) { ok(p.qual === 'true', `${p.policyname}: terbuka (disengaja)`); continue }
  ok(/auth\.uid\(\)|is_group_(member|leader)|shares_group/.test(teks), `kebijakan "${p.policyname}" (${p.tablename}) terikat ke pengguna atau grup`)
}
ok(policies.filter((p) => p.qual === 'true').every((p) => TERBUKA.has(p.policyname)), 'tidak ada kebijakan terbuka baru')

/* 3. Transaksi: aturan yang diandalkan klien. */
ok(/ON DELETE CASCADE/.test(conOf('transactions', 'transactions_fee_of_fkey')), 'biaya admin ikut terhapus bersama transfernya (project.js bergantung pada ini)')
ok(/amount > 0/.test(conOf('transactions', 'transactions_amount_check')), 'nominal harus > 0')
for (const k of ['pemasukan', 'pengeluaran', 'transfer']) ok(conOf('transactions', 'transactions_kind_check').includes(`'${k}'`), `jenis ${k}`)
ok(/transfer/.test(conOf('transactions', 'transfer_ok')), 'aturan transfer_ok ada')
for (const k of ['pemasukan', 'pengeluaran']) ok(conOf('categories', 'categories_kind_check').includes(`'${k}'`), `kategori ${k}`)
const polTx = policies.find((p) => p.tablename === 'transactions')
ok(/accounts/.test(polTx.with_check) && /to_account_id/.test(polTx.with_check), 'transaksi hanya boleh memakai wallet milik sendiri (asal dan tujuan)')

/* 4. Aturan saldo di server. */
for (const f of ['check_balance', 'check_tx_update', 'check_group_balance']) ok(fungsi.includes(`FUNCTION public.${f}()`), `${f} ada`)
ok(/security definer/i.test(fungsi) && /SET search_path TO ''/.test(fungsi), 'fungsi saldo security definer dengan search_path kosong')
ok(/Saldo tidak mencukupi/.test(fungsi), 'pesan saldo ada')
ok(/b\.balance < 0/.test(fungsi), 'check_tx_update menolak ubah/hapus bila ada wallet terlibat yang minus')

/* 5. Migrasi baru tidak membuka fungsi ke anon. */
const mig = readdirSync(new URL('../supabase/migrations/', import.meta.url))
ok(mig.some((f) => /kunci_fungsi_bantu/.test(f)), 'migrasi kunci fungsi bantu ada')

console.log(`OK: ${n} pemeriksaan`)
