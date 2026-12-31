const key = id => `avara:perjalanan:v1:${id}`
export function bacaPerjalanan(id) {
  try { const v = JSON.parse(localStorage.getItem(key(id)) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
export function simpanPerjalanan(id, trips) { localStorage.setItem(key(id), JSON.stringify(trips)) }
export function totalTrip(trip, txs) {
  const byId = new Map(txs.filter(t => t.kind === 'pengeluaran').map(t => [t.id, t]))
  const rows = Object.entries(trip.links || {}).flatMap(([id, l]) => {
    const tx = byId.get(id); if (!tx) return []
    const amount = Number(tx.amount) || 0
    return [{ tx, amount, share: Math.min(amount, Math.max(0, Number(l.share) || 0)), category: l.category || 'Lainnya' }]
  })
  const categories = {}
  for (const r of rows) categories[r.category] = (categories[r.category] || 0) + r.amount
  return { rows, categories, total: rows.reduce((s,r)=>s+r.amount,0), personal: rows.reduce((s,r)=>s+r.share,0) }
}
const clean = s => String(s || '').replace(/<[^>]*>/g,'').trim()
export async function fotoTujuan(destination, signal) {
  const url = new URL('https://commons.wikimedia.org/w/api.php')
  const params = { action:'query', generator:'search', gsrnamespace:'6', gsrsearch:`${destination} landmark filetype:bitmap`, gsrlimit:'10', prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'960', format:'json', origin:'*' }
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v))
  const res = await fetch(url, { signal }); if (!res.ok) throw new Error('Foto tidak tersedia')
  const data = await res.json()
  for (const page of Object.values(data.query?.pages || {}).sort((a,b)=>(a.index||0)-(b.index||0))) {
    const info = page.imageinfo?.[0], m = info?.extmetadata || {}, license = clean(m.LicenseShortName?.value)
    if (!info?.thumburl || info.width < 600 || info.width < info.height || !/^(CC BY|CC0|Public domain)/i.test(license)) continue
    const source = info.descriptionurl
    if (!source?.startsWith('https://commons.wikimedia.org/')) continue
    return { url:info.thumburl, source, license, licenseUrl:m.LicenseUrl?.value || '', author:clean(m.Artist?.value) || 'Wikimedia Commons' }
  }
  return null
}
