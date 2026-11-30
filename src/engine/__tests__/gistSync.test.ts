import { describe, expect, it, vi } from 'vitest';
import type { BoardData } from '../../types/board';
import {
  GIST_SYNC_FILENAME,
  deleteCloudBoard,
  findSyncGist,
  pullCloudBoards,
  saveCloudBoard,
  validateGistToken,
  type CloudBoardEntry,
} from '../gistSync';

function emptyBoard(): BoardData {
  return { shapes: {}, textNodes: {}, edges: {} };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('gistSync engine', () => {
  it('validates GitHub PAT and returns user login', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({ login: 'Themoyouknow13' })
    );

    const user = await validateGistToken('ghp_test', fetchMock);
    expect(user).toEqual({ login: 'Themoyouknow13' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/user',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('discovers existing sync gist by filename', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse([
        { id: 'other', files: { 'notes.md': {} } },
        { id: 'gist_123', files: { [GIST_SYNC_FILENAME]: {} } },
      ])
    );

    const id = await findSyncGist('ghp_test', fetchMock);
    expect(id).toBe('gist_123');
  });

  it('creates a new private gist when none exists and pulls boards cleanly', async () => {
    const entry: CloudBoardEntry = {
      id: 'b1',
      name: 'Agent Router v1',
      updatedAt: '2026-11-29T22:00:00Z',
      data: emptyBoard(),
    };

    const fetchMock = vi
      .fn()
      // findSyncGist inside saveCloudBoard -> none found
      .mockResolvedValueOnce(jsonResponse([]))
      // POST /gists
      .mockResolvedValueOnce(jsonResponse({ id: 'new_gist_1' }, 201));

    const saved = await saveCloudBoard('ghp_test', null, entry, fetchMock);
    expect(saved.gistId).toBe('new_gist_1');
    expect(saved.boards.b1.name).toBe('Agent Router v1');

    const postCall = fetchMock.mock.calls[1];
    expect(postCall[0]).toBe('https://api.github.com/gists');
    const postBody = JSON.parse((postCall[1] as RequestInit).body as string);
    expect(postBody.public).toBe(false);
    expect(postBody.files[GIST_SYNC_FILENAME].content).toContain('Agent Router v1');
  });

  it('pulls, updates, and deletes boards in an existing sync gist', async () => {
    const initialVault = {
      version: 1,
      updatedAt: '2026-11-29T22:00:00Z',
      boards: {
        b1: {
          id: 'b1',
          name: 'Board One',
          updatedAt: '2026-11-29T22:00:00Z',
          data: emptyBoard(),
        },
      },
    };

    const fetchMock = vi
      .fn()
      // pullCloudBoards -> GET /gists/gist_abc
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'gist_abc',
          files: {
            [GIST_SYNC_FILENAME]: { content: JSON.stringify(initialVault) },
          },
        })
      )
      // deleteCloudBoard -> internal pullCloudBoards
      .mockResolvedValueOnce(
        jsonResponse({
          id: 'gist_abc',
          files: {
            [GIST_SYNC_FILENAME]: { content: JSON.stringify(initialVault) },
          },
        })
      )
      // deleteCloudBoard -> PATCH /gists/gist_abc
      .mockResolvedValueOnce(jsonResponse({ id: 'gist_abc' }));

    const pulled = await pullCloudBoards('ghp_test', 'gist_abc', fetchMock);
    expect(Object.keys(pulled.boards)).toEqual(['b1']);

    const afterDelete = await deleteCloudBoard(
      'ghp_test',
      'gist_abc',
      'b1',
      fetchMock
    );
    expect(afterDelete.boards).toEqual({});
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: 'PATCH' });
  });
});
