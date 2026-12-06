import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { walletMono } from '../../lib/util/format'
import { walletLogoSlug, walletLogoUrl } from '../../lib/util/walletLogo'

/* Penanda wallet gaya One UI: ubin squircle.
   - bank / e-wallet yang namanya cocok dengan katalog idn-finlogos memakai
     logo merek aslinya, dimuat lewat CDN (lihat `walletLogoSlug` untuk aturan
     pencocokan nama). Selama logo belum datang, atau bila gagal dimuat
     (offline, belum pernah terunduh), yang tampil monogram;
   - tanpa logo: monogram putih di latar berwarna. Tunai = ikon uang hijau,
     bank = aksen, e-wallet = ungu.
   Warna tunai dan e-wallet tetap (bukan aksen) supaya daftar tetap mudah
   dibedakan saat aksen diganti. */
const TONE = { tunai: 'green', bank: 'accent', ewallet: 'purple' }

/* Status unduhan dibagi semua penanda: logo yang sama di daftar tidak
   ditunggu berulang. Yang gagal dicoba lagi setelah RETRY_MS, jadi sinyal
   yang sempat putus tidak membuat monogram menetap sepanjang sesi. */
const LOADED = new Set()
const FAILED = new Map()
const RETRY_MS = 60_000

const failedRecently = (slug) => {
  const at = FAILED.get(slug)
  if (at === undefined) return false
  if (Date.now() - at < RETRY_MS) return true
  FAILED.delete(slug)
  return false
}

export default function WalletMark({ name, kind = 'bank', size = 44 }) {
  const slug = kind === 'tunai' ? null : walletLogoSlug(name)
  const [, bump] = useState(0)

  useEffect(() => {
    if (!slug || LOADED.has(slug) || failedRecently(slug)) return undefined
    let live = true
    const img = new Image()
    img.onload = () => { LOADED.add(slug); if (live) bump((n) => n + 1) }
    img.onerror = () => { FAILED.set(slug, Date.now()); if (live) bump((n) => n + 1) }
    img.src = walletLogoUrl(slug)
    return () => { live = false }
  }, [slug])

  if (slug && LOADED.has(slug)) {
    /* Gambar diberi ukuran piksel pasti (bukan h-full di dalam grid): logo
       potret seperti i.saku kalau tidak akan meluber keluar ubin. */
    const pad = Math.round(size * 0.08)
    const box = size - pad * 2
    return (
      <IconTile tint={null} size={size} className="oui-logo">
        <img src={walletLogoUrl(slug)} alt="" draggable="false" decoding="async"
             onError={() => { LOADED.delete(slug); FAILED.set(slug, Date.now()); bump((n) => n + 1) }}
             className="object-contain"
             style={{ position: 'absolute', left: pad, top: pad, width: box, height: box }} />
      </IconTile>
    )
  }

  return (
    <IconTile tint={TONE[kind] ?? TONE.bank} size={size}
              style={{ fontSize: Math.round(size * 0.3), fontWeight: 800 }}>
      {kind === 'tunai' ? <Icon name="money-bill-wave" size={glyphSize(size)} /> : walletMono(name)}
    </IconTile>
  )
}
