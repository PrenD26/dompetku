/* Status "Aman dibeli sekarang?" untuk tiap barang di Daftar keinginan.

   Murni: memakai prakiraan saldo yang sudah dihitung Dashboard (`spendingPlan`/
   `cashflow` untuk siklus ini, `arusDepan` untuk melihat pemasukan berikutnya).
   Tidak menyimpan apa pun dan tidak membuat prakiraan baru.

   Tiga status:
   - `aman`              beli sekarang tidak membuat prakiraan minus sampai akhir siklus;
   - `tunggu-gajian`     sekarang minus, tetapi cukup setelah pemasukan berikutnya;
   - `geser-bulan-depan` belum aman walau setelah gajian berikutnya (atau belum ada
                         pemasukan terjadwal). */

const num = (v) => Number(v) || 0

const labelDate = (iso) => {
  const s = String(iso ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

/* Titik terendah prakiraan yang dipakai untuk menilai: uang aman (di luar alokasi
   tabungan) kalau ada, selain itu prakiraan saldo total. `gap` = bagian saldo yang
   sudah dialokasikan, dipakai lagi saat membaca `arusDepan` (yang memakai saldo total). */
function dasar(ctx) {
  const total = num(ctx.total)
  const plan = ctx.spendingPlan?.projection
  if (plan?.series?.length) {
    return {
      lowNow: num(plan.lowCycle ?? plan.low ?? ctx.spendingPlan.free ?? total),
      gap: Math.max(0, total - num(ctx.spendingPlan.free)),
    }
  }
  const flow = ctx.cashflow
  if (flow?.series?.length) {
    return { lowNow: num(flow.lowCycle ?? flow.low ?? total), gap: 0 }
  }
  return { lowNow: total, gap: 0 }
}

export function statusIngin(item, ctx = {}) {
  const price = num(item?.price)
  if (!(price > 0)) return null

  const { cashflow = null, arusDepan = null, cycle = null } = ctx
  const { lowNow, gap } = dasar(ctx)
  const sisaMin = lowNow - price

  if (sisaMin >= 0) {
    return {
      status: 'aman',
      label: 'Aman dibeli sekarang',
      tone: 'ok',
      low: sisaMin,
      note: cycle?.endLabel ? `Perkiraan saldo cukup sampai ${cycle.endLabel}.` : 'Perkiraan saldo masih cukup.',
    }
  }

  /* Belum aman sekarang. Lihat apakah pemasukan berikutnya memulihkan saldo. */
  const depan = arusDepan?.series?.length ? arusDepan : cashflow
  const series = depan?.series ?? []
  const today = series[0]?.date ?? ''
  const income = (depan?.events ?? [])
    .filter((e) => e.kind === 'masuk' && num(e.amount) > 0 && (!today || e.date > today))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0]

  if (income) {
    let minAfter = Infinity
    for (const p of series) {
      if (p.date < income.date) continue
      minAfter = Math.min(minAfter, num(p.typical) - gap - price)
    }
    if (Number.isFinite(minAfter) && minAfter >= 0) {
      return {
        status: 'tunggu-gajian',
        label: 'Tunggu gajian',
        tone: 'warn',
        low: sisaMin,
        after: minAfter,
        payday: income.date,
        note: `Aman setelah pemasukan ${labelDate(income.date)}.`,
      }
    }
  }

  return {
    status: 'geser-bulan-depan',
    label: 'Geser bulan depan',
    tone: 'bad',
    low: sisaMin,
    note: income ? 'Belum aman walau setelah gajian berikutnya.' : 'Belum aman; belum ada pemasukan terjadwal.',
  }
}
