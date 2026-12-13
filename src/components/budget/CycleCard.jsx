import { widget } from '../../lib/view/ui'

/* Kartu "Siklus ini": sisa siklus, strip pengeluaran harian, dan chip Masuk/Keluar (isi arus kas
   digambar `CashflowCard embedded`). Saran dulu tab di sini; sejak fase 7 ia widget sendiri
   (`SaranCard`), jadi kartu ini tidak lagi bertab dan tingginya tetap.

   Gaya widget One UI (docs/redesign-ringkasan.md): kartu `.wgt` lebar (padding 18, tanpa border).
   `panels['arus-kas']` berisi elemen siap-render dari pemanggil. */
export default function CycleCard({ panels = {} }) {
  return (
    <section aria-label="Siklus ini" className={widget + ' wgt-wide mt-3'}>
      {panels['arus-kas']}
    </section>
  )
}
