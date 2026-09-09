import { patchPressure } from "../physics/vehicle.js";

export function drawContactMap(canvas, patch) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width,
    h = canvas.height;
  const image = ctx.createImageData(w, h);
  // All maps use the same physical extent and 0..800 kPa scale for comparison.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const xM = (y / h - 0.5) * 0.36;
      const zM = (x / w - 0.5) * 0.32;
      const pressure = patchPressure(patch, xM, zM) / 1000;
      const t = Math.min(1, pressure / 800);
      const i = (x + y * w) * 4;
      image.data[i] = pressure > 0 ? Math.round(45 + 205 * t) : 26;
      image.data[i + 1] = pressure > 0 ? Math.round(113 - 71 * t) : 33;
      image.data[i + 2] = pressure > 0 ? Math.round(225 - 208 * t) : 29;
      image.data[i + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = "#73897c";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 4);
  ctx.lineTo(w / 2, 16);
  ctx.moveTo(w / 2 - 3, 13);
  ctx.lineTo(w / 2, 16);
  ctx.lineTo(w / 2 + 3, 13);
  ctx.stroke();
}
