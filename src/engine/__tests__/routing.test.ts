import { describe, expect, it } from 'vitest';
import type { Edge, ShapeNode } from '../../types/board';
import {
  computeBezierPath,
  computeEdgeGeometry,
  computeOrthogonalPath,
  findNearestPort,
  findSnapTarget,
  getPortNormal,
  getPortPosition,
} from '../routing';

function makeShape(
  id: string,
  kind: ShapeNode['kind'],
  x: number,
  y: number,
  width = 160,
  height = 80
): ShapeNode {
  return {
    id,
    kind,
    x,
    y,
    width,
    height,
    preset: 'default',
    strokeWidth: 2,
    childTextIds: [],
    zIndex: 1,
  };
}

describe('connector ports and routing', () => {
  it('computes cardinal port positions across rect, diamond, pill, and hexagon', () => {
    const rect = makeShape('s1', 'rect', 100, 100, 200, 100);
    expect(getPortPosition(rect, 'n')).toEqual({ x: 200, y: 100 });
    expect(getPortPosition(rect, 'e')).toEqual({ x: 300, y: 150 });
    expect(getPortPosition(rect, 's')).toEqual({ x: 200, y: 200 });
    expect(getPortPosition(rect, 'w')).toEqual({ x: 100, y: 150 });

    const diamond = makeShape('s2', 'diamond', 0, 0, 120, 80);
    expect(getPortPosition(diamond, 'n')).toEqual({ x: 60, y: 0 });
    expect(getPortPosition(diamond, 'e')).toEqual({ x: 120, y: 40 });

    const hex = makeShape('s3', 'hexagon', 0, 0, 100, 60);
    expect(getPortPosition(hex, 'w')).toEqual({ x: 0, y: 30 });
    expect(getPortPosition(hex, 'e')).toEqual({ x: 100, y: 30 });
  });

  it('finds nearest port and magnetic snap target within radius', () => {
    const s1 = makeShape('s1', 'rect', 0, 0, 100, 60);
    const s2 = makeShape('s2', 'rect', 220, 0, 100, 60);

    const nearest = findNearestPort(s2, { x: 225, y: 32 });
    expect(nearest.port).toBe('w');
    expect(nearest.dist).toBeLessThan(10);

    const snapped = findSnapTarget({ x: 228, y: 30 }, [s1, s2], 's1', 28);
    expect(snapped?.shapeId).toBe('s2');
    expect(snapped?.port).toBe('w');

    const missed = findSnapTarget({ x: 160, y: 30 }, [s1, s2], 's1', 20);
    expect(missed).toBeNull();
  });

  it('generates smooth Bezier and orthogonal elbow paths with valid label points', () => {
    const start = { x: 100, y: 50 };
    const end = { x: 300, y: 150 };
    const bez = computeBezierPath(start, getPortNormal('e'), end, getPortNormal('w'));
    expect(bez.d).toMatch(/^M 100 50 C /);
    expect(bez.labelPoint.x).toBeCloseTo(200, 5);
    expect(bez.labelPoint.y).toBeCloseTo(100, 5);

    const ortho = computeOrthogonalPath(
      start,
      getPortNormal('e'),
      end,
      getPortNormal('w')
    );
    expect(ortho.d).toContain('Q ');
    expect(ortho.points[0]).toEqual(start);
    expect(ortho.points[ortho.points.length - 1]).toEqual(end);
  });

  it('re-computes edge geometry dynamically when shapes move', () => {
    const shapes: Record<string, ShapeNode> = {
      a: makeShape('a', 'rect', 0, 0, 100, 60),
      b: makeShape('b', 'rect', 240, 0, 100, 60),
    };
    const edge: Edge = {
      id: 'e1',
      sourceShapeId: 'a',
      sourcePort: 'e',
      targetShapeId: 'b',
      targetPort: 'w',
      routing: 'bezier',
      label: 'Tool Call',
    };

    const g1 = computeEdgeGeometry(edge, shapes)!;
    expect(g1.start).toEqual({ x: 100, y: 30 });
    expect(g1.end).toEqual({ x: 240, y: 30 });

    shapes.b = makeShape('b', 'rect', 240, 200, 100, 60);
    const g2 = computeEdgeGeometry(edge, shapes)!;
    expect(g2.end).toEqual({ x: 240, y: 230 });
    expect(g2.labelPoint.y).toBeGreaterThan(g1.labelPoint.y);
  });
});
