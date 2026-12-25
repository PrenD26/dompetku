/* Screenshot → data URL JPEG yang cukup kecil untuk dikirim ke Avara AI (lebar maks. 1080 px). */
export async function gambarKeDataUrl(file, maxW = 1080) {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, maxW / bmp.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close?.()
  let q = 0.86
  let url = canvas.toDataURL('image/jpeg', q)
  while (url.length > 2_900_000 && q > 0.45) { q -= 0.12; url = canvas.toDataURL('image/jpeg', q) }
  return url
}
