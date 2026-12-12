/* Isi lembar "Semua wallet" (docs/kartu-wallet.md, fase 4): grid 2 kolom kartu mini dengan proporsi kartu
   asli (sekitar 1,59:1), seperti layar aplikasi terbaru di Android: banyak kartu terlihat sekaligus dalam
   satu layar. Dipasang di dalam `BottomSheet` (yang menggulir bila kartunya banyak).

   `cards` = [{ id, tone, label, mini }] dalam urutan wallet (tetap, tidak ikut berputar saat kartu depan
   berganti, supaya mudah dicari). `topId` = kartu yang sedang di depan tumpukan (diberi cincin).
   Mengetuk kartu mini memanggil `onPick(id)`; yang menutup lembar dan memutar tumpukan adalah pemanggil.
   Tiap kartu mini adalah tombol berlabel "Nama, saldo X" dengan `aria-pressed` pada kartu yang di depan. */

export default function WalletGrid({ cards, topId, onPick }) {
  return (
    <>
      <div className="flex items-baseline gap-2">
        <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Semua wallet</h3>
        <span className="text-[13px] font-medium text-muted">{cards.length} wallet</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {cards.map((c) => (
          <button key={c.id} type="button" aria-label={c.label} aria-pressed={c.id === topId}
                  onClick={() => onPick(c.id)}
                  className="relative aspect-[1.59/1] w-full min-w-0 cursor-pointer select-none overflow-hidden rounded-[18px] p-3 text-left outline-none ring-offset-2 transition-transform active:scale-[.97] focus-visible:ring-2 focus-visible:ring-brand-500 aria-pressed:ring-2 aria-pressed:ring-brand-500"
                  style={{ background: c.tone }}>
            {c.mini}
          </button>
        ))}
      </div>
    </>
  )
}
