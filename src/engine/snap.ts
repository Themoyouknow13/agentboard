import type { Rect } from '../types/board';

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export function snapToGrid(value: number, gridSize: number): number {
  if (gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

export function computeAlignmentGuides(
  movingRect: Rect,
  otherRects: Rect[],
  threshold: number
): { dx: number; dy: number; guides: AlignmentGuide[] } {
  if (otherRects.length === 0) {
    return { dx: 0, dy: 0, guides: [] };
  }

  const mLeft = movingRect.x;
  const mCenterX = movingRect.x + movingRect.width / 2;
  const mRight = movingRect.x + movingRect.width;

  const mTop = movingRect.y;
  const mCenterY = movingRect.y + movingRect.height / 2;
  const mBottom = movingRect.y + movingRect.height;

  let bestDx = 0;
  let bestDistX = threshold + 1;
  let snappedXPos: number | null = null;

  let bestDy = 0;
  let bestDistY = threshold + 1;
  let snappedYPos: number | null = null;

  const xSources = [mLeft, mCenterX, mRight];
  const ySources = [mTop, mCenterY, mBottom];

  for (const other of otherRects) {
    const oXs = [other.x, other.x + other.width / 2, other.x + other.width];
    const oYs = [other.y, other.y + other.height / 2, other.y + other.height];

    for (const mx of xSources) {
      for (const ox of oXs) {
        const dist = Math.abs(ox - mx);
        if (dist <= threshold && dist < bestDistX) {
          bestDistX = dist;
          bestDx = ox - mx;
          snappedXPos = ox;
        }
      }
    }

    for (const my of ySources) {
      for (const oy of oYs) {
        const dist = Math.abs(oy - my);
        if (dist <= threshold && dist < bestDistY) {
          bestDistY = dist;
          bestDy = oy - my;
          snappedYPos = oy;
        }
      }
    }
  }

  const guides: AlignmentGuide[] = [];
  const alignedMoving: Rect = {
    x: movingRect.x + bestDx,
    y: movingRect.y + bestDy,
    width: movingRect.width,
    height: movingRect.height,
  };

  if (snappedXPos !== null) {
    let minY = alignedMoving.y;
    let maxY = alignedMoving.y + alignedMoving.height;
    for (const other of otherRects) {
      const oXs = [other.x, other.x + other.width / 2, other.x + other.width];
      if (oXs.some((ox) => Math.abs(ox - snappedXPos!) < 0.5)) {
        minY = Math.min(minY, other.y);
        maxY = Math.max(maxY, other.y + other.height);
      }
    }
    guides.push({
      orientation: 'vertical',
      position: snappedXPos,
      start: minY - 16,
      end: maxY + 16,
    });
  }

  if (snappedYPos !== null) {
    let minX = alignedMoving.x;
    let maxX = alignedMoving.x + alignedMoving.width;
    for (const other of otherRects) {
      const oYs = [other.y, other.y + other.height / 2, other.y + other.height];
      if (oYs.some((oy) => Math.abs(oy - snappedYPos!) < 0.5)) {
        minX = Math.min(minX, other.x);
        maxX = Math.max(maxX, other.x + other.width);
      }
    }
    guides.push({
      orientation: 'horizontal',
      position: snappedYPos,
      start: minX - 16,
      end: maxX + 16,
    });
  }

  return { dx: bestDx, dy: bestDy, guides };
}
