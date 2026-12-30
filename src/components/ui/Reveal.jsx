/* Pembungkus data yang mengecil/membesar mengikuti gulir (lihat `.reveal-scroll` di
   styles/perpindahan.css). `as` mengganti tag (bawaan div). */
export default function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  return <Tag className={['reveal-scroll', className].filter(Boolean).join(' ')} {...rest}>{children}</Tag>
}
