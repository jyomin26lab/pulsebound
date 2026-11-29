// Leave half the ribbon foot (64 CSS px) on either side of an entering note.
export function diagonalLane(width, height, targetRadius) {
  const foot = 64;
  const targetY = Math.min(height / 3, targetRadius + 8);
  const targetX = width - foot / 2 - (width - foot) * targetY / Math.max(1, height);
  const dx = foot / 2 - targetX, dy = height - targetY;
  return { targetX, targetY, dx, dy, length: Math.hypot(dx, dy), angle: Math.atan2(-dx, dy) };
}
