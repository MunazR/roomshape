export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function labelFits(rect: ScreenRect, occupied: ScreenRect[], width: number, height: number, gap = 3) {
  if (rect.left < gap || rect.top < gap || rect.right > width - gap || rect.bottom > height - gap) return false;
  return occupied.every(other => rect.left >= other.right + gap || rect.right <= other.left - gap ||
    rect.top >= other.bottom + gap || rect.bottom <= other.top - gap);
}

export function planScale(pixelsPerFoot: number) {
  if (!Number.isFinite(pixelsPerFoot) || pixelsPerFoot <= 0) return;
  const distances = [.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  const feet = distances.reduce((best, next) => Math.abs(next * pixelsPerFoot - 65) < Math.abs(best * pixelsPerFoot - 65) ? next : best);
  return { feet, pixels: pixelsPerFoot * feet };
}
