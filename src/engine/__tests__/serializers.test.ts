import { describe, expect, it } from 'vitest';
import type { BoardData, Viewport } from '../../types/board';
import {
  exportBoardToJson,
  exportBoardToMermaid,
  exportBoardToSvg,
  parseBoardFromJson,
} from '../serializers';

function sampleBoard(): BoardData & { viewport: Viewport } {
  return {
    viewport: { x: 0, y: 0, zoom: 1 },
    shapes: {
      s1: {
        id: 's1',
        kind: 'pill',
        x: 100,
        y: 40,
        width: 140,
        height: 56,
        preset: 'terminal',
        strokeWidth: 2,
        childTextIds: ['t1'],
        zIndex: 1,
      },
      s2: {
        id: 's2',
        kind: 'diamond',
        x: 90,
        y: 160,
        width: 160,
        height: 100,
        preset: 'router',
        strokeWidth: 2,
        childTextIds: ['t2'],
        zIndex: 2,
      },
      s3: {
        id: 's3',
        kind: 'rect',
        x: 320,
        y: 170,
        width: 180,
        height: 80,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: ['t3'],
        zIndex: 3,
        metadata: { model: 'gemini-2.5-pro' },
      },
    },
    textNodes: {
      t1: {
        id: 't1',
        x: 130,
        y: 58,
        width: 80,
        height: 22,
        text: 'User Query',
        fontSize: 14,
        align: 'center',
        parentShapeId: 's1',
        offsetX: 30,
        offsetY: 18,
      },
      t2: {
        id: 't2',
        x: 130,
        y: 200,
        width: 80,
        height: 22,
        text: 'Needs "Tools"?',
        fontSize: 14,
        align: 'center',
        parentShapeId: 's2',
        offsetX: 40,
        offsetY: 40,
      },
      t3: {
        id: 't3',
        x: 350,
        y: 198,
        width: 120,
        height: 24,
        text: 'Planner\nAgent',
        fontSize: 15,
        align: 'center',
        parentShapeId: 's3',
        offsetX: 30,
        offsetY: 28,
      },
    },
    edges: {
      e1: {
        id: 'e1',
        sourceShapeId: 's1',
        sourcePort: 's',
        targetShapeId: 's2',
        targetPort: 'n',
        routing: 'bezier',
        label: '',
      },
      e2: {
        id: 'e2',
        sourceShapeId: 's2',
        sourcePort: 'e',
        targetShapeId: 's3',
        targetPort: 'w',
        routing: 'orthogonal',
        label: 'Confidence > 0.8',
        dashed: true,
      },
    },
  };
}

describe('serializers (JSON, Mermaid, SVG)', () => {
  it('exports structured agentGraph JSON and round-trips board state', () => {
    const state = sampleBoard();
    const json = exportBoardToJson(state);
    const parsed = JSON.parse(json);

    expect(parsed.version).toBe(1);
    expect(parsed.agentGraph.nodes).toHaveLength(3);
    expect(parsed.agentGraph.nodes[2].metadata.model).toBe('gemini-2.5-pro');
    expect(parsed.agentGraph.edges[1].condition).toBe('Confidence > 0.8');

    const restored = parseBoardFromJson(json);
    expect(Object.keys(restored.shapes)).toEqual(['s1', 's2', 's3']);
    expect(restored.edges.e2.label).toBe('Confidence > 0.8');
  });

  it('exports valid Mermaid.js flowchart syntax with shape brackets, escaped quotes, and edge labels', () => {
    const state = sampleBoard();
    const mermaid = exportBoardToMermaid(state, 'TD');

    expect(mermaid).toContain('flowchart TD');
    expect(mermaid).toContain('n1(["User Query"]):::terminal');
    expect(mermaid).toContain('n2{"Needs &quot;Tools&quot;?"}:::router');
    expect(mermaid).toContain('n3["Planner<br/>Agent"]:::agent');
    expect(mermaid).toContain('n1 --> n2');
    expect(mermaid).toContain('n2 -.->|"Confidence > 0.8"| n3');
    expect(mermaid).toContain('classDef agent');
  });

  it('exports self-contained dark-mode SVG without foreignObject', () => {
    const state = sampleBoard();
    const svg = exportBoardToSvg(state);
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).not.toContain('<foreignObject');
    expect(svg).toContain('Confidence &gt; 0.8');
    expect(svg).toContain('Planner');
  });
});
