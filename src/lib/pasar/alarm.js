/* Alarm harga, disimpan di metadata akun (`avara_alarm`):
   [{ id, kind, code, dir: 'bawah' | 'atas', price, hit }]. `hit` = waktu tercapai, atau null. Fungsi murni. */
export const MAKS_ALARM = 20
export const ALARM_KINDS = ['saham', 'emas', 'crypto']

export const bersihkanAlarm = (v) => (Array.isArray(v) ? v : []).filter((a) =>
  a && a.id && ALARM_KINDS.includes(a.kind) && a.code && (a.dir === 'bawah' || a.dir === 'atas') && Number(a.price) > 0)

export const tercapai = (alarm, price) => Number(price) > 0
  && (alarm.dir === 'bawah' ? price <= Number(alarm.price) : price >= Number(alarm.price))

export const namaAlarm = (a) => (a.kind === 'emas' ? `Emas ${a.code}` : a.code)
