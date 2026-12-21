/* Kompresi foto bukti di HP sebelum disimpan/dikirim: sisi terpanjang 1600 px, JPEG ±200–400 KB.
 * Foto iPhone (HEIC) otomatis diubah ke JPEG oleh browser saat dipilih/diambil. */
export async function compressImage(file, max = 1600, quality = 0.72) {
  let src, w, h;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
    w = src.width; h = src.height;
  } catch (e) {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Foto tidak bisa dibaca')); i.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const encode = (m, q) => {
    const k = Math.min(1, m / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return new Promise((res) => c.toBlob(res, 'image/jpeg', q));
  };
  let b = await encode(max, quality);
  if (b && b.size > 1200 * 1024) b = await encode(1280, 0.62);
  if (src.close) src.close();
  if (!b) throw new Error('Foto gagal diproses');
  return b;
}
