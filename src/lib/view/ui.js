export const btn =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/30 bg-brand-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60'
export const btn2 =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-brand-600 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60'
export const card = 'rounded-card border border-line bg-white p-5'
/* Kartu widget Ringkasan gaya One UI (docs/redesign-ringkasan.md). Bukan pengganti `card`. */
export const widget = 'wgt'
export const widgetTint = 'wgt wgt-tint'
export const widgetSolid = 'wgt wgt-solid'
export const input =
  'min-h-11 w-full rounded-2xl border border-line bg-white px-3.5 py-2.5 text-base text-ink focus:outline-none focus:ring-2 focus:ring-brand-400 sm:text-sm'
export const label = 'mb-1.5 mt-4 block text-[13px] font-semibold text-muted'

/* Gaya One UI untuk halaman Bersama: tombol kapsul penuh, tinggi 48 px. */
const pillBase = 'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60'
export const pillBtn = pillBase + ' bg-brand-500 text-white hover:bg-brand-600'
export const pillBtn2 = pillBase + ' bg-[var(--chip)] text-brand-600 hover:brightness-95'
export const pillDanger = pillBase + ' bg-neg text-[var(--base)] hover:brightness-95'
