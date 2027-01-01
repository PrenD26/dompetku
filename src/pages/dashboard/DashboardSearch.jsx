/* Titik masuk pencarian di header: kolom lipat HP, ikon mini, dan submit laptop. */
import Icon from '../../components/ui/Icon'

export const ICON_BTN = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink disabled:cursor-not-allowed disabled:opacity-40'

/** Tombol ikon cari di baris aksi OneHeader (mode mini / slot right). */
export function DashboardSearchIcon({ loaded, onOpen }) {
  return (
    <button type="button" disabled={!loaded} onClick={onOpen} aria-label="Cari transaksi"
            className={ICON_BTN + ' hdr-pop'}>
      <Icon name="search" size={20} />
    </button>
  )
}

/** Tombol kotak-kotak di baris aksi OneHeader (mode mini): membuka lembar Semua fitur. */
export function DashboardFiturIcon({ loaded, onOpen }) {
  return (
    <button type="button" disabled={!loaded} onClick={onOpen} aria-label="Semua fitur"
            className={ICON_BTN + ' hdr-pop'}>
      <Icon name="av-apps" size={20} ui />
    </button>
  )
}

/** Kolom "Cari transaksi" di fold header + tombol kamera scan, dan di kanannya tombol Semua fitur. */
export function DashboardSearchFold({ loaded, hidden, onOpenSearch, onOpenScan, onOpenFitur }) {
  return (
    <div className={hidden ? 'hidden' : undefined}>
      <div className="mb-3 flex items-center gap-2">
      <div className="voice-shell h-14 min-w-0 flex-1 rounded-full">
        <div className="flex h-full items-center rounded-full bg-white pl-1 pr-1.5">
          <button type="button" disabled={!loaded} onClick={onOpenSearch} aria-label="Cari transaksi"
                  className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full pl-4 text-left text-[16px] text-muted disabled:cursor-not-allowed disabled:opacity-60">
            <Icon name="search" size={20} />
            <span className="truncate">Cari transaksi</span>
          </button>
          <button type="button" disabled={!loaded} onClick={onOpenScan} aria-label="Scan struk dengan kamera"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-100 text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
            <Icon name="av-scan" size={22} ui />
          </button>
        </div>
      </div>
      {onOpenFitur && (
        <button type="button" disabled={!loaded} onClick={onOpenFitur} aria-label="Semua fitur" data-guide="fitur-semua"
                className="grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
          <Icon name="av-apps" size={22} ui />
        </button>
      )}
      </div>
    </div>
  )
}
