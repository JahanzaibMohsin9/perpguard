// The one number that matters, drawn big: the distance to liquidation, in an image container to the
// right of the position card's text. It is always a copy of the "LIQ 2.5% away" line in the text, so
// if images fail the card still says everything (the glasses then fall back to the text-only page).

import type { PositionView } from '../../shared/protocol.ts';

/** Where the image sits on the 576x288 lens: the empty right side of the position card. */
export const BIG = { id: 2, name: 'big', x: 360, y: 62, width: 200, height: 100 } as const;

export interface BigNumber {
  value: string; // "2.6%"
  label: string; // "TO LIQUIDATION" | "STALE DATA"
  frame: boolean; // DANGER: boxed, so it reads as an alarm even in peripheral vision
  dim: boolean; // stale numbers are drawn dim
}

/** null = nothing worth drawing big (no liquidation price). Pure, so it is unit-tested. */
export function bigNumberFor(p: PositionView, staleSec: number, staleAfterSec: number): BigNumber | null {
  const d = p.liqDistancePct;
  if (d === null || !Number.isFinite(d)) return null;
  const stale = staleSec >= staleAfterSec;
  return {
    value: d >= 100 ? '>99%' : `${d.toFixed(1)}%`,
    label: stale ? 'STALE DATA' : 'TO LIQUIDATION',
    frame: d < 3 && !stale,
    dim: stale,
  };
}

export function bigKey(b: BigNumber): string {
  return `${b.value}|${b.label}|${b.frame}|${b.dim}`;
}

/** Draws on a canvas of BIG.width x BIG.height. White on black for the glasses (they convert to 4-bit grey). */
export function drawBigNumber(ctx: CanvasRenderingContext2D, b: BigNumber, color = '#ffffff', w: number = BIG.width, h: number = BIG.height) {
  const s = w / BIG.width; // the web demo draws at a higher resolution
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = b.dim ? 0.45 : 1;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (b.frame) {
    ctx.lineWidth = 3 * s;
    ctx.strokeRect(1.5 * s, 1.5 * s, w - 3 * s, h - 3 * s);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let size = 64 * s;
  do {
    ctx.font = `bold ${size}px "Helvetica Neue", Arial, sans-serif`;
    size -= 2 * s;
  } while (ctx.measureText(b.value).width > w - 20 * s && size > 20 * s);
  ctx.fillText(b.value, w / 2, 64 * s);
  ctx.font = `bold ${15 * s}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText(b.label, w / 2, 88 * s);
  ctx.globalAlpha = 1;
}

/** PNG bytes for updateImageRawData. */
export async function bigNumberPng(b: BigNumber): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = BIG.width;
  canvas.height = BIG.height;
  drawBigNumber(canvas.getContext('2d')!, b);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('canvas.toBlob returned null');
  return new Uint8Array(await blob.arrayBuffer());
}
