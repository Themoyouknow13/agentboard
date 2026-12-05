import {
  FALLBACK_EDGE_DASH,
  FALLBACK_EDGE_STROKE,
  SEMANTIC_PRESETS,
} from '../constants/presets';
import type {
  AgentGraphEdge,
  AgentGraphNode,
  BoardData,
  BoardDocument,
  Edge,
  ShapeKind,
  ShapeNode,
  TextNode,
  Viewport,
} from '../types/board';
import { getCombinedBounds, getShapeSvgPath } from './geometry';
import { normalizeBoard } from './migrate';
import { computeEdgeGeometry } from './routing';

function getShapeJoinedLabel(
  shape: ShapeNode,
  textNodes: Record<string, TextNode>
): string {
  const parts = shape.childTextIds
    .map((id) => textNodes[id]?.text?.trim())
    .filter((t): t is string => Boolean(t));
  return parts.join('\n') || SEMANTIC_PRESETS[shape.preset].label;
}

export function exportBoardToJson(
  state: BoardData & { viewport: Viewport }
): string {
  const sortedShapes = Object.values(state.shapes).sort(
    (a, b) => a.zIndex - b.zIndex
  );

  const nodes: AgentGraphNode[] = sortedShapes.map((shape) => ({
    id: shape.id,
    label: getShapeJoinedLabel(shape, state.textNodes),
    role: shape.preset,
    kind: shape.kind,
    ...(shape.metadata &&
    (shape.metadata.tier ||
      shape.metadata.model ||
      shape.metadata.modelLegacy ||
      shape.metadata.description)
      ? { metadata: shape.metadata }
      : {}),
  }));

  const edges: AgentGraphEdge[] = Object.values(state.edges).map((edge) => ({
    id: edge.id,
    from: edge.sourceShapeId,
    to: edge.targetShapeId,
    condition: edge.label || '',
    routing: edge.routing,
    ...(edge.style ? { style: edge.style } : {}),
    ...(edge.maxRetries ? { maxRetries: edge.maxRetries } : {}),
    ...(edge.dashed ? { dashed: true } : {}),
  }));

  const doc: BoardDocument = {
    version: 1,
    exportedAt: new Date().toISOString(),
    agentGraph: {
      nodes,
      edges,
    },
    board: {
      shapes: state.shapes,
      textNodes: state.textNodes,
      edges: state.edges,
      viewport: state.viewport,
    },
  };

  return JSON.stringify(doc, null, 2);
}

export function parseBoardFromJson(raw: string): {
  shapes: Record<string, ShapeNode>;
  textNodes: Record<string, TextNode>;
  edges: Record<string, Edge>;
  viewport?: Viewport;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON syntax.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON root must be an object.');
  }

  const candidate = parsed as Record<string, unknown>;
  const board =
    candidate.board && typeof candidate.board === 'object'
      ? (candidate.board as Record<string, unknown>)
      : candidate;

  if (
    !board.shapes ||
    typeof board.shapes !== 'object' ||
    !board.textNodes ||
    typeof board.textNodes !== 'object' ||
    !board.edges ||
    typeof board.edges !== 'object'
  ) {
    throw new Error(
      'Missing required board fields: shapes, textNodes, and edges.'
    );
  }

  const viewport =
    board.viewport && typeof board.viewport === 'object'
      ? (board.viewport as Viewport)
      : undefined;

  const normalized = normalizeBoard({
    shapes: board.shapes as Record<string, ShapeNode>,
    textNodes: board.textNodes as Record<string, TextNode>,
    edges: board.edges as Record<string, Edge>,
  });

  return {
    ...normalized,
    viewport,
  };
}

function escapeMermaidText(text: string): string {
  return text
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, '<br/>')
    .trim();
}

function wrapMermaidShape(
  nodeId: string,
  label: string,
  kind: ShapeKind
): string {
  const safe = escapeMermaidText(label) || nodeId;
  switch (kind) {
    case 'pill':
      return `${nodeId}(["${safe}"])`;
    case 'diamond':
      return `${nodeId}{"${safe}"}`;
    case 'hexagon':
    case 'gate':
      return `${nodeId}{{"${safe}"}}`;
    case 'sticky':
    case 'artifact':
      return `${nodeId}[/"${safe}"/]`;
    case 'group':
      return `${nodeId}["${safe}"]`;
    case 'rect':
    default:
      return `${nodeId}["${safe}"]`;
  }
}

export function exportBoardToMermaid(
  state: BoardData,
  direction: 'TD' | 'LR' = 'TD'
): string {
  const sortedShapes = Object.values(state.shapes).sort(
    (a, b) => a.y - b.y || a.x - b.x
  );
  const lines: string[] = [`flowchart ${direction}`];

  if (sortedShapes.length === 0) {
    lines.push('  %% Add shapes to generate Mermaid flowchart');
    return lines.join('\n');
  }

  const idMap = new Map<string, string>();
  sortedShapes.forEach((shape, idx) => {
    idMap.set(shape.id, `n${idx + 1}`);
  });

  // Node declarations
  for (const shape of sortedShapes) {
    const mId = idMap.get(shape.id)!;
    const label = getShapeJoinedLabel(shape, state.textNodes);
    const presetClass = shape.preset !== 'default' ? `:::${shape.preset}` : '';
    lines.push(`  ${wrapMermaidShape(mId, label, shape.kind)}${presetClass}`);
  }

  // Edges
  const edges = Object.values(state.edges);
  const fallbackEdgeIndices: number[] = [];
  if (edges.length > 0) {
    lines.push('');
    let emittedIdx = 0;
    for (const edge of edges) {
      const from = idMap.get(edge.sourceShapeId);
      const to = idMap.get(edge.targetShapeId);
      if (!from || !to) continue;
      const isFallback = edge.style === 'fallback';
      const arrow = edge.dashed || isFallback ? '-.->' : '-->';
      const retrySuffix = edge.maxRetries ? `max ${edge.maxRetries}` : '';
      const rawLabel = edge.label.trim();
      const combinedLabel = rawLabel && retrySuffix
        ? `${rawLabel} (${retrySuffix})`
        : rawLabel || retrySuffix;
      if (combinedLabel) {
        lines.push(`  ${from} ${arrow}|"${escapeMermaidText(combinedLabel)}"| ${to}`);
      } else {
        lines.push(`  ${from} ${arrow} ${to}`);
      }
      if (isFallback) {
        fallbackEdgeIndices.push(emittedIdx);
      }
      emittedIdx += 1;
    }
  }

  if (fallbackEdgeIndices.length > 0) {
    lines.push('');
    for (const idx of fallbackEdgeIndices) {
      lines.push(
        `  linkStyle ${idx} stroke:${FALLBACK_EDGE_STROKE},stroke-width:2px,stroke-dasharray:${FALLBACK_EDGE_DASH}`
      );
    }
  }

  // Semantic classDefs
  const usedPresets = new Set(
    sortedShapes.map((s) => s.preset).filter((p) => p !== 'default')
  );
  if (usedPresets.size > 0) {
    lines.push('');
    for (const presetId of usedPresets) {
      const p = SEMANTIC_PRESETS[presetId];
      lines.push(
        `  classDef ${presetId} fill:#181c28,stroke:${p.stroke},color:#f4f4f5,stroke-width:2px`
      );
    }
  }

  return lines.join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapTextLines(text: string, maxWidth: number, fontSize: number): string[] {
  const approxCharWidth = fontSize * 0.56;
  const maxChars = Math.max(8, Math.floor(maxWidth / approxCharWidth));
  const rawLines = text.split(/\r?\n/);
  const out: string[] = [];
  for (const rawLine of rawLines) {
    if (!rawLine) {
      out.push('');
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if ((current + ' ' + word).length <= maxChars) {
        current += ' ' + word;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

export function exportBoardToSvg(
  state: BoardData,
  options: { includeGrid?: boolean } = {}
): string {
  const shapesList = Object.values(state.shapes).sort(
    (a, b) => a.zIndex - b.zIndex
  );
  const textList = Object.values(state.textNodes);

  const bounds = getCombinedBounds([
    ...shapesList,
    ...textList,
  ]) ?? { x: 0, y: 0, width: 600, height: 400 };

  const pad = 48;
  const vbX = Math.floor(bounds.x - pad);
  const vbY = Math.floor(bounds.y - pad);
  const vbW = Math.max(320, Math.ceil(bounds.width + pad * 2));
  const vbH = Math.max(220, Math.ceil(bounds.height + pad * 2));

  const defsParts: string[] = [
    `<pattern id="dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">`,
    `  <circle cx="1" cy="1" r="1" fill="rgba(255,255,255,0.12)" />`,
    `</pattern>`,
  ];

  // Arrow markers per edge stroke
  const markerColors = new Set<string>([FALLBACK_EDGE_STROKE]);
  Object.values(state.edges).forEach((e) => {
    markerColors.add(
      e.style === 'fallback' ? FALLBACK_EDGE_STROKE : e.stroke || '#94a3b8'
    );
  });
  markerColors.forEach((color) => {
    const id = `arrow-${color.replace(/[^a-zA-Z0-9]/g, '')}`;
    defsParts.push(
      `<marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
      `  <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${escapeXml(color)}" />`,
      `</marker>`
    );
  });

  const shapeParts: string[] = [];
  for (const shape of shapesList) {
    const preset = SEMANTIC_PRESETS[shape.preset];
    const fill = shape.fill || preset.fill;
    const stroke = shape.stroke || preset.stroke;
    const d = getShapeSvgPath(shape);

    const dashAttr = shape.kind === 'group' ? ' stroke-dasharray="7 5"' : '';
    const fillOut =
      shape.kind === 'group' && !shape.fill ? 'rgba(99, 102, 241, 0.05)' : fill;

    shapeParts.push(
      `<path d="${d}" fill="${escapeXml(fillOut)}" stroke="${escapeXml(
        stroke
      )}" stroke-width="${shape.strokeWidth}"${dashAttr} />`
    );

    if (shape.kind === 'artifact' || shape.kind === 'sticky') {
      const fold = Math.min(18, shape.width * 0.2, shape.height * 0.25);
      shapeParts.push(
        `<path d="M ${shape.x + shape.width - fold} ${shape.y} L ${
          shape.x + shape.width - fold
        } ${shape.y + fold} L ${shape.x + shape.width} ${
          shape.y + fold
        } Z" fill="rgba(255,255,255,0.12)" stroke="${escapeXml(
          stroke
        )}" stroke-width="1" />`
      );
    }

    if (shape.preset !== 'default' && shape.kind !== 'group') {
      const badgeX =
        shape.kind === 'diamond'
          ? shape.x + shape.width / 2 - 28
          : shape.kind === 'pill'
            ? shape.x + 18
            : shape.kind === 'gate'
              ? shape.x + Math.min(shape.width * 0.2, shape.height * 0.36, 26) + 4
              : shape.x + 10;
      const badgeY = shape.kind === 'diamond' ? shape.y + 14 : shape.y + 8;
      const badgeW = Math.min(76, preset.shortLabel.length * 6.5 + 14);
      shapeParts.push(
        `<rect x="${badgeX}" y="${badgeY}" width="${badgeW}" height="16" rx="5" fill="${escapeXml(
          preset.badgeBg
        )}" stroke="${escapeXml(stroke)}" stroke-opacity="0.4" stroke-width="0.75" />`,
        `<text x="${badgeX + badgeW / 2}" y="${badgeY + 11.2}" text-anchor="middle" font-family="Inter, sans-serif" font-size="9" font-weight="600" letter-spacing="0.05em" fill="${escapeXml(
          preset.badgeText
        )}">${escapeXml(preset.shortLabel)}</text>`
      );
    }

    const tierLabel = shape.metadata?.tier ? shape.metadata.tier.toUpperCase() : '';
    const customModel = shape.metadata?.model?.trim() ?? '';
    const chipLabel =
      tierLabel && customModel
        ? `${tierLabel} · ${customModel}`
        : tierLabel || customModel;
    if (chipLabel && shape.kind !== 'group') {
      const chipW = Math.min(shape.width - 20, chipLabel.length * 6 + 14);
      const chipX = shape.x + shape.width - chipW - 10;
      const chipY = shape.y + shape.height - 20;
      shapeParts.push(
        `<rect x="${chipX}" y="${chipY}" width="${chipW}" height="15" rx="4" fill="#0b0d13" fill-opacity="0.88" stroke="rgba(255,255,255,0.14)" stroke-width="0.75" />`,
        `<text x="${chipX + chipW / 2}" y="${chipY + 10.5}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600" fill="#e4e4e7">${escapeXml(
          chipLabel
        )}</text>`
      );
    }
  }

  const edgeParts: string[] = [];
  for (const edge of Object.values(state.edges)) {
    const geom = computeEdgeGeometry(edge, state.shapes);
    if (!geom) continue;
    const isFallback = edge.style === 'fallback';
    const stroke = isFallback ? FALLBACK_EDGE_STROKE : edge.stroke || '#94a3b8';
    const markerId = `arrow-${stroke.replace(/[^a-zA-Z0-9]/g, '')}`;
    const dashAttr = isFallback
      ? ` stroke-dasharray="${FALLBACK_EDGE_DASH}"`
      : edge.dashed
        ? ` stroke-dasharray="6 5"`
        : '';
    edgeParts.push(
      `<path d="${geom.d}" fill="none" stroke="${escapeXml(
        stroke
      )}" stroke-width="2"${dashAttr} marker-end="url(#${markerId})" />`
    );
    const hasLabel = Boolean(edge.label.trim());
    if (hasLabel) {
      const label = isFallback
        ? `! ${edge.label.trim()}`
        : edge.label.trim();
      const w = Math.max(44, label.length * 7.2 + 16);
      const h = 22;
      edgeParts.push(
        `<rect x="${geom.labelPoint.x - w / 2}" y="${
          geom.labelPoint.y - h / 2
        }" width="${w}" height="${h}" rx="6" fill="#151823" stroke="${escapeXml(
          stroke
        )}" stroke-opacity="0.65" stroke-width="1" />`,
        `<text x="${geom.labelPoint.x}" y="${
          geom.labelPoint.y + 4
        }" text-anchor="middle" font-family="Inter, sans-serif" font-size="11.5" font-weight="500" fill="${
          isFallback ? '#fecaca' : '#e4e4e7'
        }">${escapeXml(label)}</text>`
      );
    }
    if (edge.maxRetries && edge.maxRetries > 0) {
      const retryText = `max ${edge.maxRetries}`;
      const rw = Math.max(44, retryText.length * 6.5 + 14);
      const ry = hasLabel ? geom.labelPoint.y + 20 : geom.labelPoint.y;
      edgeParts.push(
        `<rect x="${geom.labelPoint.x - rw / 2}" y="${ry - 9}" width="${rw}" height="18" rx="5" fill="#1c1610" stroke="#f59e0b" stroke-opacity="0.7" stroke-width="1" />`,
        `<text x="${geom.labelPoint.x}" y="${ry + 3.5}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="600" fill="#fef3c7">${escapeXml(
          retryText
        )}</text>`
      );
    }
  }

  const textParts: string[] = [];
  for (const t of textList) {
    if (!t.text.trim()) continue;
    const lines = wrapTextLines(t.text, Math.max(80, t.width), t.fontSize);
    const lineHeight = t.fontSize * 1.4;
    const anchor =
      t.align === 'center' ? 'middle' : t.align === 'right' ? 'end' : 'start';
    const anchorX =
      t.align === 'center'
        ? t.x + t.width / 2
        : t.align === 'right'
          ? t.x + t.width
          : t.x;
    const startY = t.y + t.fontSize;
    const color = t.color || '#f4f4f5';

    const tspans = lines
      .map(
        (line, idx) =>
          `<tspan x="${anchorX}" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(
            line || ' '
          )}</tspan>`
      )
      .join('');

    textParts.push(
      `<text x="${anchorX}" y="${startY}" text-anchor="${anchor}" font-family="Inter, sans-serif" font-size="${t.fontSize}" font-weight="500" fill="${escapeXml(
        color
      )}">${tspans}</text>`
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}">`,
    `  <defs>${defsParts.join('')}</defs>`,
    `  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#0d0f14" />`,
    options.includeGrid !== false
      ? `  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="url(#dot-grid)" />`
      : '',
    `  <g id="edges">${edgeParts.join('\n')}</g>`,
    `  <g id="shapes">${shapeParts.join('\n')}</g>`,
    `  <g id="texts">${textParts.join('\n')}</g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}
