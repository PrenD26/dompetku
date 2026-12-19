import { supabase } from '../data/supabase'
import { aiOn } from './avaraAi'
import { buatUsulan } from '../finance/notifTx'
import { PAKET_BALAS } from '../finance/notifBalas'
import { bacaCache, perluAi, siapkanAi } from '../finance/notifBalasAi'

/* Jalankan Avara AI untuk balasan "Catat cepat" yang belum terbaca (lihat notifBalasAi.js). Dipanggil saat Avara
   dibuka dan saat halaman Catat dari notifikasi dimuat. Tanpa internet atau dengan Avara AI dimatikan tidak
   melakukan apa pun. Mengembalikan jumlah item yang hasilnya berubah. */
const invoke = (body) => supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
  if (error) throw error
  return data
})

export async function jalankanAiBalasan(items, { accounts = [], categories = [], rules, lastAccountId, userId } = {}) {
  if (!aiOn() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 0
  const balasan = (items || []).filter((x) => x?.paket === PAKET_BALAS)
  if (!balasan.length) return 0
  const { usulan } = buatUsulan(balasan, { accounts, categories, rules, lastAccountId, aiCache: bacaCache(userId) })
  if (!usulan.some(perluAi)) return 0
  return siapkanAi(usulan, { userId, accounts, categories, invoke })
}
