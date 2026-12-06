/* Koreksi kata yang sering salah didengar pengenal suara berbahasa Indonesia.
   Hanya kata utuh: nama yang memuat kata itu (mis. "copyright") tidak ikut berubah.
   Murni, supaya bisa diuji tanpa browser. */

const HEAR = {
  copy: 'kopi',
  coffee: 'kopi',
  tea: 'teh',
  milk: 'susu',
  rice: 'nasi',
  chicken: 'ayam',
  fish: 'ikan',
  bread: 'roti',
  water: 'air',
  egg: 'telur',
  sugar: 'gula',
  parking: 'parkir',
  taxi: 'taksi',
  gasoline: 'bensin',
  petrol: 'bensin',
  salary: 'gaji',
  rent: 'sewa',
  electricity: 'listrik',
}

const WORDS = new RegExp(`(^|[^a-z0-9])(${Object.keys(HEAR).join('|')})(?![a-z0-9])`, 'gi')

const sameCase = (heard, word) =>
  heard[0] === heard[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word

/** Teks ucapan → teks yang sudah dikoreksi kata per kata. */
export function fixHear(text) {
  return String(text ?? '').replace(WORDS, (_, before, heard) => before + sameCase(heard, HEAR[heard.toLowerCase()]))
}
