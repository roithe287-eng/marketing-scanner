import sharp from 'sharp';
import { AccessError } from '../security/request';

// Decode and re-encode raster pixels. Strip metadata, animation, trailing data and non-JPEG payloads.
export async function safeJpeg(input: string, limit = 1024) {
  try {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(input)) throw Error();
    const raw = Buffer.from(input.split(',')[1], 'base64');
    if (raw[0] !== 255 || raw[1] !== 216 || raw[2] !== 255 || raw.length > 345000) throw Error();
    const image = sharp(raw, { limitInputPixels: 2400000 });
    const info = await image.metadata();
    if (info.format !== 'jpeg' || Math.min(info.width, info.height) < 100) throw Error();
    const jpeg = await image
      .resize(limit, limit, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 83 })
      .toBuffer();
    if (jpeg.length > (limit === 1024 ? 190000 : 355000)) throw Error();
    return 'data:image/jpeg;base64,' + jpeg.toString('base64');
  } catch {
    throw new AccessError(400, '화면이 너무 작거나 복잡합니다. 첫 화면만 잘라 다시 올려 주세요.');
  }
}
