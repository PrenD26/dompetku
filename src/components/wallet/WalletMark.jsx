import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { walletMono } from '../../lib/util/format'
import { walletLogoSlug, walletLogoUrl, withSvgNamespace } from '../../lib/util/walletLogo'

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
   ditunggu berulang. SVG diunduh sebagai teks lalu ditampilkan lewat blob URL
   (SVG idn-finlogos tanpa `xmlns` gagal dimuat langsung lewat <img src>; lihat
   `withSvgNamespace`). Yang gagal dicoba lagi setelah RETRY_MS, jadi sinyal
   yang sempat putus tidak membuat monogram menetap sepanjang sesi. */
const BLOBS = new Map()
const PENDING = new Map()
const FAILED = new Map()
const RETRY_MS = 60_000

const failedRecently = (slug) => {
  const at = FAILED.get(slug)
  if (at === undefined) return false
  if (Date.now() - at < RETRY_MS) return true
  FAILED.delete(slug)
  return false
}

function loadLogo(slug) {
  if (!PENDING.has(slug)) {
    const job = fetch(walletLogoUrl(slug))
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.text()
      })
      .then((svg) => {
        BLOBS.set(slug, URL.createObjectURL(new Blob([withSvgNamespace(svg)], { type: 'image/svg+xml' })))
      })
      .catch(() => { FAILED.set(slug, Date.now()) })
      .finally(() => { PENDING.delete(slug) })
    PENDING.set(slug, job)
  }
  return PENDING.get(slug)
}

export default function WalletMark({ name, kind = 'bank', size = 44 }) {
  const slug = kind === 'tunai' ? null : walletLogoSlug(name)
  const [, bump] = useState(0)

  useEffect(() => {
    if (!slug || BLOBS.has(slug) || failedRecently(slug)) return undefined
    let live = true
    loadLogo(slug).then(() => { if (live) bump((n) => n + 1) })
    return () => { live = false }
  }, [slug])

  const src = slug ? BLOBS.get(slug) : undefined
  if (src) {
    /* Gambar diberi ukuran piksel pasti (bukan h-full di dalam grid): logo
       potret seperti i.saku kalau tidak akan meluber keluar ubin. */
    const pad = Math.round(size * 0.08)
    const box = size - pad * 2
    return (
      <IconTile tint={null} size={size} className="oui-logo">
        <img src={src} alt="" draggable="false" decoding="async"
             onError={() => { BLOBS.delete(slug); FAILED.set(slug, Date.now()); bump((n) => n + 1) }}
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
