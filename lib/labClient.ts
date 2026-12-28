import { requestJson } from './client/request';
import { isTool, type Tool } from './lab';

export function shareHeaders(): Record<string, string> {
  try {
    const v = JSON.parse(sessionStorage.getItem('ms:lab:share') || 'null');
    if (v?.until > Date.now() && /^[a-zA-Z0-9_-]{43}$/.test(v.ticket)) return { 'x-recall-path': v.ticket };
    sessionStorage.removeItem('ms:lab:share');
  } catch {}
  return {};
}

export function postLab<T>(data: object, recall = false) {
  return requestJson<T>(
    '/api/lab' + (recall ? '/recall' : ''),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shareHeaders() },
      body: JSON.stringify(data),
    },
    45000
  );
}
export const message = (e: unknown) => (e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');
const source = 'ms:lab:source';
export function visitTool(tool: Tool, fromShare: boolean) {
  try {
    sessionStorage.setItem(source, JSON.stringify({ tool, until: Date.now() + 1800000 }));
  } catch {}
  void postLab({ action: 'view', tool, fromShare }).catch(() => {});
}
export function toolHeaders(): Record<string, string> {
  try {
    const v = JSON.parse(sessionStorage.getItem(source) || 'null');
    if (v?.until > Date.now() && isTool(v.tool)) return { 'x-scanner-tool': v.tool };
  } catch {}
  return {};
}
export async function compressImage(file: File, cut = false, textCrop = false) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('8MB 이하의 JPG, PNG 또는 WebP 이미지를 선택하세요.');
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    if (Math.min(img.width, img.height) < (textCrop ? 36 : 100) || img.width * img.height > 30000000)
      throw Error('이미지 크기를 확인하세요. 첫 화면만 잘라 올리면 더 잘 보입니다.');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const height = cut ? Math.min(img.height, Math.round((img.width * 16) / 9)) : img.height;
    for (const size of [1280, 1024, 880, 720]) {
      const edge = textCrop ? 16 : 0;
      const ratio = Math.min(textCrop ? 2 : 1, (size - 2*edge) / Math.max(img.width, height));
      const widthOut = Math.round(img.width * ratio), heightOut = Math.round(height * ratio);
      canvas.width = Math.max(100, widthOut + edge*2);
      canvas.height = Math.max(100, heightOut + edge*2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, img.width, height, Math.floor((canvas.width-widthOut)/2), Math.floor((canvas.height-heightOut)/2), widthOut, heightOut);
      const data = canvas.toDataURL('image/jpeg', textCrop ? 0.93 : 0.85);
      if (data.length <= 450000 && Math.min(canvas.width, canvas.height) >= 100) return data;
    }
    throw Error('첫 화면만 잘라 다시 올려 주세요.');
  } finally {
    URL.revokeObjectURL(src);
  }
}
