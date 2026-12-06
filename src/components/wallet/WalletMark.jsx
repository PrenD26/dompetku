import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { walletMono } from '../../lib/util/format'
import { walletLogoKey } from '../../lib/util/walletLogo'

/* Penanda wallet gaya One UI: ubin squircle.
   - bank / e-wallet yang logonya ada di `src/assets/logos/wallet/` memakai
     logo aslinya (lihat `walletLogoKey` untuk aturan pencocokan nama). Logo
     SVG (kebanyakan wordmark lebar) ditampilkan utuh dengan sedikit ruang;
     gambar raster persegi penuh (mis. ikon) memenuhi ubin;
   - tanpa logo (atau gambarnya gagal dimuat) tampil monogram putih di latar
     berwarna: tunai = ikon uang hijau, bank = aksen, e-wallet = ungu.
   Warna tunai dan e-wallet tetap (bukan aksen) supaya daftar tetap mudah
   dibedakan saat aksen diganti. */
const TONE = { tunai: 'green', bank: 'accent', ewallet: 'purple' }

/* `import.meta.glob` hanya memuat berkas yang benar-benar ada. */
const FILES = import.meta.glob('../../assets/logos/wallet/*.{png,jpg,jpeg,webp,svg}', {
  eager: true, query: '?url', import: 'default',
})
const LOGOS = new Map()
for (const [path, url] of Object.entries(FILES)) {
  const m = path.match(/\/([^/]+)\.([a-z]+)$/i)
  if (m) LOGOS.set(m[1].toLowerCase(), { url, full: m[2].toLowerCase() !== 'svg' })
}

export default function WalletMark({ name, kind = 'bank', size = 44 }) {
  const key = kind === 'tunai' ? null : walletLogoKey(name)
  const logo = key ? LOGOS.get(key) : undefined
  const src = logo?.url
  const [bad, setBad] = useState(false)
  useEffect(() => { setBad(false) }, [src])

  if (src && !bad) {
    /* Gambar diberi ukuran piksel pasti (bukan h-full di dalam grid): logo
       potret seperti i.saku kalau tidak akan meluber keluar ubin. */
    const pad = logo.full ? 0 : Math.round(size * 0.08)
    const box = size - pad * 2
    return (
      <IconTile tint={null} size={size} className="oui-logo">
        <img src={src} alt="" draggable="false" decoding="async" onError={() => setBad(true)}
             className={logo.full ? 'object-cover' : 'object-contain'}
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
