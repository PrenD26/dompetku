export const EVENT = 'avara:confirm'

const guess = (m) => {
  if (/hapus/i.test(m)) return { title: 'Hapus?', confirm: 'Hapus', danger: true }
  if (/keluarkan/i.test(m)) return { title: 'Keluarkan anggota?', confirm: 'Keluarkan', danger: true }
  if (/keluar/i.test(m)) return { title: 'Keluar?', confirm: 'Keluar', danger: true }
  if (/lewati/i.test(m)) return { title: 'Lewati jadwal?', confirm: 'Lewati', danger: false }
  if (/kode baru/i.test(m)) return { title: 'Buat kode baru?', confirm: 'Buat kode', danger: false }
  if (/leader/i.test(m)) return { title: 'Alihkan leader?', confirm: 'Alihkan', danger: false }
  return { title: 'Konfirmasi', confirm: 'Lanjutkan', danger: false }
}

export const ask = (message, opts = {}) =>
  new Promise((resolve) =>
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { message, ...guess(message), ...opts, resolve } }))
  )