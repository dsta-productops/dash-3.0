// @ts-nocheck
import type { Point } from "./api";

// Cool -> hot ramp for the heat layer (Tailwind blue-500, amber-500, red-500).
const RAMP: [number, string][] = [[0, "#3b82f6"], [0.65, "#f59e0b"], [1, "#ef4444"]];

/** Accumulate soft blobs into an intensity layer, then colour it through the ramp. Points: x is a fraction of width, y is px. */
export function drawHeat(ctx: CanvasRenderingContext2D, w: number, h: number, points: Point[], radius = 30) {
  if (!points.length) return;
  const max = Math.max(...points.map((p) => p.n));

  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const lc = layer.getContext("2d");
  if (!lc) return;
  for (const p of points) {
    const x = p.x * w;
    const a = Math.min(1, 0.15 + (p.n / max) * 0.85);
    const g = lc.createRadialGradient(x, p.y, 0, x, p.y, radius);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    lc.fillStyle = g;
    lc.fillRect(x - radius, p.y - radius, radius * 2, radius * 2);
  }

  const ramp = document.createElement("canvas");
  ramp.width = 256;
  ramp.height = 1;
  const rc = ramp.getContext("2d");
  if (!rc) return;
  const grad = rc.createLinearGradient(0, 0, 256, 0);
  for (const [at, color] of RAMP) grad.addColorStop(at, color);
  rc.fillStyle = grad;
  rc.fillRect(0, 0, 256, 1);
  const lut = rc.getImageData(0, 0, 256, 1).data;

  const img = lc.getImageData(0, 0, w, h);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3];
    if (!a) continue;
    px[i] = lut[a * 4];
    px[i + 1] = lut[a * 4 + 1];
    px[i + 2] = lut[a * 4 + 2];
    px[i + 3] = Math.min(190, a * 1.1);
  }
  ctx.putImageData(img, 0, 0);
}
