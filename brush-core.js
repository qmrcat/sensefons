// Modifica només la transparència; conserva els colors i l’alfa màxim de l’original.
export function dab(pixels, original, width, height, x, y, radius, softness, restore, bounds = { x: 0, y: 0, width, height }) {
  let changed = false;
  const left = Math.max(bounds.x, Math.floor(x - radius)), right = Math.min(bounds.x + bounds.width - 1, Math.ceil(x + radius));
  const top = Math.max(bounds.y, Math.floor(y - radius)), bottom = Math.min(bounds.y + bounds.height - 1, Math.ceil(y + radius));
  for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) {
    const distance = Math.hypot(col + .5 - x, row + .5 - y) / radius;
    if (distance >= 1) continue;
    const weight = softness ? Math.min(1, (1 - distance) / softness) : 1;
    const i = (row * width + col) * 4 + 3, target = restore ? original[i] : 0;
    const alpha = Math.round(pixels[i] + (target - pixels[i]) * weight);
    changed ||= alpha !== pixels[i];
    pixels[i] = alpha;
  }
  return changed;
}
export const readAlpha = rgba => Uint8Array.from({ length: rgba.length / 4 }, (_, i) => rgba[i * 4 + 3]);
export function writeAlpha(rgba, alpha) { for (let i = 0; i < alpha.length; i++) rgba[i * 4 + 3] = alpha[i]; }
