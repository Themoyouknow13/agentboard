import type { BoardData } from '../types/board';
import { normalizeBoard } from './migrate';

export const GIST_SYNC_FILENAME = 'agentboard-boards.json';
const GIST_CONFIG_STORAGE_KEY = 'agentboard:v1:gist-config';

export interface CloudBoardEntry {
  id: string;
  name: string;
  updatedAt: string;
  data: BoardData;
}

export interface CloudVaultPayload {
  version: 1;
  updatedAt: string;
  boards: Record<string, CloudBoardEntry>;
}

export interface GistConfig {
  token: string;
  gistId: string | null;
  login?: string;
}

export type FetchLike = typeof fetch;

export function loadGistConfig(): GistConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GIST_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GistConfig>;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token.trim()) {
      return null;
    }
    return {
      token: parsed.token,
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId : null,
      login: typeof parsed.login === 'string' ? parsed.login : undefined,
    };
  } catch {
    return null;
  }
}

export function saveGistConfig(config: GistConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GIST_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGistConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GIST_CONFIG_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function parseJsonOrThrow(res: Response, context: string): Promise<unknown> {
  if (!res.ok) {
    let msg = `${context} (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) {
        msg = `${context}: ${errBody.message}`;
      }
    } catch {
      // Ignore body parse error
    }
    throw new Error(msg);
  }
  return res.json();
}

export async function validateGistToken(
  token: string,
  fetchImpl: FetchLike = fetch
): Promise<{ login: string }> {
  const res = await fetchImpl('https://api.github.com/user', {
    method: 'GET',
    headers: githubHeaders(token),
  });
  const data = (await parseJsonOrThrow(res, 'GitHub authentication failed')) as {
    login?: string;
  };
  if (!data.login) {
    throw new Error('GitHub response did not include user login.');
  }
  return { login: data.login };
}

interface GitHubGistFile {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GitHubGistResponse {
  id: string;
  files?: Record<string, GitHubGistFile>;
}

export async function findSyncGist(
  token: string,
  fetchImpl: FetchLike = fetch
): Promise<string | null> {
  const res = await fetchImpl('https://api.github.com/gists?per_page=50', {
    method: 'GET',
    headers: githubHeaders(token),
  });
  const gists = (await parseJsonOrThrow(res, 'Failed to list GitHub Gists')) as GitHubGistResponse[];
  for (const gist of gists) {
    if (gist.files && Object.prototype.hasOwnProperty.call(gist.files, GIST_SYNC_FILENAME)) {
      return gist.id;
    }
  }
  return null;
}

function parseVaultContent(raw: string | undefined): Record<string, CloudBoardEntry> {
  if (!raw || !raw.trim()) return {};
  const parsed = JSON.parse(raw) as Partial<CloudVaultPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.boards || typeof parsed.boards !== 'object') {
    return {};
  }
  const out: Record<string, CloudBoardEntry> = {};
  for (const [id, entry] of Object.entries(parsed.boards)) {
    if (!entry || typeof entry !== 'object' || !entry.data) continue;
    out[id] = {
      ...entry,
      data: normalizeBoard(entry.data),
    };
  }
  return out;
}

export async function pullCloudBoards(
  token: string,
  gistId?: string | null,
  fetchImpl: FetchLike = fetch
): Promise<{ gistId: string | null; boards: Record<string, CloudBoardEntry> }> {
  const resolvedId = gistId || (await findSyncGist(token, fetchImpl));
  if (!resolvedId) {
    return { gistId: null, boards: {} };
  }

  const res = await fetchImpl(`https://api.github.com/gists/${resolvedId}`, {
    method: 'GET',
    headers: githubHeaders(token),
  });
  const gist = (await parseJsonOrThrow(res, 'Failed to fetch sync Gist')) as GitHubGistResponse;
  const file = gist.files?.[GIST_SYNC_FILENAME];
  if (!file) {
    return { gistId: gist.id, boards: {} };
  }

  let content = file.content;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetchImpl(file.raw_url);
    if (!rawRes.ok) {
      throw new Error(`Failed to fetch truncated Gist content (${rawRes.status})`);
    }
    content = await rawRes.text();
  }

  return {
    gistId: gist.id,
    boards: parseVaultContent(content),
  };
}

export async function saveCloudBoard(
  token: string,
  gistId: string | null,
  entry: CloudBoardEntry,
  fetchImpl: FetchLike = fetch
): Promise<{ gistId: string; boards: Record<string, CloudBoardEntry> }> {
  const existing = await pullCloudBoards(token, gistId, fetchImpl);
  const nextBoards: Record<string, CloudBoardEntry> = {
    ...existing.boards,
    [entry.id]: entry,
  };

  const vault: CloudVaultPayload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    boards: nextBoards,
  };

  const payloadBody = JSON.stringify({
    description: 'AgentBoard Cloud Sync',
    ...(existing.gistId ? {} : { public: false }),
    files: {
      [GIST_SYNC_FILENAME]: {
        content: JSON.stringify(vault, null, 2),
      },
    },
  });

  if (existing.gistId) {
    const res = await fetchImpl(`https://api.github.com/gists/${existing.gistId}`, {
      method: 'PATCH',
      headers: githubHeaders(token),
      body: payloadBody,
    });
    const updated = (await parseJsonOrThrow(res, 'Failed to update sync Gist')) as GitHubGistResponse;
    return { gistId: updated.id, boards: nextBoards };
  }

  const res = await fetchImpl('https://api.github.com/gists', {
    method: 'POST',
    headers: githubHeaders(token),
    body: payloadBody,
  });
  const created = (await parseJsonOrThrow(res, 'Failed to create sync Gist')) as GitHubGistResponse;
  return { gistId: created.id, boards: nextBoards };
}

export async function deleteCloudBoard(
  token: string,
  gistId: string,
  boardId: string,
  fetchImpl: FetchLike = fetch
): Promise<{ gistId: string; boards: Record<string, CloudBoardEntry> }> {
  const existing = await pullCloudBoards(token, gistId, fetchImpl);
  const nextBoards = { ...existing.boards };
  delete nextBoards[boardId];

  const vault: CloudVaultPayload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    boards: nextBoards,
  };

  const res = await fetchImpl(`https://api.github.com/gists/${gistId}`, {
    method: 'PATCH',
    headers: githubHeaders(token),
    body: JSON.stringify({
      files: {
        [GIST_SYNC_FILENAME]: {
          content: JSON.stringify(vault, null, 2),
        },
      },
    }),
  });
  const updated = (await parseJsonOrThrow(res, 'Failed to update sync Gist')) as GitHubGistResponse;
  return { gistId: updated.id, boards: nextBoards };
}
