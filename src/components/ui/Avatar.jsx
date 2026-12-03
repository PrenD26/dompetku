export default function Avatar({ p, size = 36, ring = false }) {
  const s = { width: size, height: size, fontSize: Math.round(size * 0.4) }
  const cls = 'shrink-0 rounded-full ' + (ring ? 'ring-2 ring-white/80 ' : '')
  return p?.avatar_url ? (
    <img src={p.avatar_url} alt="" referrerPolicy="no-referrer" style={s} className={cls + 'object-cover'} />
  ) : (
    <span style={s} className={cls + 'grid place-items-center bg-brand-100 font-bold text-brand-600'}>
      {(p?.full_name ?? '?')[0]?.toUpperCase()}
    </span>
  )
}

export function AvatarStack({ profiles, ids, size = 28, max = 4 }) {
  return (
    <span className="flex items-center">
      {ids.slice(0, max).map((id, i) => (
        <span key={id} style={{ marginLeft: i ? -size * 0.3 : 0 }}><Avatar p={profiles[id]} size={size} ring /></span>
      ))}
      {ids.length > max && <span className="ml-1.5 text-xs font-bold">+{ids.length - max}</span>}
    </span>
  )
}