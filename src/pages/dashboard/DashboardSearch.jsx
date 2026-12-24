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

/** Kolom "Cari transaksi" di fold header + tombol kamera scan. */
export function DashboardSearchFold({ loaded, hidden, onOpenSearch, onOpenScan }) {
  return (
    <div className={hidden ? 'hidden' : undefined}>
      <div className="voice-shell mb-3 h-14 rounded-full">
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
    </div>
  )
}
