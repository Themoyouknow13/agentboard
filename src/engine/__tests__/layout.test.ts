import { describe, expect, it } from 'vitest';
import type { BoardData } from '../../types/board';
import { autoLayoutBoard } from '../layout';

function sampleGraph(): BoardData {
  return {
    shapes: {
      a: {
        id: 'a',
        kind: 'pill',
        x: 500,
        y: 500,
        width: 140,
        height: 56,
        preset: 'terminal',
        strokeWidth: 2,
        childTextIds: ['ta'],
        zIndex: 1,
      },
      b: {
        id: 'b',
        kind: 'rect',
        x: 20,
        y: 20,
        width: 180,
        height: 80,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: ['tb'],
        zIndex: 2,
      },
      c: {
        id: 'c',
        kind: 'rect',
        x: 900,
        y: 40,
        width: 180,
        height: 80,
        preset: 'tool',
        strokeWidth: 2,
        childTextIds: ['tc'],
        zIndex: 3,
      },
    },
    textNodes: {
      ta: {
        id: 'ta',
        x: 520,
        y: 518,
        width: 100,
        height: 22,
        text: 'Start',
        fontSize: 14,
        align: 'center',
        parentShapeId: 'a',
        offsetX: 20,
        offsetY: 18,
      },
      tb: {
        id: 'tb',
        x: 50,
        y: 48,
        width: 120,
        height: 22,
        text: 'Planner',
        fontSize: 14,
        align: 'center',
        parentShapeId: 'b',
        offsetX: 30,
        offsetY: 28,
      },
      tc: {
        id: 'tc',
        x: 930,
        y: 68,
        width: 120,
        height: 22,
        text: 'Tool',
        fontSize: 14,
        align: 'center',
        parentShapeId: 'c',
        offsetX: 30,
        offsetY: 28,
      },
    },
    edges: {
      e1: {
        id: 'e1',
        sourceShapeId: 'a',
        sourcePort: 'e',
        targetShapeId: 'b',
        targetPort: 'w',
        routing: 'bezier',
        label: 'Next',
      },
      e2: {
        id: 'e2',
        sourceShapeId: 'b',
        sourcePort: 'e',
        targetShapeId: 'c',
        targetPort: 'w',
        routing: 'bezier',
        label: 'Call',
      },
    },
  };
}

describe('autoLayoutBoard', () => {
  it('places nodes in top-down topological layers and shifts bound texts cleanly', () => {
    const out = autoLayoutBoard(sampleGraph(), 'TD');

    expect(out.shapes.a.y).toBeLessThan(out.shapes.b.y);
    expect(out.shapes.b.y).toBeLessThan(out.shapes.c.y);

    // Bound text preserves exact relative offset
    expect(out.textNodes.ta.x).toBe(out.shapes.a.x + 20);
    expect(out.textNodes.ta.y).toBe(out.shapes.a.y + 18);
    expect(out.textNodes.tb.x).toBe(out.shapes.b.x + 30);
    expect(out.textNodes.tb.y).toBe(out.shapes.b.y + 28);

    // Ports aligned to TD flow
    expect(out.edges.e1.sourcePort).toBe('s');
    expect(out.edges.e1.targetPort).toBe('n');
  });

  it('places nodes in left-right layers and aligns ports horizontally', () => {
    const out = autoLayoutBoard(sampleGraph(), 'LR');

    expect(out.shapes.a.x).toBeLessThan(out.shapes.b.x);
    expect(out.shapes.b.x).toBeLessThan(out.shapes.c.x);
    expect(out.edges.e1.sourcePort).toBe('e');
    expect(out.edges.e1.targetPort).toBe('w');
  });
});
