import { MIN_SHAPE_HEIGHT, MIN_SHAPE_WIDTH } from '../constants/presets';
import type { Point, Rect, ShapeKind, ShapeNode, TextNode } from '../types/board';
import {
  distance,
  getCombinedBounds,
  getRectCenter,
  isPointInShape,
  overlapRatio,
} from './geometry';

/**
 * Finds all unbound TextNodes spatially enclosed by the given shape.
 * Matches when:
 * - the text node's center lies inside the shape's geometry AND at least 50% of its area overlaps, OR
 * - at least 65% of the text node's area lies inside the shape's bounding box and its center is in the shape.
 */
export function findContainedTextNodes(
  shape: Rect & { kind: ShapeKind },
  textNodes: Record<string, TextNode> | TextNode[]
): TextNode[] {
  const list = Array.isArray(textNodes) ? textNodes : Object.values(textNodes);
  return list
    .filter((node) => {
      if (node.parentShapeId !== null) return false;
      if (!node.text.trim()) return false;
      const center = getRectCenter(node);
      const ratio = overlapRatio(shape, node);
      if (isPointInShape(center, shape) && ratio >= 0.5) {
        return true;
      }
      return ratio >= 0.65 && isPointInShape(center, shape);
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Computes relative offset of a TextNode inside its parent shape
 * so binding preserves exact visual coordinates with zero jump.
 */
export function computeBoundOffset(
  shape: Rect,
  textNode: Rect
): { offsetX: number; offsetY: number } {
  return {
    offsetX: textNode.x - shape.x,
    offsetY: textNode.y - shape.y,
  };
}

/**
 * Computes centered relative offsets for one or more bound TextNodes,
 * stacking multiple nodes vertically with a 4px gap.
 */
export function computeCenteredTextOffsets(
  shape: Rect,
  childTexts: TextNode[]
): Array<{ id: string; offsetX: number; offsetY: number; x: number; y: number }> {
  if (childTexts.length === 0) return [];
  const gap = 4;
  const totalHeight =
    childTexts.reduce((acc, t) => acc + t.height, 0) +
    gap * (childTexts.length - 1);
  let currentY = shape.y + (shape.height - totalHeight) / 2;

  return childTexts.map((t) => {
    const x = shape.x + (shape.width - t.width) / 2;
    const y = currentY;
    currentY += t.height + gap;
    return {
      id: t.id,
      offsetX: x - shape.x,
      offsetY: y - shape.y,
      x,
      y,
    };
  });
}

/**
 * Keeps a bound TextNode inside reasonable margins when its parent shape resizes.
 */
export function clampBoundTextOffset(
  shape: ShapeNode,
  textNode: TextNode,
  offsetX: number,
  offsetY: number
): { offsetX: number; offsetY: number } {
  const padding = 8;
  const maxX = Math.max(padding, shape.width - textNode.width - padding);
  const maxY = Math.max(padding, shape.height - textNode.height - padding);
  return {
    offsetX: Math.min(Math.max(padding, offsetX), maxX),
    offsetY: Math.min(Math.max(padding, offsetY), maxY),
  };
}

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return distance(point, lineStart);
  const t = ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lenSq;
  const proj = { x: lineStart.x + t * dx, y: lineStart.y + t * dy };
  return distance(point, proj);
}

export function douglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export interface FreehandClassification {
  kind: ShapeKind;
  rect: Rect;
}

function polygonArea(pts: Point[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) / 2;
}

/**
 * Classifies a sketched freehand loop into the closest canonical ShapeKind + bounding Rect.
 * Returns null if the stroke is too small (< 24px span) to be an intentional shape.
 */
export function classifyFreehandStroke(
  points: Point[]
): FreehandClassification | null {
  if (points.length < 4) return null;

  const bounds = getCombinedBounds(
    points.map((p) => ({ x: p.x, y: p.y, width: 0, height: 0 }))
  );
  if (!bounds) return null;
  if (bounds.width < 24 && bounds.height < 24) return null;

  const rect: Rect = {
    x: bounds.x,
    y: bounds.y,
    width: Math.max(MIN_SHAPE_WIDTH, bounds.width),
    height: Math.max(MIN_SHAPE_HEIGHT, bounds.height),
  };

  const diag = Math.hypot(bounds.width, bounds.height);
  const simplified = douglasPeucker(points, Math.max(6, diag * 0.045));
  // Remove closing duplicate if close to start
  const vertices =
    simplified.length > 3 &&
    distance(simplified[0], simplified[simplified.length - 1]) < diag * 0.2
      ? simplified.slice(0, -1)
      : simplified;

  // Compute area fill ratio relative to bounding box:
  // Diamond ~ 0.50, Pill (capsule/ellipse) ~ 0.785, Hexagon ~ 0.82, Rect ~ 0.95+
  const bboxArea = Math.max(1, bounds.width * bounds.height);
  const fillRatio = polygonArea(points) / bboxArea;

  // Check proximity to diamond cardinal midpoints vs bounding box corners
  const midpoints: Point[] = [
    { x: bounds.x + bounds.width / 2, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height / 2 },
  ];
  const corners: Point[] = [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
  ];

  const avgMinDist = (targets: Point[], sample: Point[]) => {
    let sum = 0;
    for (const t of targets) {
      let best = Infinity;
      for (const s of sample) {
        const d = distance(t, s);
        if (d < best) best = d;
      }
      sum += best;
    }
    return sum / targets.length;
  };

  const midpointErr = avgMinDist(midpoints, points) / diag;
  const cornerErr = avgMinDist(corners, points) / diag;

  // Diamond: low fill ratio (~0.40 - 0.63) and stroke passes near cardinal midpoints while staying away from corners
  if (fillRatio < 0.64 && midpointErr < 0.14 && cornerErr > 0.14) {
    return { kind: 'diamond', rect };
  }

  // Hexagon: 5..7 simplified vertices, left/right side tips near midpoints, moderate-high fill ratio
  const leftTipHit =
    Math.min(...points.map((p) => distance(p, midpoints[3]))) / diag < 0.12;
  const rightTipHit =
    Math.min(...points.map((p) => distance(p, midpoints[1]))) / diag < 0.12;
  if (
    vertices.length >= 5 &&
    vertices.length <= 8 &&
    leftTipHit &&
    rightTipHit &&
    cornerErr > 0.1 &&
    fillRatio >= 0.64 &&
    fillRatio <= 0.89
  ) {
    return { kind: 'hexagon', rect };
  }

  // Pill: rounded ends (higher corner error, smooth many vertices or wide capsule aspect)
  if (cornerErr > 0.115 && (vertices.length >= 7 || bounds.width > bounds.height * 1.6)) {
    return { kind: 'pill', rect };
  }

  return { kind: 'rect', rect };
}
