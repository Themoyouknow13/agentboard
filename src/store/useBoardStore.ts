import { create } from 'zustand';
import { MAX_ZOOM, MIN_SHAPE_HEIGHT, MIN_SHAPE_WIDTH, SEMANTIC_PRESETS } from '../constants/presets';
import {
  clampBoundTextOffset,
  computeBoundOffset,
  computeCenteredTextOffsets,
  findContainedTextNodes,
} from '../engine/binding';
import { clampZoom, getCombinedBounds, zoomAtPoint } from '../engine/geometry';
import { autoLayoutBoard } from '../engine/layout';
import { normalizeBoard } from '../engine/migrate';
import type {
  BoardData,
  Edge,
  EdgeRouting,
  Point,
  PortSide,
  Rect,
  SelectionState,
  SemanticPresetId,
  ShapeKind,
  ShapeNode,
  TextNode,
  ToolMode,
  Viewport,
} from '../types/board';

const STORAGE_KEY = 'agentboard:v1:state';
const MAX_HISTORY = 100;

function cloneBoardData(data: BoardData): BoardData {
  return {
    shapes: structuredClone(data.shapes),
    textNodes: structuredClone(data.textNodes),
    edges: structuredClone(data.edges),
  };
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

interface PersistedPayload {
  shapes: Record<string, ShapeNode>;
  textNodes: Record<string, TextNode>;
  edges: Record<string, Edge>;
  viewport: Viewport;
  defaultRouting?: EdgeRouting;
  snapToGridEnabled?: boolean;
  boardTitle?: string;
  showMiniMap?: boolean;
}

function loadInitialPersisted(): Partial<PersistedPayload> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedPayload>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.shapes &&
      parsed.textNodes &&
      parsed.edges
    ) {
      const normalized = normalizeBoard({
        shapes: parsed.shapes,
        textNodes: parsed.textNodes,
        edges: parsed.edges,
      });
      return {
        ...parsed,
        shapes: normalized.shapes,
        textNodes: normalized.textNodes,
        edges: normalized.edges,
      };
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return {};
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(payload: PersistedPayload) {
  if (typeof window === 'undefined') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, 200);
}

export interface BoardStore extends BoardData {
  viewport: Viewport;
  selectedIds: SelectionState;
  tool: ToolMode;
  toolLock: boolean;
  defaultRouting: EdgeRouting;
  snapToGridEnabled: boolean;
  editingTextId: string | null;
  editingEdgeId: string | null;
  hoveredShapeId: string | null;
  pendingSnapshot: BoardData | null;
  history: {
    past: BoardData[];
    future: BoardData[];
  };
  clipboard: BoardData | null;
  showHint: boolean;
  boardTitle: string;
  showMiniMap: boolean;

  setTool: (tool: ToolMode) => void;
  toggleToolLock: () => void;
  setDefaultRouting: (routing: EdgeRouting) => void;
  toggleSnapToGrid: () => void;
  setHoveredShapeId: (id: string | null) => void;
  dismissHint: () => void;
  setBoardTitle: (title: string) => void;
  toggleMiniMap: () => void;

  // History
  pushHistorySnapshot: (snapshot?: BoardData) => void;
  capturePendingSnapshot: () => void;
  commitPendingSnapshot: () => void;
  discardPendingSnapshot: () => void;
  undo: () => void;
  redo: () => void;

  // Viewport
  setViewport: (viewport: Viewport) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAt: (screenPoint: Point, nextZoom: number) => void;
  zoomIn: (width: number, height: number) => void;
  zoomOut: (width: number, height: number) => void;
  zoomToFit: (width: number, height: number) => void;

  // Selection
  setSelection: (selection: Partial<SelectionState>) => void;
  clearSelection: () => void;
  selectAll: () => void;

  // Text Nodes
  createTextNode: (x: number, y: number, parentShapeId?: string | null) => string;
  startEditingText: (id: string) => void;
  updateTextNode: (id: string, patch: Partial<TextNode>) => void;
  commitTextNode: (id: string) => void;

  // Shapes
  createShapeWithAutoBind: (
    kind: ShapeKind,
    rect: Rect,
    preset?: SemanticPresetId
  ) => string;
  updateShape: (id: string, patch: Partial<ShapeNode>, recordHistory?: boolean) => void;
  moveSelection: (dx: number, dy: number) => void;
  resizeShape: (id: string, rect: Rect) => void;
  centerShapeText: (shapeId: string) => void;
  unbindShapeText: (shapeId: string, textId?: string) => void;
  applyPreset: (shapeIds: string[], preset: SemanticPresetId) => void;
  editOrCreateShapeText: (shapeId: string) => void;
  bringToFront: (shapeId: string) => void;
  sendToBack: (shapeId: string) => void;
  insertQuickNode: (
    preset: SemanticPresetId,
    kind: ShapeKind,
    centerWorld: Point,
    defaultLabel: string
  ) => string;
  applyAutoLayout: (direction?: 'TD' | 'LR') => void;

  // Edges
  createEdge: (
    sourceShapeId: string,
    sourcePort: PortSide,
    targetShapeId: string,
    targetPort: PortSide
  ) => string | null;
  updateEdge: (id: string, patch: Partial<Edge>, recordHistory?: boolean) => void;
  reverseEdge: (id: string) => void;
  startEditingEdge: (id: string | null) => void;

  // Bulk
  deleteSelection: () => void;
  copySelection: () => void;
  pasteClipboard: () => void;
  duplicateSelection: () => void;
  loadBoard: (data: BoardData, viewport?: Viewport) => void;
  clearBoard: () => void;
}

const initial = loadInitialPersisted();

export const useBoardStore = create<BoardStore>((set, get) => {
  const persist = () => {
    const s = get();
    scheduleSave({
      shapes: s.shapes,
      textNodes: s.textNodes,
      edges: s.edges,
      viewport: s.viewport,
      defaultRouting: s.defaultRouting,
      snapToGridEnabled: s.snapToGridEnabled,
      boardTitle: s.boardTitle,
      showMiniMap: s.showMiniMap,
    });
  };

  return {
    shapes: initial.shapes ?? {},
    textNodes: initial.textNodes ?? {},
    edges: initial.edges ?? {},
    viewport: initial.viewport ?? { x: 0, y: 0, zoom: 1 },
    selectedIds: { shapes: [], textNodes: [], edges: [] },
    tool: 'select',
    toolLock: false,
    defaultRouting: initial.defaultRouting ?? 'bezier',
    snapToGridEnabled: initial.snapToGridEnabled ?? false,
    editingTextId: null,
    editingEdgeId: null,
    hoveredShapeId: null,
    pendingSnapshot: null,
    history: { past: [], future: [] },
    clipboard: null,
    showHint: true,
    boardTitle: initial.boardTitle ?? 'Untitled Agent Flow',
    showMiniMap: initial.showMiniMap ?? true,

    setTool: (tool) => set({ tool }),
    toggleToolLock: () => set((s) => ({ toolLock: !s.toolLock })),
    setDefaultRouting: (defaultRouting) => {
      set({ defaultRouting });
      persist();
    },
    toggleSnapToGrid: () => {
      set((s) => ({ snapToGridEnabled: !s.snapToGridEnabled }));
      persist();
    },
    setHoveredShapeId: (hoveredShapeId) => set({ hoveredShapeId }),
    dismissHint: () => set({ showHint: false }),
    setBoardTitle: (boardTitle) => {
      set({ boardTitle });
      persist();
    },
    toggleMiniMap: () => {
      set((s) => ({ showMiniMap: !s.showMiniMap }));
      persist();
    },

    pushHistorySnapshot: (snapshot) => {
      const s = get();
      const snap = snapshot ?? cloneBoardData({ shapes: s.shapes, textNodes: s.textNodes, edges: s.edges });
      const past = [...s.history.past, snap].slice(-MAX_HISTORY);
      set({ history: { past, future: [] } });
    },

    capturePendingSnapshot: () => {
      const s = get();
      set({
        pendingSnapshot: cloneBoardData({
          shapes: s.shapes,
          textNodes: s.textNodes,
          edges: s.edges,
        }),
      });
    },

    commitPendingSnapshot: () => {
      const s = get();
      if (!s.pendingSnapshot) return;
      const past = [...s.history.past, s.pendingSnapshot].slice(-MAX_HISTORY);
      set({ history: { past, future: [] }, pendingSnapshot: null });
      persist();
    },

    discardPendingSnapshot: () => set({ pendingSnapshot: null }),

    undo: () => {
      const s = get();
      if (s.history.past.length === 0) return;
      const previous = s.history.past[s.history.past.length - 1];
      const current = cloneBoardData({
        shapes: s.shapes,
        textNodes: s.textNodes,
        edges: s.edges,
      });
      set({
        shapes: previous.shapes,
        textNodes: previous.textNodes,
        edges: previous.edges,
        selectedIds: { shapes: [], textNodes: [], edges: [] },
        editingTextId: null,
        editingEdgeId: null,
        history: {
          past: s.history.past.slice(0, -1),
          future: [current, ...s.history.future].slice(0, MAX_HISTORY),
        },
      });
      persist();
    },

    redo: () => {
      const s = get();
      if (s.history.future.length === 0) return;
      const next = s.history.future[0];
      const current = cloneBoardData({
        shapes: s.shapes,
        textNodes: s.textNodes,
        edges: s.edges,
      });
      set({
        shapes: next.shapes,
        textNodes: next.textNodes,
        edges: next.edges,
        selectedIds: { shapes: [], textNodes: [], edges: [] },
        editingTextId: null,
        editingEdgeId: null,
        history: {
          past: [...s.history.past, current].slice(-MAX_HISTORY),
          future: s.history.future.slice(1),
        },
      });
      persist();
    },

    setViewport: (viewport) => {
      set({ viewport: { ...viewport, zoom: clampZoom(viewport.zoom) } });
      persist();
    },

    panBy: (dx, dy) => {
      set((s) => ({
        viewport: { ...s.viewport, x: s.viewport.x + dx, y: s.viewport.y + dy },
      }));
      persist();
    },

    zoomAt: (screenPoint, nextZoom) => {
      set((s) => ({ viewport: zoomAtPoint(s.viewport, screenPoint, nextZoom) }));
      persist();
    },

    zoomIn: (width, height) => {
      const s = get();
      const next = Math.min(MAX_ZOOM, Math.round(s.viewport.zoom * 1.18 * 100) / 100);
      set({ viewport: zoomAtPoint(s.viewport, { x: width / 2, y: height / 2 }, next) });
      persist();
    },

    zoomOut: (width, height) => {
      const s = get();
      const next = Math.max(0.15, Math.round((s.viewport.zoom / 1.18) * 100) / 100);
      set({ viewport: zoomAtPoint(s.viewport, { x: width / 2, y: height / 2 }, next) });
      persist();
    },

    zoomToFit: (width, height) => {
      const s = get();
      const rects: Rect[] = [
        ...Object.values(s.shapes),
        ...Object.values(s.textNodes),
      ];
      const bounds = getCombinedBounds(rects);
      if (!bounds || bounds.width === 0 || bounds.height === 0) {
        set({ viewport: { x: 0, y: 0, zoom: 1 } });
        persist();
        return;
      }
      const pad = 96;
      const scaleX = (width - pad * 2) / bounds.width;
      const scaleY = (height - pad * 2) / bounds.height;
      const zoom = clampZoom(Math.min(1.4, scaleX, scaleY));
      const cx = bounds.x + bounds.width / 2;
      const cy = bounds.y + bounds.height / 2;
      set({
        viewport: {
          zoom,
          x: width / 2 - cx * zoom,
          y: height / 2 - cy * zoom,
        },
      });
      persist();
    },

    setSelection: (sel) =>
      set({
        selectedIds: {
          shapes: sel.shapes ?? [],
          textNodes: sel.textNodes ?? [],
          edges: sel.edges ?? [],
        },
      }),

    clearSelection: () =>
      set({ selectedIds: { shapes: [], textNodes: [], edges: [] } }),

    selectAll: () => {
      const s = get();
      set({
        selectedIds: {
          shapes: Object.keys(s.shapes),
          textNodes: Object.values(s.textNodes)
            .filter((t) => t.parentShapeId === null)
            .map((t) => t.id),
          edges: Object.keys(s.edges),
        },
      });
    },

    createTextNode: (x, y, parentShapeId = null) => {
      const s = get();
      const pendingSnapshot = cloneBoardData({
        shapes: s.shapes,
        textNodes: s.textNodes,
        edges: s.edges,
      });
      const id = makeId('txt');
      const parent = parentShapeId ? s.shapes[parentShapeId] : undefined;
      const node: TextNode = {
        id,
        x,
        y,
        width: 120,
        height: 28,
        text: '',
        fontSize: 15,
        align: parent ? 'center' : 'left',
        parentShapeId: parent ? parent.id : null,
        ...(parent
          ? { offsetX: x - parent.x, offsetY: y - parent.y }
          : {}),
      };

      const nextShapes = { ...s.shapes };
      if (parent) {
        nextShapes[parent.id] = {
          ...parent,
          childTextIds: [...parent.childTextIds, id],
        };
      }

      set({
        shapes: nextShapes,
        textNodes: { ...s.textNodes, [id]: node },
        editingTextId: id,
        editingEdgeId: null,
        pendingSnapshot,
        selectedIds: parent
          ? { shapes: [parent.id], textNodes: [], edges: [] }
          : { shapes: [], textNodes: [id], edges: [] },
        showHint: false,
      });
      return id;
    },

    startEditingText: (id) => {
      const s = get();
      if (!s.textNodes[id]) return;
      const pendingSnapshot = cloneBoardData({
        shapes: s.shapes,
        textNodes: s.textNodes,
        edges: s.edges,
      });
      set({ editingTextId: id, editingEdgeId: null, pendingSnapshot });
    },

    updateTextNode: (id, patch) => {
      const s = get();
      const existing = s.textNodes[id];
      if (!existing) return;
      const updated = { ...existing, ...patch };
      if (updated.parentShapeId && s.shapes[updated.parentShapeId]) {
        const p = s.shapes[updated.parentShapeId];
        updated.offsetX = updated.x - p.x;
        updated.offsetY = updated.y - p.y;
      }
      set({
        textNodes: {
          ...s.textNodes,
          [id]: updated,
        },
      });
    },

    commitTextNode: (id) => {
      const s = get();
      const node = s.textNodes[id];
      if (!node) {
        set({ editingTextId: null, pendingSnapshot: null });
        return;
      }

      const trimmed = node.text.trim();
      if (!trimmed) {
        // Delete blank node without adding empty history step
        const nextTextNodes = { ...s.textNodes };
        delete nextTextNodes[id];
        const nextShapes = { ...s.shapes };
        if (node.parentShapeId && nextShapes[node.parentShapeId]) {
          const parent = nextShapes[node.parentShapeId];
          nextShapes[node.parentShapeId] = {
            ...parent,
            childTextIds: parent.childTextIds.filter((cid) => cid !== id),
          };
        }
        set({
          shapes: nextShapes,
          textNodes: nextTextNodes,
          editingTextId: null,
          pendingSnapshot: null,
          selectedIds: {
            ...s.selectedIds,
            textNodes: s.selectedIds.textNodes.filter((tid) => tid !== id),
          },
        });
        persist();
        return;
      }

      // Check if anything actually changed vs pendingSnapshot
      const snap = s.pendingSnapshot;
      const prevNode = snap?.textNodes[id];
      const changed =
        !prevNode ||
        prevNode.text !== node.text ||
        prevNode.x !== node.x ||
        prevNode.y !== node.y;

      const past =
        snap && changed
          ? [...s.history.past, snap].slice(-MAX_HISTORY)
          : s.history.past;

      set({
        editingTextId: null,
        pendingSnapshot: null,
        history: {
          past,
          future: snap && changed ? [] : s.history.future,
        },
        tool: !s.toolLock && s.tool === 'text' ? 'select' : s.tool,
      });
      persist();
    },

    createShapeWithAutoBind: (kind, rawRect, preset = 'default') => {
      const s = get();
      s.pushHistorySnapshot();

      const rect: Rect = {
        x: rawRect.x,
        y: rawRect.y,
        width: Math.max(MIN_SHAPE_WIDTH, rawRect.width),
        height: Math.max(MIN_SHAPE_HEIGHT, rawRect.height),
      };

      const maxZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.max(m, sh.zIndex),
        0
      );
      const minZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.min(m, sh.zIndex),
        1
      );

      const id = makeId('shp');
      const contained =
        kind === 'group'
          ? []
          : findContainedTextNodes({ ...rect, kind }, s.textNodes);

      const nextTextNodes = { ...s.textNodes };
      const childTextIds: string[] = [];

      for (const txt of contained) {
        const { offsetX, offsetY } = computeBoundOffset(rect, txt);
        childTextIds.push(txt.id);
        nextTextNodes[txt.id] = {
          ...txt,
          parentShapeId: id,
          offsetX,
          offsetY,
        };
      }

      const newShape: ShapeNode = {
        id,
        kind,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        preset,
        strokeWidth: kind === 'group' ? 1.5 : 2,
        childTextIds,
        zIndex: kind === 'group' ? minZ - 1 : maxZ + 1,
      };

      set({
        shapes: { ...s.shapes, [id]: newShape },
        textNodes: nextTextNodes,
        selectedIds: { shapes: [id], textNodes: [], edges: [] },
        tool: s.toolLock ? s.tool : 'select',
        showHint: false,
      });
      persist();
      return id;
    },

    updateShape: (id, patch, recordHistory = true) => {
      const s = get();
      const shape = s.shapes[id];
      if (!shape) return;
      if (recordHistory) s.pushHistorySnapshot();
      set({
        shapes: {
          ...s.shapes,
          [id]: { ...shape, ...patch },
        },
      });
      persist();
    },

    moveSelection: (dx, dy) => {
      if (dx === 0 && dy === 0) return;
      const s = get();
      const nextShapes = { ...s.shapes };
      const nextTextNodes = { ...s.textNodes };
      const movedTextIds = new Set<string>();

      for (const sid of s.selectedIds.shapes) {
        const shape = nextShapes[sid];
        if (!shape) continue;
        const movedShape: ShapeNode = {
          ...shape,
          x: shape.x + dx,
          y: shape.y + dy,
        };
        nextShapes[sid] = movedShape;

        for (const tid of movedShape.childTextIds) {
          const child = nextTextNodes[tid];
          if (!child) continue;
          movedTextIds.add(tid);
          const ox = child.offsetX ?? child.x - shape.x;
          const oy = child.offsetY ?? child.y - shape.y;
          nextTextNodes[tid] = {
            ...child,
            x: movedShape.x + ox,
            y: movedShape.y + oy,
          };
        }
      }

      for (const tid of s.selectedIds.textNodes) {
        if (movedTextIds.has(tid)) continue;
        const txt = nextTextNodes[tid];
        if (!txt) continue;
        const nextX = txt.x + dx;
        const nextY = txt.y + dy;
        const parent = txt.parentShapeId ? nextShapes[txt.parentShapeId] : undefined;
        nextTextNodes[tid] = {
          ...txt,
          x: nextX,
          y: nextY,
          ...(parent ? { offsetX: nextX - parent.x, offsetY: nextY - parent.y } : {}),
        };
      }

      set({ shapes: nextShapes, textNodes: nextTextNodes });
    },

    resizeShape: (id, rawRect) => {
      const s = get();
      const shape = s.shapes[id];
      if (!shape) return;
      const rect: Rect = {
        x: rawRect.x,
        y: rawRect.y,
        width: Math.max(MIN_SHAPE_WIDTH, rawRect.width),
        height: Math.max(MIN_SHAPE_HEIGHT, rawRect.height),
      };
      const updatedShape: ShapeNode = { ...shape, ...rect };
      const nextTextNodes = { ...s.textNodes };

      for (const tid of updatedShape.childTextIds) {
        const child = nextTextNodes[tid];
        if (!child) continue;
        const clamped = clampBoundTextOffset(
          updatedShape,
          child,
          child.offsetX ?? child.x - shape.x,
          child.offsetY ?? child.y - shape.y
        );
        nextTextNodes[tid] = {
          ...child,
          offsetX: clamped.offsetX,
          offsetY: clamped.offsetY,
          x: updatedShape.x + clamped.offsetX,
          y: updatedShape.y + clamped.offsetY,
        };
      }

      set({
        shapes: { ...s.shapes, [id]: updatedShape },
        textNodes: nextTextNodes,
      });
    },

    centerShapeText: (shapeId) => {
      const s = get();
      const shape = s.shapes[shapeId];
      if (!shape || shape.childTextIds.length === 0) return;
      s.pushHistorySnapshot();
      const children = shape.childTextIds
        .map((id) => s.textNodes[id])
        .filter((t): t is TextNode => Boolean(t));
      const centered = computeCenteredTextOffsets(shape, children);
      const nextTextNodes = { ...s.textNodes };
      for (const c of centered) {
        nextTextNodes[c.id] = {
          ...nextTextNodes[c.id],
          x: c.x,
          y: c.y,
          offsetX: c.offsetX,
          offsetY: c.offsetY,
          align: 'center',
        };
      }
      set({ textNodes: nextTextNodes });
      persist();
    },

    unbindShapeText: (shapeId, textId) => {
      const s = get();
      const shape = s.shapes[shapeId];
      if (!shape || shape.childTextIds.length === 0) return;
      s.pushHistorySnapshot();

      const targetIds = textId ? [textId] : [...shape.childTextIds];
      const nextTextNodes = { ...s.textNodes };
      for (const tid of targetIds) {
        const t = nextTextNodes[tid];
        if (!t) continue;
        nextTextNodes[tid] = {
          ...t,
          parentShapeId: null,
          offsetX: undefined,
          offsetY: undefined,
        };
      }

      set({
        shapes: {
          ...s.shapes,
          [shapeId]: {
            ...shape,
            childTextIds: shape.childTextIds.filter(
              (cid) => !targetIds.includes(cid)
            ),
          },
        },
        textNodes: nextTextNodes,
      });
      persist();
    },

    applyPreset: (shapeIds, preset) => {
      const s = get();
      if (shapeIds.length === 0) return;
      s.pushHistorySnapshot();
      const presetInfo = SEMANTIC_PRESETS[preset];
      const nextShapes = { ...s.shapes };
      for (const id of shapeIds) {
        const sh = nextShapes[id];
        if (!sh) continue;
        nextShapes[id] = {
          ...sh,
          preset,
          fill: undefined,
          stroke: preset === 'default' ? undefined : presetInfo.stroke,
        };
      }
      set({ shapes: nextShapes });
      persist();
    },

    editOrCreateShapeText: (shapeId) => {
      const s = get();
      const shape = s.shapes[shapeId];
      if (!shape) return;
      const primaryId = shape.childTextIds.find((id) => Boolean(s.textNodes[id]));
      if (primaryId) {
        s.startEditingText(primaryId);
        return;
      }
      const x = shape.x + Math.max(12, (shape.width - 120) / 2);
      const y = shape.y + Math.max(12, (shape.height - 28) / 2);
      s.createTextNode(x, y, shapeId);
    },

    createEdge: (sourceShapeId, sourcePort, targetShapeId, targetPort) => {
      if (sourceShapeId === targetShapeId) return null;
      const s = get();
      if (!s.shapes[sourceShapeId] || !s.shapes[targetShapeId]) return null;
      s.pushHistorySnapshot();

      const id = makeId('edg');
      const edge: Edge = {
        id,
        sourceShapeId,
        sourcePort,
        targetShapeId,
        targetPort,
        routing: s.defaultRouting,
        label: '',
      };

      set({
        edges: { ...s.edges, [id]: edge },
        selectedIds: { shapes: [], textNodes: [], edges: [id] },
        tool: s.toolLock ? s.tool : 'select',
        showHint: false,
      });
      persist();
      return id;
    },

    updateEdge: (id, patch, recordHistory = true) => {
      const s = get();
      const edge = s.edges[id];
      if (!edge) return;
      if (recordHistory) s.pushHistorySnapshot();
      set({
        edges: {
          ...s.edges,
          [id]: { ...edge, ...patch },
        },
      });
      persist();
    },

    reverseEdge: (id) => {
      const s = get();
      const edge = s.edges[id];
      if (!edge) return;
      s.pushHistorySnapshot();
      set({
        edges: {
          ...s.edges,
          [id]: {
            ...edge,
            sourceShapeId: edge.targetShapeId,
            sourcePort: edge.targetPort,
            targetShapeId: edge.sourceShapeId,
            targetPort: edge.sourcePort,
          },
        },
      });
      persist();
    },

    startEditingEdge: (id) => set({ editingEdgeId: id, editingTextId: null }),

    deleteSelection: () => {
      const s = get();
      const { shapes: selShapes, textNodes: selTexts, edges: selEdges } =
        s.selectedIds;
      if (
        selShapes.length === 0 &&
        selTexts.length === 0 &&
        selEdges.length === 0
      ) {
        return;
      }
      s.pushHistorySnapshot();

      const deletedShapeSet = new Set(selShapes);
      const nextShapes = { ...s.shapes };
      const nextTextNodes = { ...s.textNodes };
      const nextEdges = { ...s.edges };

      for (const sid of selShapes) {
        const sh = nextShapes[sid];
        if (!sh) continue;
        for (const tid of sh.childTextIds) {
          delete nextTextNodes[tid];
        }
        delete nextShapes[sid];
      }

      for (const tid of selTexts) {
        const t = nextTextNodes[tid];
        if (!t) continue;
        if (t.parentShapeId && nextShapes[t.parentShapeId]) {
          const parent = nextShapes[t.parentShapeId];
          nextShapes[t.parentShapeId] = {
            ...parent,
            childTextIds: parent.childTextIds.filter((cid) => cid !== tid),
          };
        }
        delete nextTextNodes[tid];
      }

      for (const eid of selEdges) {
        delete nextEdges[eid];
      }

      // Remove incident edges of deleted shapes
      for (const [eid, edge] of Object.entries(nextEdges)) {
        if (
          deletedShapeSet.has(edge.sourceShapeId) ||
          deletedShapeSet.has(edge.targetShapeId)
        ) {
          delete nextEdges[eid];
        }
      }

      set({
        shapes: nextShapes,
        textNodes: nextTextNodes,
        edges: nextEdges,
        selectedIds: { shapes: [], textNodes: [], edges: [] },
        editingTextId: null,
        editingEdgeId: null,
      });
      persist();
    },

    copySelection: () => {
      const s = get();
      const shapes: Record<string, ShapeNode> = {};
      const textNodes: Record<string, TextNode> = {};
      const edges: Record<string, Edge> = {};
      const shapeSet = new Set(s.selectedIds.shapes);

      for (const sid of s.selectedIds.shapes) {
        const sh = s.shapes[sid];
        if (!sh) continue;
        shapes[sid] = structuredClone(sh);
        for (const tid of sh.childTextIds) {
          if (s.textNodes[tid]) {
            textNodes[tid] = structuredClone(s.textNodes[tid]);
          }
        }
      }

      for (const tid of s.selectedIds.textNodes) {
        const t = s.textNodes[tid];
        if (t && !textNodes[tid]) {
          textNodes[tid] = structuredClone(t);
        }
      }

      for (const edge of Object.values(s.edges)) {
        if (
          shapeSet.has(edge.sourceShapeId) &&
          shapeSet.has(edge.targetShapeId)
        ) {
          edges[edge.id] = structuredClone(edge);
        }
      }

      set({ clipboard: { shapes, textNodes, edges } });
    },

    pasteClipboard: () => {
      const s = get();
      if (!s.clipboard) return;
      const clip = s.clipboard;
      if (
        Object.keys(clip.shapes).length === 0 &&
        Object.keys(clip.textNodes).length === 0
      ) {
        return;
      }

      s.pushHistorySnapshot();
      const offset = 28;
      const shapeIdMap = new Map<string, string>();
      const textIdMap = new Map<string, string>();

      let maxZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.max(m, sh.zIndex),
        0
      );

      const nextShapes = { ...s.shapes };
      const nextTextNodes = { ...s.textNodes };
      const nextEdges = { ...s.edges };

      const newShapeIds: string[] = [];
      const newFreeTextIds: string[] = [];

      for (const oldId of Object.keys(clip.shapes)) {
        shapeIdMap.set(oldId, makeId('shp'));
      }
      for (const oldId of Object.keys(clip.textNodes)) {
        textIdMap.set(oldId, makeId('txt'));
      }

      for (const oldShape of Object.values(clip.shapes)) {
        const newId = shapeIdMap.get(oldShape.id)!;
        maxZ += 1;
        nextShapes[newId] = {
          ...structuredClone(oldShape),
          id: newId,
          x: oldShape.x + offset,
          y: oldShape.y + offset,
          zIndex: maxZ,
          childTextIds: oldShape.childTextIds
            .map((tid) => textIdMap.get(tid))
            .filter((tid): tid is string => Boolean(tid)),
        };
        newShapeIds.push(newId);
      }

      for (const oldText of Object.values(clip.textNodes)) {
        const newId = textIdMap.get(oldText.id)!;
        const newParent = oldText.parentShapeId
          ? shapeIdMap.get(oldText.parentShapeId) ?? null
          : null;
        nextTextNodes[newId] = {
          ...structuredClone(oldText),
          id: newId,
          x: oldText.x + offset,
          y: oldText.y + offset,
          parentShapeId: newParent,
        };
        if (!newParent) newFreeTextIds.push(newId);
      }

      for (const oldEdge of Object.values(clip.edges)) {
        const src = shapeIdMap.get(oldEdge.sourceShapeId);
        const tgt = shapeIdMap.get(oldEdge.targetShapeId);
        if (!src || !tgt) continue;
        const newEdgeId = makeId('edg');
        nextEdges[newEdgeId] = {
          ...structuredClone(oldEdge),
          id: newEdgeId,
          sourceShapeId: src,
          targetShapeId: tgt,
        };
      }

      set({
        shapes: nextShapes,
        textNodes: nextTextNodes,
        edges: nextEdges,
        selectedIds: {
          shapes: newShapeIds,
          textNodes: newFreeTextIds,
          edges: [],
        },
      });
      persist();
    },

    duplicateSelection: () => {
      const s = get();
      s.copySelection();
      s.pasteClipboard();
    },

    loadBoard: (data, viewport) => {
      const s = get();
      s.pushHistorySnapshot();
      const normalized = normalizeBoard(structuredClone(data));
      set({
        shapes: normalized.shapes,
        textNodes: normalized.textNodes,
        edges: normalized.edges,
        ...(viewport ? { viewport } : {}),
        selectedIds: { shapes: [], textNodes: [], edges: [] },
        editingTextId: null,
        editingEdgeId: null,
        showHint: false,
      });
      persist();
    },

    clearBoard: () => {
      const s = get();
      s.pushHistorySnapshot();
      set({
        shapes: {},
        textNodes: {},
        edges: {},
        selectedIds: { shapes: [], textNodes: [], edges: [] },
        editingTextId: null,
        editingEdgeId: null,
      });
      persist();
    },

    bringToFront: (shapeId) => {
      const s = get();
      const shape = s.shapes[shapeId];
      if (!shape) return;
      s.pushHistorySnapshot();
      const maxZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.max(m, sh.zIndex),
        0
      );
      set({
        shapes: {
          ...s.shapes,
          [shapeId]: { ...shape, zIndex: maxZ + 1 },
        },
      });
      persist();
    },

    sendToBack: (shapeId) => {
      const s = get();
      const shape = s.shapes[shapeId];
      if (!shape) return;
      s.pushHistorySnapshot();
      const minZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.min(m, sh.zIndex),
        1
      );
      set({
        shapes: {
          ...s.shapes,
          [shapeId]: { ...shape, zIndex: minZ - 1 },
        },
      });
      persist();
    },

    insertQuickNode: (preset, kind, centerWorld, defaultLabel) => {
      const s = get();
      s.pushHistorySnapshot();
      const w = kind === 'group' ? 320 : kind === 'pill' ? 168 : 190;
      const h = kind === 'group' ? 200 : kind === 'diamond' ? 106 : kind === 'pill' ? 58 : 88;
      const x = Math.round(centerWorld.x - w / 2);
      const y = Math.round(centerWorld.y - h / 2);

      const maxZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.max(m, sh.zIndex),
        0
      );
      const minZ = Object.values(s.shapes).reduce(
        (m, sh) => Math.min(m, sh.zIndex),
        1
      );

      const shapeId = makeId('shp');
      const textId = makeId('txt');
      const presetInfo = SEMANTIC_PRESETS[preset];

      const textW = Math.min(150, w - 32);
      const textH = 26;
      const offsetX = kind === 'group' ? 16 : Math.round((w - textW) / 2);
      const offsetY = kind === 'group' ? 12 : Math.round((h - textH) / 2 + (preset !== 'default' ? 4 : 0));

      const newShape: ShapeNode = {
        id: shapeId,
        kind,
        x,
        y,
        width: w,
        height: h,
        preset,
        stroke: preset === 'default' ? undefined : presetInfo.stroke,
        strokeWidth: kind === 'group' ? 1.5 : 2,
        childTextIds: [textId],
        zIndex: kind === 'group' ? minZ - 1 : maxZ + 1,
      };

      const newText: TextNode = {
        id: textId,
        x: x + offsetX,
        y: y + offsetY,
        width: textW,
        height: textH,
        text: defaultLabel,
        fontSize: kind === 'group' ? 12 : 14,
        align: kind === 'group' ? 'left' : 'center',
        parentShapeId: shapeId,
        offsetX,
        offsetY,
      };

      set({
        shapes: { ...s.shapes, [shapeId]: newShape },
        textNodes: { ...s.textNodes, [textId]: newText },
        selectedIds: { shapes: [shapeId], textNodes: [], edges: [] },
        editingTextId: textId,
        tool: 'select',
        showHint: false,
      });
      persist();
      return shapeId;
    },

    applyAutoLayout: (direction = 'TD') => {
      const s = get();
      if (Object.keys(s.shapes).length === 0) return;
      s.pushHistorySnapshot();
      const laidOut = autoLayoutBoard(
        { shapes: s.shapes, textNodes: s.textNodes, edges: s.edges },
        direction
      );
      set({
        shapes: laidOut.shapes,
        textNodes: laidOut.textNodes,
        edges: laidOut.edges,
      });
      persist();
    },
  };
});
