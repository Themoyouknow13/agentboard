import { describe, expect, it, vi } from 'vitest';
import type { BoardData } from '../../types/board';
import { GIST_SYNC_FILENAME, pullCloudBoards } from '../gistSync';
import { normalizeBoard } from '../migrate';
import { parseBoardFromJson } from '../serializers';
import { decodeBoardFromHash, encodeBoardToHash } from '../shareUrl';

function legacyBoardFixture(): BoardData {
  return {
    shapes: {
      s_pro: {
        id: 's_pro',
        kind: 'rect',
        x: 0,
        y: 0,
        width: 180,
        height: 80,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: [],
        zIndex: 1,
        metadata: { model: 'gemini-2.5-pro', description: 'Planner' },
      },
      s_flash: {
        id: 's_flash',
        kind: 'rect',
        x: 240,
        y: 0,
        width: 180,
        height: 80,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: [],
        zIndex: 2,
        metadata: { model: 'gemini-2.5-flash' },
      },
      s_custom: {
        id: 's_custom',
        kind: 'rect',
        x: 480,
        y: 0,
        width: 180,
        height: 80,
        preset: 'agent',
        strokeWidth: 2,
        childTextIds: [],
        zIndex: 3,
        metadata: { model: 'my-local-vllm' },
      },
      s_unknown: {
        id: 's_unknown',
        kind: 'future-shape' as unknown as BoardData['shapes'][string]['kind'],
        x: 0,
        y: 160,
        width: 160,
        height: 70,
        preset: 'future-role' as unknown as BoardData['shapes'][string]['preset'],
        strokeWidth: 2,
        childTextIds: [],
        zIndex: 4,
      },
    },
    textNodes: {},
    edges: {
      e1: {
        id: 'e1',
        sourceShapeId: 's_pro',
        sourcePort: 'e',
        targetShapeId: 's_flash',
        targetPort: 'w',
        routing: 'bezier',
        label: 'step',
      },
    },
  };
}

describe('normalizeBoard & load-path migrations', () => {
  it('maps gemini-2.5-pro -> strong and gemini-2.5-flash -> cheap while preserving modelLegacy', () => {
    const out = normalizeBoard(legacyBoardFixture());

    expect(out.shapes.s_pro.metadata).toEqual({
      tier: 'strong',
      modelLegacy: 'gemini-2.5-pro',
      description: 'Planner',
    });
    expect(out.shapes.s_flash.metadata).toEqual({
      tier: 'cheap',
      modelLegacy: 'gemini-2.5-flash',
    });
    expect(out.shapes.s_custom.metadata).toEqual({
      model: 'my-local-vllm',
    });
  });

  it('is idempotent when run twice and preserves already-tagged shapes', () => {
    const once = normalizeBoard(legacyBoardFixture());
    const twice = normalizeBoard(once);
    expect(twice).toEqual(once);

    const preTagged: BoardData = {
      shapes: {
        a: {
          id: 'a',
          kind: 'rect',
          x: 0,
          y: 0,
          width: 120,
          height: 60,
          preset: 'agent',
          strokeWidth: 2,
          childTextIds: [],
          zIndex: 1,
          metadata: { tier: 'cheap', model: 'gemini-2.5-pro' },
        },
      },
      textNodes: {},
      edges: {},
    };
    expect(normalizeBoard(preTagged).shapes.a.metadata).toEqual({
      tier: 'cheap',
      model: 'gemini-2.5-pro',
    });
  });

  it('falls back unknown kinds to rect and unknown presets to default', () => {
    const out = normalizeBoard(legacyBoardFixture());
    expect(out.shapes.s_unknown.kind).toBe('rect');
    expect(out.shapes.s_unknown.preset).toBe('default');
  });

  it('normalizes via JSON import, share URL decode, and gist pull', async () => {
    const legacy = legacyBoardFixture();

    // 1. JSON import without new fields
    const rawJson = JSON.stringify({
      version: 1,
      board: {
        ...legacy,
        viewport: { x: 0, y: 0, zoom: 1 },
      },
    });
    const fromJson = parseBoardFromJson(rawJson);
    expect(fromJson.shapes.s_pro.metadata?.tier).toBe('strong');
    expect(fromJson.shapes.s_flash.metadata?.modelLegacy).toBe('gemini-2.5-flash');
    expect(fromJson.shapes.s_unknown.kind).toBe('rect');

    // 2. Share URL decode
    const hash = await encodeBoardToHash(legacy);
    const fromHash = await decodeBoardFromHash(hash);
    expect(fromHash?.shapes.s_pro.metadata?.tier).toBe('strong');
    expect(fromHash?.shapes.s_custom.metadata?.model).toBe('my-local-vllm');

    // 3. Gist pull
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'gist_legacy',
          files: {
            [GIST_SYNC_FILENAME]: {
              content: JSON.stringify({
                version: 1,
                updatedAt: '2026-12-01T00:00:00Z',
                boards: {
                  b1: {
                    id: 'b1',
                    name: 'Legacy Board',
                    updatedAt: '2026-12-01T00:00:00Z',
                    data: legacy,
                  },
                },
              }),
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const pulled = await pullCloudBoards('ghp_test', 'gist_legacy', fetchMock);
    expect(pulled.boards.b1.data.shapes.s_pro.metadata?.tier).toBe('strong');
    expect(pulled.boards.b1.data.shapes.s_flash.metadata?.tier).toBe('cheap');
  });
});
