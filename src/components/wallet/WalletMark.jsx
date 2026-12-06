import { useEffect, useState } from 'react'
import Icon from '../ui/Icon'
import IconTile, { glyphSize } from '../ui/IconTile'
import { walletMono } from '../../lib/util/format'
import { walletLogoKey, LOGO_CONTAIN } from '../../lib/util/walletLogo'

/* Penanda wallet gaya One UI: ubin squircle.
   - bank / e-wallet yang logonya ada di `src/assets/logos/wallet/` memakai
     logo aslinya (lihat `walletLogoKey` untuk aturan pencocokan nama);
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
  const m = path.match(/\/([^/]+)\.[a-z]+$/i)
  if (m) LOGOS.set(m[1].toLowerCase(), url)
}

export default function WalletMark({ name, kind = 'bank', size = 44 }) {
  const key = kind === 'tunai' ? null : walletLogoKey(name)
  const src = key ? LOGOS.get(key) : undefined
  const [bad, setBad] = useState(false)
  useEffect(() => { setBad(false) }, [src])

  if (src && !bad) {
    const contain = LOGO_CONTAIN.has(key)
    return (
      <IconTile tint={null} size={size} className="oui-logo"
                style={contain ? { padding: Math.round(size * 0.1) } : undefined}>
        <img src={src} alt="" draggable="false" decoding="async" onError={() => setBad(true)}
             className={'h-full w-full ' + (contain ? 'object-contain' : 'object-cover')} />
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
