import { MAX_ZOOM, MIN_ZOOM } from '../constants/presets';
import type { Point, Rect, ShapeKind, Viewport } from '../types/board';

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(screen: Point, viewport: Viewport): Point {
  return {
    x: (screen.x - viewport.x) / viewport.zoom,
    y: (screen.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(world: Point, viewport: Viewport): Point {
  return {
    x: world.x * viewport.zoom + viewport.x,
    y: world.y * viewport.zoom + viewport.y,
  };
}

export function zoomAtPoint(
  viewport: Viewport,
  screenPoint: Point,
  nextZoomRaw: number
): Viewport {
  const nextZoom = clampZoom(nextZoomRaw);
  const worldBefore = screenToWorld(screenPoint, viewport);
  return {
    zoom: nextZoom,
    x: screenPoint.x - worldBefore.x * nextZoom,
    y: screenPoint.y - worldBefore.y * nextZoom,
  };
}

export function normalizeRect(start: Point, end: Point): Rect {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);
  return { x, y, width, height };
}

export function rectContainsPoint(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function intersectionArea(a: Rect, b: Rect): number {
  const xOverlap = Math.max(
    0,
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  );
  const yOverlap = Math.max(
    0,
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  );
  return xOverlap * yOverlap;
}

/**
 * Fraction of `inner` area overlapped by `outer` (0..1).
 */
export function overlapRatio(outer: Rect, inner: Rect): number {
  const innerArea = inner.width * inner.height;
  if (innerArea <= 0) return 0;
  return intersectionArea(outer, inner) / innerArea;
}

export function getRectCenter(rect: Rect): Point {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
}

export function getCombinedBounds(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.width > maxX) maxX = r.x + r.width;
    if (r.y + r.height > maxY) maxY = r.y + r.height;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function getDiamondPoints(rect: Rect): Point[] {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  return [
    { x: cx, y: rect.y },
    { x: rect.x + rect.width, y: cy },
    { x: cx, y: rect.y + rect.height },
    { x: rect.x, y: cy },
  ];
}

/**
 * Flat-top hexagon whose horizontal inset is min(width * 0.18, height * 0.42).
 */
export function getHexagonInset(rect: Rect): number {
  return Math.min(rect.width * 0.18, rect.height * 0.42);
}

export function getHexagonPoints(rect: Rect): Point[] {
  const inset = getHexagonInset(rect);
  const { x, y, width, height } = rect;
  const cy = y + height / 2;
  return [
    { x: x + inset, y },
    { x: x + width - inset, y },
    { x: x + width, y: cy },
    { x: x + width - inset, y: y + height },
    { x: x + inset, y: y + height },
    { x, y: cy },
  ];
}

export function getOctagonCuts(rect: Rect): { cutX: number; cutY: number } {
  return {
    cutX: Math.min(rect.width * 0.2, rect.height * 0.36, 26),
    cutY: Math.min(rect.height * 0.28, rect.width * 0.22, 24),
  };
}

export function getOctagonPoints(rect: Rect): Point[] {
  const { cutX, cutY } = getOctagonCuts(rect);
  const { x, y, width, height } = rect;
  return [
    { x: x + cutX, y },
    { x: x + width - cutX, y },
    { x: x + width, y: y + cutY },
    { x: x + width, y: y + height - cutY },
    { x: x + width - cutX, y: y + height },
    { x: x + cutX, y: y + height },
    { x, y: y + height - cutY },
    { x, y: y + cutY },
  ];
}

export function isPointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInShape(
  point: Point,
  shape: Rect & { kind: ShapeKind }
): boolean {
  if (!rectContainsPoint(shape, point)) return false;

  switch (shape.kind) {
    case 'rect':
    case 'group':
      return true;
    case 'sticky':
    case 'artifact': {
      const fold = Math.min(18, shape.width * 0.2, shape.height * 0.25);
      // Exclude chamfered top-right triangle
      const inFold =
        point.x > shape.x + shape.width - fold &&
        point.y < shape.y + fold &&
        point.x - (shape.x + shape.width - fold) > point.y - shape.y;
      return !inFold;
    }
    case 'gate': {
      return isPointInPolygon(point, getOctagonPoints(shape));
    }
    case 'pill': {
      const r = Math.min(shape.width, shape.height) / 2;
      const leftCircleX = shape.x + r;
      const rightCircleX = shape.x + shape.width - r;
      const cy = shape.y + shape.height / 2;
      if (point.x >= leftCircleX && point.x <= rightCircleX) {
        return true;
      }
      const circleX = point.x < leftCircleX ? leftCircleX : rightCircleX;
      const dx = point.x - circleX;
      const dy = point.y - cy;
      return dx * dx + dy * dy <= r * r + 1e-6;
    }
    case 'diamond': {
      const rx = shape.width / 2;
      const ry = shape.height / 2;
      if (rx <= 0 || ry <= 0) return false;
      const cx = shape.x + rx;
      const cy = shape.y + ry;
      return Math.abs(point.x - cx) / rx + Math.abs(point.y - cy) / ry <= 1 + 1e-6;
    }
    case 'hexagon': {
      return isPointInPolygon(point, getHexagonPoints(shape));
    }
  }
}

export function getShapeSvgPath(shape: Rect & { kind: ShapeKind }): string {
  const { x, y, width, height, kind } = shape;
  switch (kind) {
    case 'rect': {
      const r = Math.min(10, width / 4, height / 4);
      return roundedRectPath(x, y, width, height, r);
    }
    case 'group': {
      const r = Math.min(14, width / 4, height / 4);
      return roundedRectPath(x, y, width, height, r);
    }
    case 'sticky':
    case 'artifact': {
      const fold = Math.min(18, width * 0.2, height * 0.25);
      const r = 6;
      return [
        `M ${x + r} ${y}`,
        `L ${x + width - fold} ${y}`,
        `L ${x + width} ${y + fold}`,
        `L ${x + width} ${y + height - r}`,
        `A ${r} ${r} 0 0 1 ${x + width - r} ${y + height}`,
        `L ${x + r} ${y + height}`,
        `A ${r} ${r} 0 0 1 ${x} ${y + height - r}`,
        `L ${x} ${y + r}`,
        `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
        'Z',
      ].join(' ');
    }
    case 'gate': {
      const pts = getOctagonPoints(shape);
      return `M ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
    }
    case 'pill': {
      const r = Math.min(width, height) / 2;
      return roundedRectPath(x, y, width, height, r);
    }
    case 'diamond': {
      const pts = getDiamondPoints(shape);
      return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y} L ${pts[2].x} ${pts[2].y} L ${pts[3].x} ${pts[3].y} Z`;
    }
    case 'hexagon': {
      const pts = getHexagonPoints(shape);
      return `M ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} Z`;
    }
  }
}

export function roundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  return [
    `M ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `A ${r} ${r} 0 0 1 ${x + width} ${y + r}`,
    `L ${x + width} ${y + height - r}`,
    `A ${r} ${r} 0 0 1 ${x + width - r} ${y + height}`,
    `L ${x + r} ${y + height}`,
    `A ${r} ${r} 0 0 1 ${x} ${y + height - r}`,
    `L ${x} ${y + r}`,
    `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
    'Z',
  ].join(' ');
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
