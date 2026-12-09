/* Daftar crypto yang tampil di Investasi → Crypto, urut kira-kira menurut kapitalisasi pasar.
   Bentuk: [kode, nama, simbol Yahoo Finance].

   Yahoo tidak punya endpoint daftar tanpa crumb, jadi daftarnya dikurasi di sini. Beberapa
   simbol memakai akhiran angka dari Yahoo (mis. TON11419-USD); jangan ditebak, salin dari
   halaman koin di finance.yahoo.com. Setelah mengubah daftar, jalankan `npm run kripto:cek`
   untuk memastikan semua simbol masih dijawab Yahoo. */
export default [
  ['BTC', 'Bitcoin', 'BTC-USD'],
  ['ETH', 'Ethereum', 'ETH-USD'],
  ['XRP', 'XRP', 'XRP-USD'],
  ['BNB', 'BNB', 'BNB-USD'],
  ['SOL', 'Solana', 'SOL-USD'],
  ['DOGE', 'Dogecoin', 'DOGE-USD'],
  ['ADA', 'Cardano', 'ADA-USD'],
  ['TRX', 'TRON', 'TRX-USD'],
  ['TON', 'Toncoin', 'TON11419-USD'],
  ['AVAX', 'Avalanche', 'AVAX-USD'],
  ['LINK', 'Chainlink', 'LINK-USD'],
  ['SUI', 'Sui', 'SUI20947-USD'],
  ['SHIB', 'Shiba Inu', 'SHIB-USD'],
  ['DOT', 'Polkadot', 'DOT-USD'],
  ['BCH', 'Bitcoin Cash', 'BCH-USD'],
  ['LTC', 'Litecoin', 'LTC-USD'],
  ['XLM', 'Stellar', 'XLM-USD'],
  ['UNI', 'Uniswap', 'UNI7083-USD'],
  ['PEPE', 'Pepe', 'PEPE24478-USD'],
  ['NEAR', 'NEAR Protocol', 'NEAR-USD'],
  ['AAVE', 'Aave', 'AAVE-USD'],
  ['HBAR', 'Hedera', 'HBAR-USD'],
  ['ICP', 'Internet Computer', 'ICP-USD'],
  ['ETC', 'Ethereum Classic', 'ETC-USD'],
]
