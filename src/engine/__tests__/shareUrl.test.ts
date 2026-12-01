import { describe, expect, it } from 'vitest';
import type { BoardData } from '../../types/board';
import {
  buildShareUrl,
  decodeBoardFromHash,
  encodeBoardToHash,
} from '../shareUrl';

function sampleData(): BoardData {
  return {
    shapes: {
      s1: {
        id: 's1',
        kind: 'rect',
        x: 100,
        y: 120,
        width: 180,
        height: 84,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: ['t1'],
        zIndex: 1,
        metadata: { model: 'gemini-2.5-pro' },
      },
      s2: {
        id: 's2',
        kind: 'diamond',
        x: 380,
        y: 110,
        width: 160,
        height: 104,
        preset: 'router',
        strokeWidth: 2,
        childTextIds: ['t2'],
        zIndex: 2,
      },
    },
    textNodes: {
      t1: {
        id: 't1',
        x: 130,
        y: 148,
        width: 120,
        height: 26,
        text: 'Planner Agent',
        fontSize: 15,
        align: 'center',
        parentShapeId: 's1',
        offsetX: 30,
        offsetY: 28,
      },
      t2: {
        id: 't2',
        x: 420,
        y: 148,
        width: 80,
        height: 26,
        text: 'Tool Router',
        fontSize: 14,
        align: 'center',
        parentShapeId: 's2',
        offsetX: 40,
        offsetY: 38,
      },
    },
    edges: {
      e1: {
        id: 'e1',
        sourceShapeId: 's1',
        sourcePort: 'e',
        targetShapeId: 's2',
        targetPort: 'w',
        routing: 'bezier',
        label: 'Tool Call',
      },
    },
  };
}

describe('shareUrl engine', () => {
  it('round-trips board data with shapes, bound text, and labeled edges', async () => {
    const data = sampleData();
    const hash = await encodeBoardToHash(data);

    expect(hash.startsWith('#board=')).toBe(true);
    const decoded = await decodeBoardFromHash(hash);
    expect(decoded).toEqual(data);
  });

  it('returns null for empty or unrelated hashes', async () => {
    expect(await decodeBoardFromHash('')).toBeNull();
    expect(await decodeBoardFromHash('#section=top')).toBeNull();
  });

  it('throws on malformed share payloads', async () => {
    await expect(decodeBoardFromHash('#board=gz.not-valid-gzip')).rejects.toThrow();
    await expect(decodeBoardFromHash('#board=unknown.abc')).rejects.toThrow(
      'Unsupported share link format.'
    );
  });

  it('replaces existing hash cleanly in buildShareUrl', async () => {
    const data = sampleData();
    const { url, length } = await buildShareUrl(
      data,
      'https://themoyouknow13.github.io/agentboard/#old-hash'
    );

    expect(url.startsWith('https://themoyouknow13.github.io/agentboard/#board=')).toBe(true);
    expect(url).not.toContain('#old-hash');
    expect(length).toBe(url.length);
  });

  it('uses public GitHub Pages URL when sharing from desktop app origin', async () => {
    const data = sampleData();
    const { url } = await buildShareUrl(
      data,
      'https://agentboard.app/index.html'
    );

    expect(url.startsWith('https://themoyouknow13.github.io/agentboard/#board=')).toBe(true);
  });
});
