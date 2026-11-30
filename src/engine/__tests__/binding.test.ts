import { describe, expect, it } from 'vitest';
import type { Point, TextNode } from '../../types/board';
import {
  classifyFreehandStroke,
  computeBoundOffset,
  computeCenteredTextOffsets,
  findContainedTextNodes,
} from '../binding';

function makeText(
  id: string,
  x: number,
  y: number,
  width = 80,
  height = 24,
  parentShapeId: string | null = null
): TextNode {
  return {
    id,
    x,
    y,
    width,
    height,
    text: `Text ${id}`,
    fontSize: 15,
    align: 'left',
    parentShapeId,
  };
}

describe('auto-binding and freehand recognition', () => {
  it('binds unbound text nodes contained inside a drawn shape and ignores already-bound ones', () => {
    const shape = { kind: 'rect' as const, x: 100, y: 100, width: 220, height: 140 };
    const texts: Record<string, TextNode> = {
      t1: makeText('t1', 120, 120, 100, 24, null),
      t2: makeText('t2', 130, 170, 90, 24, null),
      t3: makeText('t3', 140, 140, 80, 24, 'other-shape'), // already bound
      t4: makeText('t4', 400, 120, 80, 24, null), // outside
      t5: { ...makeText('t5', 150, 150, 40, 20, null), text: '   ' }, // empty
    };

    const contained = findContainedTextNodes(shape, texts);
    expect(contained.map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('respects diamond geometry when testing corner-adjacent text', () => {
    const diamond = {
      kind: 'diamond' as const,
      x: 100,
      y: 100,
      width: 200,
      height: 200,
    };
    const centerText = makeText('inside', 170, 188, 60, 24, null);
    const cornerText = makeText('corner', 105, 105, 40, 20, null);

    const contained = findContainedTextNodes(diamond, [centerText, cornerText]);
    expect(contained.map((t) => t.id)).toEqual(['inside']);
  });

  it('preserves exact relative offset on bind and centers on explicit request', () => {
    const shape = { x: 100, y: 200, width: 200, height: 120 };
    const t1 = makeText('t1', 125, 220, 80, 20);
    const t2 = makeText('t2', 125, 250, 100, 20);

    expect(computeBoundOffset(shape, t1)).toEqual({ offsetX: 25, offsetY: 20 });

    const centered = computeCenteredTextOffsets(shape, [t1, t2]);
    expect(centered[0].x).toBe(160);
    expect(centered[1].x).toBe(150);
    expect(centered[0].y).toBe(238);
    expect(centered[1].y).toBe(262);
  });

  it('classifies synthetic freehand rect and diamond loops accurately', () => {
    const rectPts: Point[] = [];
    // Dense rectangular loop (0..200 x 0..120)
    for (let x = 0; x <= 200; x += 20) rectPts.push({ x, y: 0 });
    for (let y = 0; y <= 120; y += 20) rectPts.push({ x: 200, y });
    for (let x = 200; x >= 0; x -= 20) rectPts.push({ x, y: 120 });
    for (let y = 120; y >= 0; y -= 20) rectPts.push({ x: 0, y });

    const rectResult = classifyFreehandStroke(rectPts);
    expect(rectResult?.kind).toBe('rect');

    // Dense diamond loop
    const diamondPts: Point[] = [];
    const lerp = (a: Point, b: Point, steps: number) => {
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        diamondPts.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      }
    };
    lerp({ x: 100, y: 0 }, { x: 200, y: 80 }, 8);
    lerp({ x: 200, y: 80 }, { x: 100, y: 160 }, 8);
    lerp({ x: 100, y: 160 }, { x: 0, y: 80 }, 8);
    lerp({ x: 0, y: 80 }, { x: 100, y: 0 }, 8);

    const diamondResult = classifyFreehandStroke(diamondPts);
    expect(diamondResult?.kind).toBe('diamond');

    // Too small stroke returns null
    expect(
      classifyFreehandStroke([
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 5, y: 5 },
        { x: 0, y: 5 },
      ])
    ).toBeNull();
  });
});
