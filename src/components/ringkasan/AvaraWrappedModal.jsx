import { useMemo, useState } from 'react'
import { computeWrappedStats } from '../../lib/finance/wrapped'

function rp(n) {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID')
}

const SLIDE_BG = [
  ['#5e1b8a', '#241038'],
  ['#1d5b5b', '#1c244b'],
  ['#161826', '#2b2242'],
  ['#e04e79', '#e67e45'],
  ['#178a7c', '#243b4a'],
]

function renderCardToBlob(idx, stats) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1920
    const ctx = canvas.getContext('2d')
    const [c1, c2] = SLIDE_BG[idx] || SLIDE_BG[0]
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
    grad.addColorStop(0, c1)
    grad.addColorStop(1, c2)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 48px system-ui, sans-serif'
    ctx.fillText(`Avara Wrapped ${stats.year}`, 84, 150)

    ctx.font = 'bold 84px system-ui, sans-serif'
    if (idx === 0) {
      ctx.fillText(`KILAS BALIK ${stats.year}`, 84, 820)
      ctx.font = '46px system-ui, sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,0.86)'
      ctx.fillText('Perjalanan Finansialmu', 84, 910)
    } else if (idx === 1) {
      ctx.fillText('Kategori Tersering', 84, 620)
      ctx.font = '52px system-ui, sans-serif'
      stats.topCategories.forEach((c, i) => {
        ctx.fillText(`${i + 1}. ${c.name} (${c.pct}%)`, 84, 760 + i * 110)
      })
    } else if (idx === 2) {
      ctx.fillText('Rekor Mencatat', 84, 620)
      ctx.font = 'bold 120px system-ui, sans-serif'
      ctx.fillText(`${stats.activeDays} Hari`, 84, 800)
      ctx.font = '52px system-ui, sans-serif'
      ctx.fillText(`${stats.totalTx.toLocaleString('id-ID')} Transaksi Terdata`, 84, 900)
    } else if (idx === 3) {
      ctx.fillText('Boros & Hemat', 84, 620)
      ctx.font = '48px system-ui, sans-serif'
      ctx.fillText(`Hari Paling Royal: ${stats.biggestDay.label}`, 84, 760)
      ctx.fillText(rp(stats.biggestDay.amount), 84, 830)
      ctx.fillText(`Bulan Paling Hemat: ${stats.bestMonth.label}`, 84, 980)
      ctx.fillText(`Surplus ${stats.bestMonth.pct}% (${rp(stats.bestMonth.surplus)})`, 84, 1050)
    } else {
      ctx.fillText('Kekayaanmu Tumbuh', 84, 620)
      ctx.font = 'bold 130px system-ui, sans-serif'
      ctx.fillText(`${stats.growthPct >= 0 ? '+' : ''}${stats.growthPct}%`, 84, 820)
      ctx.font = '44px system-ui, sans-serif'
      ctx.fillText(`${rp(stats.netWorthStart)} -> ${rp(stats.netWorthEnd)}`, 84, 930)
    }

    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}

export default function AvaraWrappedModal({ open, onClose, transactions = [], categories = [], netWorth = 0, year }) {
  const [idx, setIdx] = useState(0)
  const [sharing, setSharing] = useState(false)
  const targetYear = year || new Date().getFullYear()
  const stats = useMemo(
    () => computeWrappedStats(transactions, categories, targetYear, netWorth),
    [transactions, categories, targetYear, netWorth],
  )

  if (!open) return null
  const total = 5
  const [c1, c2] = SLIDE_BG[idx]
  const next = () => setIdx((v) => (v < total - 1 ? v + 1 : 0))
  const prev = () => setIdx((v) => (v > 0 ? v - 1 : 0))

  const handleShare = async () => {
    setSharing(true)
    try {
      const blob = await renderCardToBlob(idx, stats)
      if (blob) {
        const file = new File([blob], `avara-wrapped-${stats.year}-slide-${idx + 1}.png`, { type: 'image/png' })
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: `Avara Wrapped ${stats.year}`, files: [file] })
          return
        }
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = file.name
        a.click()
        URL.revokeObjectURL(url)
        return
      }
    } catch {
      // Pengguna membatalkan dialog share
    } finally {
      setSharing(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(10, 10, 18, 0.92)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%', maxWidth: 380, height: 'min(82vh, 660px)',
          borderRadius: 28, padding: 20, color: '#fff',
          background: `linear-gradient(160deg, ${c1} 0%, ${c2} 100%)`,
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          position: 'relative', overflow: 'hidden',
        }}
      >
        <div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            {Array.from({ length: total }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: 3, borderRadius: 9, background: i <= idx ? '#fff' : 'rgba(255,255,255,0.28)' }} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 14, opacity: 0.95 }}>Avara Wrapped {stats.year}</div>
            <button onClick={onClose} aria-label="Tutup" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: 'none', borderRadius: 99, width: 32, height: 32, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        <div onClick={next} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: idx === 0 ? 'center' : 'left', gap: 16, cursor: 'pointer' }}>
          {idx === 0 && (
            <>
              <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.15 }}>KILAS BALIK {stats.year}</div>
              <div style={{ fontSize: 16, opacity: 0.9 }}>Perjalanan Finansialmu ✨</div>
              <div style={{ fontSize: 13, opacity: 0.78, marginTop: 12 }}>Ketuk layar untuk lihat ke mana uangmu mengalir tahun ini.</div>
            </>
          )}
          {idx === 1 && (
            <>
              <div style={{ fontSize: 22, fontWeight: 800 }}>Kategori Paling Sering Kamu Kunjungi</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 8 }}>
                {(stats.topCategories.length ? stats.topCategories : [{ name: '-', pct: 0 }]).map((c, i) => (
                  <div key={c.name} style={{ background: 'rgba(255,255,255,0.14)', borderRadius: 16, padding: '14px 8px', textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{c.name}</div>
                    <div style={{ fontSize: 12, opacity: 0.85 }}>({c.pct}%)</div>
                  </div>
                ))}
              </div>
            </>
          )}
          {idx === 2 && (
            <>
              <div style={{ fontSize: 24, fontWeight: 800 }}>Rekor Rajin Mencatat! 🏆</div>
              <div>
                <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{stats.activeDays}</div>
                <div style={{ fontSize: 14, opacity: 0.8 }}>Hari Mencatat</div>
              </div>
              <div>
                <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1 }}>{stats.totalTx.toLocaleString('id-ID')}</div>
                <div style={{ fontSize: 14, opacity: 0.8 }}>Transaksi Terdata</div>
              </div>
            </>
          )}
          {idx === 3 && (
            <>
              <div style={{ fontSize: 22, fontWeight: 800 }}>Hari Paling Boros & Bulan Paling Hemat</div>
              <div style={{ background: 'rgba(255,255,255,0.18)', borderRadius: 16, padding: 14 }}>
                <div style={{ fontSize: 12, opacity: 0.9 }}>Hari Paling Royal:</div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{stats.biggestDay.label}</div>
                <div style={{ fontSize: 14 }}>{rp(stats.biggestDay.amount)}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.18)', borderRadius: 16, padding: 14 }}>
                <div style={{ fontSize: 12, opacity: 0.9 }}>Bulan Paling Hemat:</div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{stats.bestMonth.label}</div>
                <div style={{ fontSize: 14 }}>Surplus {stats.bestMonth.pct}% ({rp(stats.bestMonth.surplus)})</div>
              </div>
            </>
          )}
          {idx === 4 && (
            <>
              <div style={{ fontSize: 24, fontWeight: 800 }}>Kekayaanmu Tumbuh! 📈</div>
              <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 18, padding: 18 }}>
                <div style={{ fontSize: 13, opacity: 0.85 }}>Perubahan Net Worth</div>
                <div style={{ fontSize: 40, fontWeight: 800 }}>{stats.growthPct >= 0 ? '+' : ''}{stats.growthPct}%</div>
                <div style={{ fontSize: 12, opacity: 0.85, marginTop: 8 }}>{rp(stats.netWorthStart)} → {rp(stats.netWorthEnd)}</div>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={prev} style={{ flex: 1, padding: '10px 12px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Sebelumnya</button>
          <button onClick={handleShare} disabled={sharing} style={{ flex: 1.4, padding: '10px 12px', borderRadius: 14, border: 'none', background: '#fff', color: '#1b1b26', fontWeight: 700, cursor: 'pointer' }}>
            {sharing ? 'Menyiapkan...' : 'Bagikan Gambar'}
          </button>
        </div>
      </div>
    </div>
  )
}
