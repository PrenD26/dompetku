/* Koin populer: tampil PALING ATAS di Investasi → Crypto (urut kira-kira menurut kapitalisasi
   pasar) dan memberi nama yang rapi. Bentuk: [kode, nama, pasangan Indodax].

   Ini BUKAN batas. Daftar lengkap semua pasangan rupiah Indodax diambil aplikasi sendiri
   (`loadCoins` di lib/pasar/crypto.js), jadi koin di luar daftar ini tetap tampil, bisa
   dicari, dan dibuka. Koin di sini yang tidak ada di Indodax otomatis disaring.
   Pasangan ditulis huruf besar (BTCIDR), bentuk yang diminta endpoint riwayat harga. */
export default [
  ['BTC', 'Bitcoin', 'BTCIDR'],
  ['ETH', 'Ethereum', 'ETHIDR'],
  ['XRP', 'XRP', 'XRPIDR'],
  ['BNB', 'BNB', 'BNBIDR'],
  ['SOL', 'Solana', 'SOLIDR'],
  ['DOGE', 'Dogecoin', 'DOGEIDR'],
  ['ADA', 'Cardano', 'ADAIDR'],
  ['TRX', 'TRON', 'TRXIDR'],
  ['TON', 'Toncoin', 'TONIDR'],
  ['AVAX', 'Avalanche', 'AVAXIDR'],
  ['LINK', 'Chainlink', 'LINKIDR'],
  ['SUI', 'Sui', 'SUIIDR'],
  ['SHIB', 'Shiba Inu', 'SHIBIDR'],
  ['DOT', 'Polkadot', 'DOTIDR'],
  ['BCH', 'Bitcoin Cash', 'BCHIDR'],
  ['LTC', 'Litecoin', 'LTCIDR'],
  ['XLM', 'Stellar', 'XLMIDR'],
  ['UNI', 'Uniswap', 'UNIIDR'],
  ['PEPE', 'Pepe', 'PEPEIDR'],
  ['NEAR', 'NEAR Protocol', 'NEARIDR'],
  ['AAVE', 'Aave', 'AAVEIDR'],
  ['HBAR', 'Hedera', 'HBARIDR'],
  ['ICP', 'Internet Computer', 'ICPIDR'],
  ['ETC', 'Ethereum Classic', 'ETCIDR'],
]
