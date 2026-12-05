import type { Edge, Point, PortSide, Rect, ShapeKind, ShapeNode } from '../types/board';
import { distance, getHexagonInset, getOctagonCuts } from './geometry';

export const CARDINAL_PORTS: PortSide[] = ['n', 'e', 's', 'w'];
export const ALL_PORTS: PortSide[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

export function getPortNormal(port: PortSide): Point {
  const diag = Math.SQRT1_2;
  switch (port) {
    case 'n':
      return { x: 0, y: -1 };
    case 'ne':
      return { x: diag, y: -diag };
    case 'e':
      return { x: 1, y: 0 };
    case 'se':
      return { x: diag, y: diag };
    case 's':
      return { x: 0, y: 1 };
    case 'sw':
      return { x: -diag, y: diag };
    case 'w':
      return { x: -1, y: 0 };
    case 'nw':
      return { x: -diag, y: -diag };
  }
}

export function getPortPosition(
  shape: Rect & { kind: ShapeKind },
  port: PortSide
): Point {
  const { x, y, width, height, kind } = shape;
  const cx = x + width / 2;
  const cy = y + height / 2;

  if (kind === 'diamond') {
    switch (port) {
      case 'n':
        return { x: cx, y };
      case 'e':
        return { x: x + width, y: cy };
      case 's':
        return { x: cx, y: y + height };
      case 'w':
        return { x, y: cy };
      case 'ne':
        return { x: cx + width / 4, y: y + height / 4 };
      case 'se':
        return { x: cx + width / 4, y: cy + height / 4 };
      case 'sw':
        return { x: x + width / 4, y: cy + height / 4 };
      case 'nw':
        return { x: x + width / 4, y: y + height / 4 };
    }
  }

  if (kind === 'hexagon') {
    const inset = getHexagonInset(shape);
    switch (port) {
      case 'n':
        return { x: cx, y };
      case 'ne':
        return { x: x + width - inset, y };
      case 'e':
        return { x: x + width, y: cy };
      case 'se':
        return { x: x + width - inset, y: y + height };
      case 's':
        return { x: cx, y: y + height };
      case 'sw':
        return { x: x + inset, y: y + height };
      case 'w':
        return { x, y: cy };
      case 'nw':
        return { x: x + inset, y };
    }
  }

  if (kind === 'pill') {
    const r = Math.min(width, height) / 2;
    const cornerOffset = r * (1 - Math.SQRT1_2);
    switch (port) {
      case 'n':
        return { x: cx, y };
      case 'e':
        return { x: x + width, y: cy };
      case 's':
        return { x: cx, y: y + height };
      case 'w':
        return { x, y: cy };
      case 'ne':
        return { x: x + width - cornerOffset, y: y + cornerOffset };
      case 'se':
        return { x: x + width - cornerOffset, y: y + height - cornerOffset };
      case 'sw':
        return { x: x + cornerOffset, y: y + height - cornerOffset };
      case 'nw':
        return { x: x + cornerOffset, y: y + cornerOffset };
    }
  }

  if (kind === 'gate') {
    const { cutX, cutY } = getOctagonCuts(shape);
    switch (port) {
      case 'n':
        return { x: cx, y };
      case 'ne':
        return { x: x + width - cutX / 2, y: y + cutY / 2 };
      case 'e':
        return { x: x + width, y: cy };
      case 'se':
        return { x: x + width - cutX / 2, y: y + height - cutY / 2 };
      case 's':
        return { x: cx, y: y + height };
      case 'sw':
        return { x: x + cutX / 2, y: y + height - cutY / 2 };
      case 'w':
        return { x, y: cy };
      case 'nw':
        return { x: x + cutX / 2, y: y + cutY / 2 };
    }
  }

  if (kind === 'sticky' || kind === 'artifact') {
    const fold = Math.min(18, width * 0.2, height * 0.25);
    switch (port) {
      case 'n':
        return { x: cx, y };
      case 'ne':
        return { x: x + width - fold / 2, y: y + fold / 2 };
      case 'e':
        return { x: x + width, y: cy };
      case 'se':
        return { x: x + width, y: y + height };
      case 's':
        return { x: cx, y: y + height };
      case 'sw':
        return { x, y: y + height };
      case 'w':
        return { x, y: cy };
      case 'nw':
        return { x, y };
    }
  }

  // 'rect' | 'group'
  switch (port) {
    case 'n':
      return { x: cx, y };
    case 'ne':
      return { x: x + width, y };
    case 'e':
      return { x: x + width, y: cy };
    case 'se':
      return { x: x + width, y: y + height };
    case 's':
      return { x: cx, y: y + height };
    case 'sw':
      return { x, y: y + height };
    case 'w':
      return { x, y: cy };
    case 'nw':
      return { x, y };
  }
}

export function findNearestPort(
  shape: Rect & { kind: ShapeKind },
  worldPoint: Point,
  ports: PortSide[] = ALL_PORTS
): { port: PortSide; point: Point; dist: number } {
  let bestPort: PortSide = ports[0];
  let bestPoint = getPortPosition(shape, bestPort);
  let bestDist = distance(worldPoint, bestPoint);

  for (let i = 1; i < ports.length; i++) {
    const port = ports[i];
    const pt = getPortPosition(shape, port);
    const d = distance(worldPoint, pt);
    if (d < bestDist) {
      bestDist = d;
      bestPort = port;
      bestPoint = pt;
    }
  }
  return { port: bestPort, point: bestPoint, dist: bestDist };
}

export function findSnapTarget(
  worldPoint: Point,
  shapes: Record<string, ShapeNode> | ShapeNode[],
  excludeShapeId: string | null,
  snapRadius: number
): { shapeId: string; port: PortSide; point: Point; dist: number } | null {
  const list = Array.isArray(shapes) ? shapes : Object.values(shapes);
  let best: { shapeId: string; port: PortSide; point: Point; dist: number } | null = null;

  for (const shape of list) {
    if (shape.id === excludeShapeId) continue;
    const candidate = findNearestPort(shape, worldPoint, ALL_PORTS);
    if (candidate.dist <= snapRadius && (!best || candidate.dist < best.dist)) {
      best = {
        shapeId: shape.id,
        port: candidate.port,
        point: candidate.point,
        dist: candidate.dist,
      };
    }
  }
  return best;
}

export function computeBezierPath(
  start: Point,
  startNormal: Point,
  end: Point,
  endNormal: Point
): { d: string; labelPoint: Point } {
  const dist = distance(start, end);
  const handleLen = Math.max(36, Math.min(180, dist * 0.42));

  const c1: Point = {
    x: start.x + startNormal.x * handleLen,
    y: start.y + startNormal.y * handleLen,
  };
  const c2: Point = {
    x: end.x + endNormal.x * handleLen,
    y: end.y + endNormal.y * handleLen,
  };

  // Exact cubic Bezier midpoint at t = 0.5
  const labelPoint: Point = {
    x: 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x,
    y: 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y,
  };

  const d = `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
  return { d, labelPoint };
}

function snapNormalToCardinal(n: Point): Point {
  if (Math.abs(n.x) >= Math.abs(n.y)) {
    return { x: n.x >= 0 ? 1 : -1, y: 0 };
  }
  return { x: 0, y: n.y >= 0 ? 1 : -1 };
}

function dedupeSequentialPoints(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const pt of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      out.push(pt);
    }
  }
  // Remove collinear middle points
  if (out.length <= 2) return out;
  const cleaned: Point[] = [out[0]];
  for (let i = 1; i < out.length - 1; i++) {
    const a = cleaned[cleaned.length - 1];
    const b = out[i];
    const c = out[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
    const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
    if (!sameX && !sameY) {
      cleaned.push(b);
    }
  }
  cleaned.push(out[out.length - 1]);
  return cleaned;
}

export function computeOrthogonalPath(
  start: Point,
  startNormal: Point,
  end: Point,
  endNormal: Point
): { d: string; points: Point[]; labelPoint: Point } {
  const stub = 24;
  const sn = snapNormalToCardinal(startNormal);
  const en = snapNormalToCardinal(endNormal);

  const p1: Point = { x: start.x + sn.x * stub, y: start.y + sn.y * stub };
  const p2: Point = { x: end.x + en.x * stub, y: end.y + en.y * stub };

  const rawPoints: Point[] = [start, p1];

  const startHorizontal = Math.abs(sn.x) > 0;
  const endHorizontal = Math.abs(en.x) > 0;

  if (startHorizontal && endHorizontal) {
    const midX = (p1.x + p2.x) / 2;
    if ((p1.x - start.x) * (p2.x - p1.x) >= 0) {
      rawPoints.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    } else {
      const midY = (p1.y + p2.y) / 2;
      rawPoints.push(
        { x: p1.x, y: midY },
        { x: p2.x, y: midY }
      );
    }
  } else if (!startHorizontal && !endHorizontal) {
    const midY = (p1.y + p2.y) / 2;
    if ((p1.y - start.y) * (p2.y - p1.y) >= 0) {
      rawPoints.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    } else {
      const midX = (p1.x + p2.x) / 2;
      rawPoints.push(
        { x: midX, y: p1.y },
        { x: midX, y: p2.y }
      );
    }
  } else if (startHorizontal) {
    rawPoints.push({ x: p2.x, y: p1.y });
  } else {
    rawPoints.push({ x: p1.x, y: p2.y });
  }

  rawPoints.push(p2, end);
  const points = dedupeSequentialPoints(rawPoints);

  // Build rounded-corner SVG path using Q
  const radius = 8;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const dPrev = distance(prev, curr);
    const dNext = distance(curr, next);
    const r = Math.min(radius, dPrev / 2, dNext / 2);

    if (r < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const enter: Point = {
      x: curr.x - ((curr.x - prev.x) / dPrev) * r,
      y: curr.y - ((curr.y - prev.y) / dPrev) * r,
    };
    const exit: Point = {
      x: curr.x + ((next.x - curr.x) / dNext) * r,
      y: curr.y + ((next.y - curr.y) / dNext) * r,
    };

    d += ` L ${enter.x} ${enter.y} Q ${curr.x} ${curr.y} ${exit.x} ${exit.y}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;

  // Label point at midpoint of the longest segment
  let bestLen = -1;
  let labelPoint: Point = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
  };
  for (let i = 0; i < points.length - 1; i++) {
    const segLen = distance(points[i], points[i + 1]);
    if (segLen > bestLen) {
      bestLen = segLen;
      labelPoint = {
        x: (points[i].x + points[i + 1].x) / 2,
        y: (points[i].y + points[i + 1].y) / 2,
      };
    }
  }

  return { d, points, labelPoint };
}

export interface EdgeGeometry {
  start: Point;
  end: Point;
  d: string;
  labelPoint: Point;
}

export function computeEdgeGeometry(
  edge: Edge,
  shapes: Record<string, ShapeNode>
): EdgeGeometry | null {
  const source = shapes[edge.sourceShapeId];
  const target = shapes[edge.targetShapeId];
  if (!source || !target) return null;

  const start = getPortPosition(source, edge.sourcePort);
  const end = getPortPosition(target, edge.targetPort);
  const startNormal = getPortNormal(edge.sourcePort);
  const endNormal = getPortNormal(edge.targetPort);

  if (edge.routing === 'orthogonal') {
    const ortho = computeOrthogonalPath(start, startNormal, end, endNormal);
    return { start, end, d: ortho.d, labelPoint: ortho.labelPoint };
  }

  const bezier = computeBezierPath(start, startNormal, end, endNormal);
  return { start, end, d: bezier.d, labelPoint: bezier.labelPoint };
}
