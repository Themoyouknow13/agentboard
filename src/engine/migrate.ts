import type {
  BoardData,
  Edge,
  SemanticPresetId,
  ShapeKind,
  ShapeMetadata,
  ShapeNode,
  TextNode,
} from '../types/board';

export const VALID_SHAPE_KINDS: ReadonlySet<ShapeKind> = new Set<ShapeKind>([
  'rect',
  'pill',
  'diamond',
  'hexagon',
  'sticky',
  'group',
  'gate',
  'artifact',
]);

export const VALID_PRESET_IDS: ReadonlySet<SemanticPresetId> =
  new Set<SemanticPresetId>([
    'default',
    'trigger',
    'agent',
    'tool',
    'router',
    'gate',
    'artifact',
    'memory',
    'hitl',
    'terminal',
  ]);

const LEGACY_MODEL_TO_TIER: Record<string, 'cheap' | 'strong'> = {
  'gemini-2.5-pro': 'strong',
  'gemini-2.5-flash': 'cheap',
};

function normalizeMetadata(
  meta: ShapeMetadata | undefined
): ShapeMetadata | undefined {
  if (!meta || typeof meta !== 'object') return undefined;

  // Idempotent: if tier or modelLegacy already exists, leave untouched
  if (meta.tier !== undefined || meta.modelLegacy !== undefined) {
    return { ...meta };
  }

  const rawModel = typeof meta.model === 'string' ? meta.model.trim() : undefined;
  const mappedTier = rawModel ? LEGACY_MODEL_TO_TIER[rawModel] : undefined;

  if (mappedTier && rawModel) {
    const next: ShapeMetadata = {
      ...meta,
      tier: mappedTier,
      modelLegacy: rawModel,
    };
    delete next.model;
    return next;
  }

  return { ...meta };
}

function normalizeShape(shape: ShapeNode): ShapeNode {
  const kind: ShapeKind = VALID_SHAPE_KINDS.has(shape.kind) ? shape.kind : 'rect';
  const preset: SemanticPresetId = VALID_PRESET_IDS.has(shape.preset)
    ? shape.preset
    : 'default';
  const metadata = normalizeMetadata(shape.metadata);

  const next: ShapeNode = {
    ...shape,
    kind,
    preset,
    childTextIds: Array.isArray(shape.childTextIds) ? [...shape.childTextIds] : [],
  };

  if (metadata !== undefined) {
    next.metadata = metadata;
  } else {
    delete next.metadata;
  }

  return next;
}

function normalizeEdge(edge: Edge): Edge {
  const next: Edge = { ...edge };
  if (next.style !== 'default' && next.style !== 'fallback') {
    delete next.style;
  }
  if (
    typeof next.maxRetries !== 'number' ||
    !Number.isFinite(next.maxRetries) ||
    next.maxRetries < 1
  ) {
    delete next.maxRetries;
  } else {
    next.maxRetries = Math.floor(next.maxRetries);
  }
  return next;
}

/**
 * Normalizes a loaded BoardData structure across all load paths:
 * - Maps legacy gemini-2.5-pro / gemini-2.5-flash model tags to tier + modelLegacy (idempotent).
 * - Leaves any other model string as custom text.
 * - Falls back unknown ShapeKind -> 'rect' and unknown SemanticPresetId -> 'default'.
 * - Sanitizes edge style & maxRetries.
 */
export function normalizeBoard(data: BoardData): BoardData {
  const shapes: Record<string, ShapeNode> = {};
  for (const [id, shape] of Object.entries(data.shapes ?? {})) {
    if (!shape || typeof shape !== 'object') continue;
    shapes[id] = normalizeShape(shape);
  }

  const textNodes: Record<string, TextNode> = {};
  for (const [id, textNode] of Object.entries(data.textNodes ?? {})) {
    if (!textNode || typeof textNode !== 'object') continue;
    textNodes[id] = { ...textNode };
  }

  const edges: Record<string, Edge> = {};
  for (const [id, edge] of Object.entries(data.edges ?? {})) {
    if (!edge || typeof edge !== 'object') continue;
    edges[id] = normalizeEdge(edge);
  }

  return { shapes, textNodes, edges };
}
