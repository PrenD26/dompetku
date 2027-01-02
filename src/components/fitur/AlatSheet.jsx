import { useState } from 'react'
import Modal from '../ui/Modal'
import { EmbedContext } from '../layout/KelolaHead'
import CekKesehatan from '../kesehatan/CekKesehatan'
import TargetTahun from '../kesehatan/TargetTahun'
import HargaBarang from '../harga/HargaBarang'
import LabelAcara from '../label/LabelAcara'
import TripPanel from '../perjalanan/TripPanel'
import InginSheet from '../budget/InginSheet'
import ProyeksiSheet from '../budget/ProyeksiSheet'
import ZakatSheet from '../budget/ZakatSheet'
import { BeliSheet, RekapSheet } from '../budget/FiturSheets'

const LABEL = {
  sehat: 'Cek kesehatan', rekap: 'Rekap siklus lalu', harga: 'Harga barang', target: 'Target tahunan',
  ingin: 'Daftar keinginan', beli: 'Aman gak kalau beli ini', proyeksi: 'Simulasi jangka panjang',
  perjalanan: 'Perjalanan', label: 'Label acara', zakat: 'Zakat dan sedekah',
}

/* Lembar alat "Semua fitur". Dipasang Dashboard di atas halaman yang sedang dibuka, jadi tab di belakangnya
   tidak berpindah. `alat` = `{ type, awal, n, dari }`; `onSwitch` mengganti isi lembar tanpa menutupnya.
   `EmbedContext` membuat `KelolaHead` tampil sebagai baris judul kecil, bukan header layar penuh. */
export default function AlatSheet({ alat, closing, d, onClose, onSwitch, onTujuan, onCatat }) {
  const { type } = alat
  /* Target yang dibuka dari Cek kesehatan: tombol kembali balik ke sana, bukan menutup lembar. */
  const [dari, setDari] = useState(null)
  const keTarget = () => { setDari('sehat'); onSwitch({ type: 'target' }) }
  const dariTarget = () => {
    if (!dari) return onClose()
    setDari(null)
    onSwitch({ type: dari })
  }

  let body
  if (type === 'sehat') {
    body = <CekKesehatan data={d.kesehatan} goals={d.goals} userId={d.userId} onChanged={d.load} tahun={d.tahun}
                         onTujuan={onTujuan} onTarget={keTarget} onClose={onClose} />
  } else if (type === 'target') {
    body = <TargetTahun tahun={d.tahun} today={d.today} targets={d.targets} txs={d.txs ?? []}
                        categories={d.base.categories ?? []} bersih={d.bersih} onClose={dariTarget} />
  } else if (type === 'harga') {
    body = <HargaBarang txs={d.txs ?? []} onClose={onClose} />
  } else if (type === 'label') {
    body = <LabelAcara txs={d.txs ?? []} categories={d.base.categories ?? []} wallets={d.everyWallet ?? []} onClose={onClose} />
  } else if (type === 'perjalanan') {
    body = <TripPanel userId={d.userId} txs={d.txs ?? []} onClose={onClose} />
  } else if (type === 'rekap') {
    body = <RekapSheet d={d} onClose={onClose} />
  } else if (type === 'beli') {
    body = <BeliSheet key={alat.n ?? 0} d={d} onClose={onClose} onCatat={onCatat} awal={alat.awal}
                      onSimpan={() => onSwitch({ type: 'ingin' })} />
  } else if (type === 'ingin') {
    body = <InginSheet d={d} onClose={onClose}
                       onCek={(x) => onSwitch({ type: 'beli', n: Date.now(), awal: x ? `beli ${x.name} ${x.price}` : '' })} />
  } else if (type === 'zakat') {
    body = <ZakatSheet d={d} onClose={onClose} onCatat={onCatat} />
  } else if (type === 'proyeksi') {
    body = <ProyeksiSheet d={d} onClose={onClose} />
  } else return null

  return (
    <Modal closing={closing} label={LABEL[type]} onClose={onClose} smooth>
      <EmbedContext.Provider value>{body}</EmbedContext.Provider>
    </Modal>
  )
}
