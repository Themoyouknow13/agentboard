import type { BoardData, Edge, ShapeNode, TextNode } from '../types/board';
import { normalizeBoard } from './migrate';

const HASH_PREFIX = '#board=';

interface SharePayload {
  v: 1;
  shapes: Record<string, ShapeNode>;
  textNodes: Record<string, TextNode>;
  edges: Record<string, Edge>;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function gzipCompress(input: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function gzipDecompress(input: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  try {
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  } catch (err) {
    throw new Error(
      `Failed to decompress shared board data: ${err instanceof Error ? err.message : 'invalid stream'}`
    );
  }
}

export async function encodeBoardToHash(data: BoardData): Promise<string> {
  const payload: SharePayload = {
    v: 1,
    shapes: data.shapes,
    textNodes: data.textNodes,
    edges: data.edges,
  };
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== 'undefined') {
    const compressed = await gzipCompress(rawBytes);
    return `${HASH_PREFIX}gz.${bytesToBase64Url(compressed)}`;
  }

  return `${HASH_PREFIX}raw.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeBoardFromHash(hash: string): Promise<BoardData | null> {
  if (!hash || !hash.startsWith(HASH_PREFIX)) {
    return null;
  }

  const body = hash.slice(HASH_PREFIX.length);
  let jsonStr: string;

  if (body.startsWith('gz.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser does not support gzip decompression.');
    }
    const bytes = base64UrlToBytes(body.slice(3));
    const decompressed = await gzipDecompress(bytes);
    jsonStr = new TextDecoder().decode(decompressed);
  } else if (body.startsWith('raw.')) {
    const bytes = base64UrlToBytes(body.slice(4));
    jsonStr = new TextDecoder().decode(bytes);
  } else {
    throw new Error('Unsupported share link format.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('Shared board payload is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Shared board payload must be an object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (
    !obj.shapes ||
    typeof obj.shapes !== 'object' ||
    Array.isArray(obj.shapes) ||
    !obj.textNodes ||
    typeof obj.textNodes !== 'object' ||
    Array.isArray(obj.textNodes) ||
    !obj.edges ||
    typeof obj.edges !== 'object' ||
    Array.isArray(obj.edges)
  ) {
    throw new Error('Shared board payload is missing shapes, textNodes, or edges.');
  }

  return normalizeBoard({
    shapes: obj.shapes as Record<string, ShapeNode>,
    textNodes: obj.textNodes as Record<string, TextNode>,
    edges: obj.edges as Record<string, Edge>,
  });
}

export const PUBLIC_APP_URL = 'https://themoyouknow13.github.io/agentboard/';

export async function buildShareUrl(
  data: BoardData,
  currentHref: string
): Promise<{ url: string; length: number }> {
  const hash = await encodeBoardToHash(data);
  const rawBase = currentHref.split('#')[0];
  const baseHref =
    rawBase.startsWith('https://agentboard.app') || rawBase.startsWith('file://')
      ? PUBLIC_APP_URL
      : rawBase;
  const url = `${baseHref}${hash}`;
  return { url, length: url.length };
}
