import { describe, expect, it } from 'vitest';
import {
  getShapeSvgPath,
  isPointInShape,
  overlapRatio,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
} from '../geometry';

describe('geometry utilities', () => {
  it('converts between screen and world coordinates accurately', () => {
    const viewport = { x: 120, y: -80, zoom: 1.5 };
    const screen = { x: 420, y: 220 };
    const world = screenToWorld(screen, viewport);
    expect(world).toEqual({ x: 200, y: 200 });
    expect(worldToScreen(world, viewport)).toEqual(screen);
  });

  it('keeps the cursor world point fixed during zoomAtPoint', () => {
    const viewport = { x: 50, y: 40, zoom: 1.0 };
    const cursor = { x: 350, y: 240 };
    const worldBefore = screenToWorld(cursor, viewport);
    const nextViewport = zoomAtPoint(viewport, cursor, 2.0);
    const worldAfter = screenToWorld(cursor, nextViewport);

    expect(nextViewport.zoom).toBe(2.0);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 6);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 6);
  });

  it('clamps zoom bounds', () => {
    const vp = { x: 0, y: 0, zoom: 1 };
    expect(zoomAtPoint(vp, { x: 0, y: 0 }, 0.01).zoom).toBe(0.15);
    expect(zoomAtPoint(vp, { x: 0, y: 0 }, 10).zoom).toBe(3.0);
  });

  it('detects point-in-shape accurately for rect, pill, diamond, and hexagon', () => {
    const rect = { kind: 'rect' as const, x: 0, y: 0, width: 100, height: 60 };
    expect(isPointInShape({ x: 2, y: 2 }, rect)).toBe(true);
    expect(isPointInShape({ x: 101, y: 30 }, rect)).toBe(false);

    const pill = { kind: 'pill' as const, x: 0, y: 0, width: 120, height: 60 };
    expect(isPointInShape({ x: 60, y: 30 }, pill)).toBe(true);
    // Corner outside rounded cap
    expect(isPointInShape({ x: 2, y: 2 }, pill)).toBe(false);

    const diamond = { kind: 'diamond' as const, x: 0, y: 0, width: 100, height: 100 };
    expect(isPointInShape({ x: 50, y: 50 }, diamond)).toBe(true);
    expect(isPointInShape({ x: 10, y: 10 }, diamond)).toBe(false);

    const hexagon = { kind: 'hexagon' as const, x: 0, y: 0, width: 120, height: 80 };
    expect(isPointInShape({ x: 60, y: 40 }, hexagon)).toBe(true);
    expect(isPointInShape({ x: 2, y: 2 }, hexagon)).toBe(false);
  });

  it('computes overlapRatio and SVG paths', () => {
    const outer = { x: 0, y: 0, width: 100, height: 100 };
    const inner = { x: 50, y: 25, width: 100, height: 50 };
    expect(overlapRatio(outer, inner)).toBeCloseTo(0.5, 6);

    expect(
      getShapeSvgPath({ kind: 'diamond', x: 0, y: 0, width: 100, height: 80 })
    ).toContain('M 50 0');
    expect(
      getShapeSvgPath({ kind: 'hexagon', x: 0, y: 0, width: 100, height: 80 })
    ).toContain('Z');
  });
});
