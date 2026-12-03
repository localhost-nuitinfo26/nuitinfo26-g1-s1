/**
 * Turn an SVG string into a PNG file the visitor downloads (Inventor card, quiz
 * certificate). Everything happens in the browser: no upload, no server.
 */
import { svgUrl } from './art';

export async function downloadSvgAsPng(svg: string, width: number, height: number, filename: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = svgUrl(svg);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
  canvas.width = canvas.height = 0; // release the bitmap at once
  if (!blob) throw new Error('PNG export failed');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A file-name-safe slug. */
export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'humanity-2046';
