import { briefHeading, briefSections, type ScannerBrief } from './scannerBrief';

// Static QR points to https://www.mktscanner.com/sample only. No report identifiers.
const publicSample = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKQAAACkAQAAAAAxzrjsAAABWklEQVR4nO2XMXIDMQwDl5n04A/8/2fdD8AXIMUlbhJ75hymiyoJxQ6HIiiqwvc1bz+I8K++pFZVd/f01FBVvcElUaIYSffD77nvQIlpDNWmdJHwmAuARm36OuEpt3XccONe5IYWOqhME3qDW6FA9/OAvOC3dzid3Li+9jv1O1U1dTCEnt7JA4mNITEiWCv1SxJJOCGRIrLEJdgkICewFS9CiSWDg7d8nIGRJm01vkp4fG8yinCQ5bX8JhhZyEHSFlcKQjqD1lqfNBPKZQrafZHwpH4DIMWnN5byYGQpp+u8V78+o7ZxMFm7tyixTVDkvfcNesRoMpUZb73+fRzhEFS76BcIP6xEQY6xcwpr9RtKGNo3d+OdeAEpMtHncLIQ7xsogQbaxqPeyi8SdhQEe/0XQKqAQX27SHg+R5XmaI7GO/PZ5wiJLWIR1vovIENIhOMVbv3/W/5U/QBKDxH9SMc6yQAAAABJRU5ErkJggg==';

const face = (size: number, weight: number) => weight + ' ' + size + 'px "Pretendard Variable", sans-serif';

export function fitCardText(text: string, maxWidth: number, maxLines: number, width: (value: string) => number) {
  const lines: string[] = [];
  let line = '';
  // Never scan the entire report when a single value is exceptionally long.
  const bounded = text.slice(0, 1200);
  let clipped = false;
  outer: for (const word of bounded.split(/\s+/u)) {
    const candidate = line ? line + ' ' + word : word;
    if (width(candidate) <= maxWidth) { line = candidate; continue; }
    if (line) {
      lines.push(line); line = '';
      if (lines.length === maxLines) { clipped = true; break; }
    }
    if (width(word) <= maxWidth) { line = word; continue; }
    const parts = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('ko', {granularity:'grapheme'}).segment(word), p => p.segment)
      : Array.from(word);
    for (const part of parts) {
      if (width(line + part) > maxWidth) {
        lines.push(line); line = '';
        if (lines.length === maxLines) { clipped = true; break outer; }
      }
      line += part;
    }
  }
  if (line) lines.push(line);
  if ((clipped || bounded.length < text.length) && lines.length) {
    const last = lines.pop()!;
    const letters = Array.from(last);
    while (letters.length && width(letters.join('') + '…') > maxWidth) letters.pop();
    lines.push(letters.join('').trimEnd() + '…');
    clipped = true;
  }
  // Balance a short last line by moving whole words only. Never split a Korean syllable block.
  if (!clipped) {
    for (let round = 0; round < lines.length; round++) {
      for (let i = lines.length - 1; i > 0; i--) {
        const left = lines[i - 1], right = lines[i];
        const split = left.lastIndexOf(' ');
        if (split < 1) continue;
        const a = left.slice(0, split), b = left.slice(split + 1) + ' ' + right;
        if (width(b) <= maxWidth && Math.abs(width(a) - width(b)) < Math.abs(width(left) - width(right))) {
          lines[i - 1] = a; lines[i] = b;
        }
      }
    }
  }
  return {lines, clipped};
}

let qr: Promise<HTMLImageElement> | undefined;
function publicCode() {
  return qr ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => { qr = undefined; reject(new Error('QR')); };
    image.src = publicSample;
  });
}

export async function renderScannerCard(row: ScannerBrief) {
  const [image] = await Promise.all([publicCode(), document.fonts?.load(face(42, 700), '마케팅스캐너')]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const ink = '#11233f', blue = '#1745d1', gray = '#465b74';
  const box = (x: number, y: number, w: number, h: number, radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.fill();
  };
  const draw = (text: string, x: number, y: number, px: number, weight: number, color: string) => {
    ctx.font = face(px, weight); ctx.fillStyle = color;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y);
  };
  let shortened = false;
  const paragraph = (text: string, x: number, center: number, width: number, n: number, size: number, min: number, weight: number, color: string) => {
    const wrap = () => {
      ctx.font = face(size, weight);
      return fitCardText(text, width, n, t => ctx.measureText(t).width);
    };
    let result = wrap();
    while (result.clipped && size > min) { size -= 2; result = wrap(); }
    if (result.clipped) shortened = true;
    const spacing = size * 1.32;
    result.lines.forEach((line, i) => draw(line, x, center + spacing * (i - (result.lines.length - 1) / 2), size, weight, color));
  };
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = blue; ctx.fillRect(0, 0, 1080, 12);
  draw('마케팅스캐너', 64, 89, 38, 850, ink);
  if (row.sample) draw('가상 예시 · ' + row.sample, 292, 91, 28, 660, gray);
  const badge = row.role + '  ·  ' + briefHeading(row);
  ctx.font = face(28, 740);
  const badgeWidth = Math.ceil(ctx.measureText(badge).width) + 60;
  box(1016 - badgeWidth, 52, badgeWidth, 74, 37, '#edf3ff');
  draw(badge, 1046 - badgeWidth, 89, 28, 740, blue);
  paragraph(row.title, 64, 222, 950, 2, 58, 46, 820, ink);
  draw('위치', 65, 343, 30, 740, gray);
  paragraph(row.location, 146, 343, 864, 2, 34, 28, 560, gray);
  const sections = briefSections(row).slice(1);
  sections.forEach((section,i) => {
    const top = 410 + i * 242;
    const active = i === 1;
    box(62, top, 956, 222, 30, active ? blue : i === 0 ? '#f2f5fa' : '#eaf7f6');
    draw('0' + (i+1) + '   ' + section.label, 105, top + 46, 29, 720, active ? '#dbe7ff' : i === 0 ? gray : '#08685f');
    paragraph(section.text, 105, top+133, 866, 3, 40, 32, active ? 710 : 620, active ? '#fff' : ink);
  });
  draw('광고 켜기 전, 마케팅스캐너', 65, 1211, 38, 810, ink);
  draw('업종별 체험   ·   mktscanner.com/sample', 65, 1273, 29, 540, gray);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 862, 1154, 164, 164);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(value => value ? resolve(value) : reject(new Error('png')), 'image/png'));
  return {blob, shortened};
}
