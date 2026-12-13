import { useState } from 'react'
import SegTabs from '../ui/SegTabs'
import AnimatedHeight from '../ui/AnimatedHeight'
import { widget } from '../../lib/view/ui'

/* Satu kartu untuk dua topik yang sama-sama "siklus ini": arus kas dan saran.
   Dulu ketiganya kartu terpisah yang ditumpuk, jadi Ringkasan makin panjang
   setiap kali ada topik baru. Dengan tab, menambah topik berikutnya cukup satu
   entri — bukan satu kartu lagi. Anggaran punya kartunya sendiri (chart cincin)
   di Ringkasan, jadi tidak lagi jadi tab di sini.

   `panels` berisi elemen siap-render (pemanggil yang tahu propsnya). Keduanya
   dibuat sekaligus, tapi hanya tab aktif yang terlihat; kartu turunannya sudah
   menerima prop `embedded` supaya tidak jadi kartu di dalam kartu.

   Tinggi dua panel itu berbeda. `AnimatedHeight` membuat pergantian tab
   mengalir (tinggi kartu mengembang/menyusut), bukan melompat dan menyentak
   isi di bawahnya. Di dalam `CardStack` ia otomatis diam: wadah tumpukan yang
   menganimasikan tingginya.

   Gaya widget One UI (docs/redesign-ringkasan.md): kartu `.wgt` lebar (padding 18,
   tanpa border). Isi tab Arus kas digambar `CashflowCard embedded`. */

const KEY = 'avara:siklus:tab'
const BASE = [
  { key: 'arus-kas', label: 'Arus kas' },
  { key: 'saran', label: 'Saran' },
]

export default function CycleCard({ panels = {}, insightCount = 0 }) {
  /* Tab terakhir diingat supaya pengguna yang selalu membuka Saran tidak
     harus memilih ulang tiap kembali ke Ringkasan. Nilai tak dikenal (mis. tab
     yang dihapus di versi berikutnya) jatuh ke Arus kas. */
  const [tab, setTab] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY)
      if (BASE.some((t) => t.key === saved)) return saved
    } catch { /* penyimpanan diblokir */ }
    return 'arus-kas'
  })

  const pick = (key) => {
    setTab(key)
    try { localStorage.setItem(KEY, key) } catch { /* penyimpanan diblokir */ }
  }

  const items = BASE.map((t) =>
    t.key === 'saran' && insightCount > 0
      ? { ...t, label: `Saran · ${insightCount}` }
      : t)

  return (
    <section className={widget + ' wgt-wide mt-3'}>
      <SegTabs items={items} value={tab} onChange={pick} role="tablist"
               label="Siklus ini" itemClass="text-[12.5px]" />
      <div role="tabpanel" aria-label={items.find((t) => t.key === tab)?.label}
           className="mt-4">
        <AnimatedHeight>{panels[tab]}</AnimatedHeight>
      </div>
    </section>
  )
}
