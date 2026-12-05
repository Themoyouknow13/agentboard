import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GRID_SIZE,
  MIN_SHAPE_HEIGHT,
  MIN_SHAPE_WIDTH,
  PORT_SNAP_RADIUS,
  SNAP_THRESHOLD,
} from '../../constants/presets';
import { classifyFreehandStroke, findContainedTextNodes } from '../../engine/binding';
import {
  distance,
  getCombinedBounds,
  isPointInShape,
  normalizeRect,
  rectContainsPoint,
  rectsIntersect,
  screenToWorld,
} from '../../engine/geometry';
import {
  findNearestPort,
  findSnapTarget,
  getPortPosition,
} from '../../engine/routing';
import { computeAlignmentGuides, snapToGrid, type AlignmentGuide } from '../../engine/snap';
import { useBoardStore } from '../../store/useBoardStore';
import type { Point, PortSide, Rect, ShapeKind, ShapeNode } from '../../types/board';
import { ContextMenu, type ContextMenuState } from './ContextMenu';
import { EdgeLayer, PortOverlay } from './EdgeLayer';
import { EdgeLabelEditor } from './EdgeLabelEditor';
import { GridBackground } from './GridBackground';
import { getResizeHandles, InteractionLayer, type ResizeHandle } from './InteractionLayer';
import { ShapeLayer } from './ShapeLayer';
import { TextOverlayLayer } from './TextOverlayLayer';

type InteractionState =
  | { mode: 'idle' }
  | { mode: 'panning'; lastScreen: Point }
  | {
      mode: 'marquee_or_click';
      startScreen: Point;
      startWorld: Point;
      hadSelectionOnDown: boolean;
      wasEditingOnDown: boolean;
    }
  | {
      mode: 'dragging';
      startWorld: Point;
      appliedDelta: Point;
      moved: boolean;
    }
  | {
      mode: 'resizing';
      shapeId: string;
      handle: ResizeHandle;
      initialRect: Rect;
      startWorld: Point;
    }
  | {
      mode: 'drawing_shape';
      kind: ShapeKind;
      startWorld: Point;
    }
  | {
      mode: 'drawing_freehand';
      points: Point[];
    }
  | {
      mode: 'connecting';
      sourceShapeId: string;
      sourcePort: PortSide;
      startPoint: Point;
    };

interface WhiteboardCanvasProps {
  onOpenShortcuts: () => void;
  onOpenCommandPalette: () => void;
  onToggleLegend: () => void;
}

export function WhiteboardCanvas({
  onOpenShortcuts,
  onOpenCommandPalette,
  onToggleLegend,
}: WhiteboardCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<InteractionState>({ mode: 'idle' });
  const spaceHeldRef = useRef(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);

  const [draftShape, setDraftShape] = useState<(Rect & { kind: ShapeKind }) | null>(null);
  const [candidateBindIds, setCandidateBindIds] = useState<string[]>([]);
  const [freehandPoints, setFreehandPoints] = useState<Point[]>([]);
  const [detectedFreehandKind, setDetectedFreehandKind] = useState<ShapeKind | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [draftConnector, setDraftConnector] = useState<{
    start: Point;
    startPort: PortSide;
    current: Point;
    snappedPoint: Point | null;
    snappedShapeId: string | null;
    snappedPort: PortSide | null;
  } | null>(null);

  const shapes = useBoardStore((s) => s.shapes);
  const textNodes = useBoardStore((s) => s.textNodes);
  const edges = useBoardStore((s) => s.edges);
  const viewport = useBoardStore((s) => s.viewport);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const tool = useBoardStore((s) => s.tool);
  const defaultRouting = useBoardStore((s) => s.defaultRouting);
  const snapToGridEnabled = useBoardStore((s) => s.snapToGridEnabled);
  const editingTextId = useBoardStore((s) => s.editingTextId);
  const editingEdgeId = useBoardStore((s) => s.editingEdgeId);
  const hoveredShapeId = useBoardStore((s) => s.hoveredShapeId);

  const setTool = useBoardStore((s) => s.setTool);
  const panBy = useBoardStore((s) => s.panBy);
  const zoomAt = useBoardStore((s) => s.zoomAt);
  const setSelection = useBoardStore((s) => s.setSelection);
  const clearSelection = useBoardStore((s) => s.clearSelection);
  const createTextNode = useBoardStore((s) => s.createTextNode);
  const startEditingText = useBoardStore((s) => s.startEditingText);
  const updateTextNode = useBoardStore((s) => s.updateTextNode);
  const commitTextNode = useBoardStore((s) => s.commitTextNode);
  const createShapeWithAutoBind = useBoardStore((s) => s.createShapeWithAutoBind);
  const moveSelection = useBoardStore((s) => s.moveSelection);
  const resizeShape = useBoardStore((s) => s.resizeShape);
  const editOrCreateShapeText = useBoardStore((s) => s.editOrCreateShapeText);
  const createEdge = useBoardStore((s) => s.createEdge);
  const updateEdge = useBoardStore((s) => s.updateEdge);
  const startEditingEdge = useBoardStore((s) => s.startEditingEdge);
  const setHoveredShapeId = useBoardStore((s) => s.setHoveredShapeId);
  const capturePendingSnapshot = useBoardStore((s) => s.capturePendingSnapshot);
  const commitPendingSnapshot = useBoardStore((s) => s.commitPendingSnapshot);
  const discardPendingSnapshot = useBoardStore((s) => s.discardPendingSnapshot);

  const getScreenPoint = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const hitTestShape = useCallback(
    (world: Point): ShapeNode | null => {
      const sortedDesc = Object.values(shapes).sort((a, b) => b.zIndex - a.zIndex);
      for (const sh of sortedDesc) {
        if (isPointInShape(world, sh)) return sh;
      }
      return null;
    },
    [shapes]
  );

  const hitTestFreeText = useCallback(
    (world: Point) => {
      const list = Object.values(textNodes).filter((t) => t.parentShapeId === null);
      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i];
        const hitRect: Rect = {
          x: t.x - 4,
          y: t.y - 4,
          width: Math.max(80, t.width) + 8,
          height: Math.max(26, t.height) + 8,
        };
        if (rectContainsPoint(hitRect, world)) return t;
      }
      return null;
    },
    [textNodes]
  );

  const hitTestBoundText = useCallback(
    (world: Point) => {
      const list = Object.values(textNodes).filter((t) => t.parentShapeId !== null);
      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i];
        const hitRect: Rect = {
          x: t.x - 4,
          y: t.y - 4,
          width: Math.max(60, t.width) + 8,
          height: Math.max(24, t.height) + 8,
        };
        if (rectContainsPoint(hitRect, world)) return t;
      }
      return null;
    },
    [textNodes]
  );

  const singleSelectedShape =
    selectedIds.shapes.length === 1 &&
    selectedIds.textNodes.length === 0 &&
    selectedIds.edges.length === 0
      ? shapes[selectedIds.shapes[0]] ?? null
      : null;

  // Global keyboard shortcuts
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        spaceHeldRef.current = true;
        setSpaceHeld(true);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const store = useBoardStore.getState();

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCommandPalette();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        store.copySelection();
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        store.pasteClipboard();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        store.duplicateSelection();
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        store.selectAll();
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        store.deleteSelection();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setContextMenu(null);
        if (store.editingTextId) {
          store.commitTextNode(store.editingTextId);
        } else if (store.editingEdgeId) {
          store.startEditingEdge(null);
        } else if (store.tool !== 'select') {
          store.setTool('select');
        } else {
          store.clearSelection();
        }
        return;
      }

      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        onOpenShortcuts();
        return;
      }

      if (mod) return;
      switch (e.key.toLowerCase()) {
        case 'v':
          setTool('select');
          break;
        case 't':
          setTool('text');
          break;
        case 'r':
          setTool('rect');
          break;
        case 'o':
          setTool('pill');
          break;
        case 'd':
          setTool('diamond');
          break;
        case 'h':
          setTool('hexagon');
          break;
        case 'e':
          setTool('gate');
          break;
        case 'a':
          setTool('artifact');
          break;
        case 'n':
          setTool('sticky');
          break;
        case 'g':
          setTool('group');
          break;
        case 'f':
          setTool('freehand');
          break;
        case 'c':
          setTool('connect');
          break;
        case 'm':
          store.toggleMiniMap();
          break;
        case 'l':
          onToggleLegend();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
        setSpaceHeld(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onOpenCommandPalette, onOpenShortcuts, onToggleLegend, setTool]);

  const handleStartConnectFromPort = useCallback(
    (shapeId: string, port: PortSide, e: React.PointerEvent) => {
      const shape = shapes[shapeId];
      if (!shape) return;
      const startPt = getPortPosition(shape, port);
      const screen = getScreenPoint(e.clientX, e.clientY);
      const world = screenToWorld(screen, viewport);

      interactionRef.current = {
        mode: 'connecting',
        sourceShapeId: shapeId,
        sourcePort: port,
        startPoint: startPt,
      };
      setDraftConnector({
        start: startPt,
        startPort: port,
        current: world,
        snappedPoint: null,
        snappedShapeId: null,
        snappedPort: null,
      });
      containerRef.current?.setPointerCapture(e.pointerId);
    },
    [getScreenPoint, shapes, viewport]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    const screen = getScreenPoint(e.clientX, e.clientY);
    const world = screenToWorld(screen, viewport);
    const wasEditingOnDown = Boolean(editingTextId || editingEdgeId);

    if (editingTextId) {
      commitTextNode(editingTextId);
    }
    if (editingEdgeId) {
      startEditingEdge(null);
    }

    // Middle mouse or Space+drag or Pan tool
    if (e.button === 1 || spaceHeldRef.current || tool === 'pan') {
      interactionRef.current = { mode: 'panning', lastScreen: screen };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    // Shape drawing tools
    if (
      tool === 'rect' ||
      tool === 'pill' ||
      tool === 'diamond' ||
      tool === 'hexagon' ||
      tool === 'gate' ||
      tool === 'artifact' ||
      tool === 'sticky' ||
      tool === 'group'
    ) {
      interactionRef.current = {
        mode: 'drawing_shape',
        kind: tool,
        startWorld: world,
      };
      setDraftShape({ x: world.x, y: world.y, width: 0, height: 0, kind: tool });
      setCandidateBindIds([]);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Freehand-to-shape tool
    if (tool === 'freehand') {
      interactionRef.current = {
        mode: 'drawing_freehand',
        points: [world],
      };
      setFreehandPoints([world]);
      setDetectedFreehandKind(null);
      setCandidateBindIds([]);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Explicit Text tool
    if (tool === 'text') {
      if (!wasEditingOnDown) {
        createTextNode(world.x, world.y, null);
      }
      return;
    }

    // Explicit Connect tool
    if (tool === 'connect') {
      const hitSh = hitTestShape(world);
      if (hitSh) {
        const nearest = findNearestPort(hitSh, world);
        interactionRef.current = {
          mode: 'connecting',
          sourceShapeId: hitSh.id,
          sourcePort: nearest.port,
          startPoint: nearest.point,
        };
        setDraftConnector({
          start: nearest.point,
          startPort: nearest.port,
          current: world,
          snappedPoint: null,
          snappedShapeId: null,
          snappedPort: null,
        });
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }

    // Select mode
    // 1. Check resize handles on single selected shape
    if (singleSelectedShape) {
      const handleHitRadius = 9 / viewport.zoom;
      const handles = getResizeHandles(singleSelectedShape);
      for (const h of handles) {
        if (distance(world, { x: h.x, y: h.y }) <= handleHitRadius) {
          capturePendingSnapshot();
          interactionRef.current = {
            mode: 'resizing',
            shapeId: singleSelectedShape.id,
            handle: h.handle,
            initialRect: {
              x: singleSelectedShape.x,
              y: singleSelectedShape.y,
              width: singleSelectedShape.width,
              height: singleSelectedShape.height,
            },
            startWorld: world,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 2. Check free text node hit
    const hitTxt = hitTestFreeText(world);
    if (hitTxt) {
      const alreadySelected = selectedIds.textNodes.includes(hitTxt.id);
      if (e.shiftKey) {
        setSelection({
          ...selectedIds,
          textNodes: alreadySelected
            ? selectedIds.textNodes.filter((id) => id !== hitTxt.id)
            : [...selectedIds.textNodes, hitTxt.id],
        });
      } else if (!alreadySelected) {
        setSelection({ shapes: [], textNodes: [hitTxt.id], edges: [] });
      }
      capturePendingSnapshot();
      interactionRef.current = {
        mode: 'dragging',
        startWorld: world,
        appliedDelta: { x: 0, y: 0 },
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // 3. Check shape hit
    const hitSh = hitTestShape(world);
    if (hitSh) {
      const alreadySelected = selectedIds.shapes.includes(hitSh.id);
      if (e.shiftKey) {
        setSelection({
          ...selectedIds,
          shapes: alreadySelected
            ? selectedIds.shapes.filter((id) => id !== hitSh.id)
            : [...selectedIds.shapes, hitSh.id],
        });
      } else if (!alreadySelected) {
        setSelection({ shapes: [hitSh.id], textNodes: [], edges: [] });
      }
      capturePendingSnapshot();
      interactionRef.current = {
        mode: 'dragging',
        startWorld: world,
        appliedDelta: { x: 0, y: 0 },
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // 4. Empty space -> marquee or click-to-type
    const hadSelectionOnDown =
      selectedIds.shapes.length > 0 ||
      selectedIds.textNodes.length > 0 ||
      selectedIds.edges.length > 0;

    interactionRef.current = {
      mode: 'marquee_or_click',
      startScreen: screen,
      startWorld: world,
      hadSelectionOnDown,
      wasEditingOnDown,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const screen = getScreenPoint(e.clientX, e.clientY);
    const world = screenToWorld(screen, viewport);
    const state = interactionRef.current;

    if (state.mode === 'idle') {
      const hovered = hitTestShape(world);
      if (hovered) {
        if (hovered.id !== hoveredShapeId) {
          setHoveredShapeId(hovered.id);
        }
        return;
      }
      // Keep hoveredShapeId active while cursor is near any of its perimeter ports
      if (hoveredShapeId && shapes[hoveredShapeId]) {
        const nearPort = findNearestPort(shapes[hoveredShapeId], world);
        if (nearPort.dist <= 13 / viewport.zoom) {
          return;
        }
      }
      if (hoveredShapeId !== null) {
        setHoveredShapeId(null);
      }
      return;
    }

    if (state.mode === 'panning') {
      const dx = screen.x - state.lastScreen.x;
      const dy = screen.y - state.lastScreen.y;
      state.lastScreen = screen;
      panBy(dx, dy);
      return;
    }

    if (state.mode === 'marquee_or_click') {
      if (distance(screen, state.startScreen) > 4) {
        const rect = normalizeRect(state.startWorld, world);
        setMarqueeRect(rect);
      }
      return;
    }

    if (state.mode === 'dragging') {
      const rawDx = world.x - state.startWorld.x;
      const rawDy = world.y - state.startWorld.y;
      if (Math.hypot(rawDx, rawDy) > 2) {
        state.moved = true;
      }

      let targetDx = rawDx;
      let targetDy = rawDy;

      const storeState = useBoardStore.getState();
      if (snapToGridEnabled) {
        targetDx = snapToGrid(rawDx, GRID_SIZE);
        targetDy = snapToGrid(rawDy, GRID_SIZE);
      }

      // Compute smart alignment guides for selected shapes
      if (storeState.selectedIds.shapes.length > 0) {
        const selectedShapes = storeState.selectedIds.shapes
          .map((id) => storeState.shapes[id])
          .filter((sh): sh is ShapeNode => Boolean(sh));
        const selectedBounds = getCombinedBounds(selectedShapes);

        if (selectedBounds) {
          const movedBounds: Rect = {
            x: selectedBounds.x + (targetDx - state.appliedDelta.x),
            y: selectedBounds.y + (targetDy - state.appliedDelta.y),
            width: selectedBounds.width,
            height: selectedBounds.height,
          };
          const selectedSet = new Set(storeState.selectedIds.shapes);
          const otherRects = Object.values(storeState.shapes).filter(
            (sh) => !selectedSet.has(sh.id)
          );
          const snapRes = computeAlignmentGuides(
            movedBounds,
            otherRects,
            SNAP_THRESHOLD / viewport.zoom
          );
          targetDx += snapRes.dx;
          targetDy += snapRes.dy;
          setGuides(snapRes.guides);
        }
      }

      const stepDx = targetDx - state.appliedDelta.x;
      const stepDy = targetDy - state.appliedDelta.y;
      if (stepDx !== 0 || stepDy !== 0) {
        moveSelection(stepDx, stepDy);
        state.appliedDelta = { x: targetDx, y: targetDy };
      }
      return;
    }

    if (state.mode === 'resizing') {
      const dx = world.x - state.startWorld.x;
      const dy = world.y - state.startWorld.y;
      let { x, y, width, height } = state.initialRect;
      const h = state.handle;

      if (h.includes('e')) {
        width = Math.max(MIN_SHAPE_WIDTH, state.initialRect.width + dx);
      }
      if (h.includes('s')) {
        height = Math.max(MIN_SHAPE_HEIGHT, state.initialRect.height + dy);
      }
      if (h.includes('w')) {
        const newW = Math.max(MIN_SHAPE_WIDTH, state.initialRect.width - dx);
        x = state.initialRect.x + (state.initialRect.width - newW);
        width = newW;
      }
      if (h.includes('n')) {
        const newH = Math.max(MIN_SHAPE_HEIGHT, state.initialRect.height - dy);
        y = state.initialRect.y + (state.initialRect.height - newH);
        height = newH;
      }

      if (snapToGridEnabled) {
        width = Math.max(MIN_SHAPE_WIDTH, snapToGrid(width, GRID_SIZE));
        height = Math.max(MIN_SHAPE_HEIGHT, snapToGrid(height, GRID_SIZE));
      }

      resizeShape(state.shapeId, { x, y, width, height });
      return;
    }

    if (state.mode === 'drawing_shape') {
      const rect = normalizeRect(state.startWorld, world);
      const preview = { ...rect, kind: state.kind };
      setDraftShape(preview);
      const contained = findContainedTextNodes(preview, textNodes);
      setCandidateBindIds(contained.map((t) => t.id));
      return;
    }

    if (state.mode === 'drawing_freehand') {
      const last = state.points[state.points.length - 1];
      if (!last || distance(last, world) > 4 / viewport.zoom) {
        state.points.push(world);
        setFreehandPoints([...state.points]);
        const classified = classifyFreehandStroke(state.points);
        setDetectedFreehandKind(classified?.kind ?? null);
        if (classified) {
          const contained = findContainedTextNodes(
            { ...classified.rect, kind: classified.kind },
            textNodes
          );
          setCandidateBindIds(contained.map((t) => t.id));
        } else {
          setCandidateBindIds([]);
        }
      }
      return;
    }

    if (state.mode === 'connecting') {
      let snap = findSnapTarget(
        world,
        shapes,
        state.sourceShapeId,
        PORT_SNAP_RADIUS / viewport.zoom
      );
      if (!snap) {
        const insideTarget = hitTestShape(world);
        if (insideTarget && insideTarget.id !== state.sourceShapeId) {
          const nearest = findNearestPort(insideTarget, world);
          snap = {
            shapeId: insideTarget.id,
            port: nearest.port,
            point: nearest.point,
            dist: nearest.dist,
          };
        }
      }
      setDraftConnector({
        start: state.startPoint,
        startPort: state.sourcePort,
        current: world,
        snappedPoint: snap ? snap.point : null,
        snappedShapeId: snap ? snap.shapeId : null,
        snappedPort: snap ? snap.port : null,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const screen = getScreenPoint(e.clientX, e.clientY);
    const world = screenToWorld(screen, viewport);
    const state = interactionRef.current;
    interactionRef.current = { mode: 'idle' };

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (state.mode === 'marquee_or_click') {
      const dragged = distance(screen, state.startScreen) > 4;
      if (dragged) {
        const rect = normalizeRect(state.startWorld, world);
        const selShapes = Object.values(shapes)
          .filter((sh) => rectsIntersect(rect, sh))
          .map((sh) => sh.id);
        const selTexts = Object.values(textNodes)
          .filter((t) => t.parentShapeId === null && rectsIntersect(rect, t))
          .map((t) => t.id);
        setSelection({ shapes: selShapes, textNodes: selTexts, edges: [] });
        setMarqueeRect(null);
        return;
      }

      setMarqueeRect(null);
      if (state.wasEditingOnDown) {
        return;
      }
      if (state.hadSelectionOnDown) {
        clearSelection();
        return;
      }
      createTextNode(world.x, world.y, null);
      return;
    }

    if (state.mode === 'dragging') {
      setGuides([]);
      if (state.moved) {
        commitPendingSnapshot();
      } else {
        discardPendingSnapshot();
      }
      return;
    }

    if (state.mode === 'resizing') {
      commitPendingSnapshot();
      return;
    }

    if (state.mode === 'drawing_shape') {
      const raw = normalizeRect(state.startWorld, world);
      setDraftShape(null);
      setCandidateBindIds([]);
      const rect: Rect =
        raw.width < 12 && raw.height < 12
          ? {
              x: world.x - 84,
              y: world.y - 40,
              width: 168,
              height: 80,
            }
          : {
              x: raw.x,
              y: raw.y,
              width: Math.max(MIN_SHAPE_WIDTH, raw.width),
              height: Math.max(MIN_SHAPE_HEIGHT, raw.height),
            };
      const preset =
        state.kind === 'gate'
          ? 'gate'
          : state.kind === 'artifact'
            ? 'artifact'
            : 'default';
      createShapeWithAutoBind(state.kind, rect, preset);
      return;
    }

    if (state.mode === 'drawing_freehand') {
      const classified = classifyFreehandStroke(state.points);
      setFreehandPoints([]);
      setDetectedFreehandKind(null);
      setCandidateBindIds([]);
      if (classified) {
        createShapeWithAutoBind(classified.kind, classified.rect);
      }
      return;
    }

    if (state.mode === 'connecting') {
      const targetShapeId = draftConnector?.snappedShapeId;
      const targetPort = draftConnector?.snappedPort;
      setDraftConnector(null);
      if (targetShapeId && targetPort) {
        createEdge(
          state.sourceShapeId,
          state.sourcePort,
          targetShapeId,
          targetPort
        );
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const screen = getScreenPoint(e.clientX, e.clientY);
    const world = screenToWorld(screen, viewport);

    // 1. Check free text
    const hitFree = hitTestFreeText(world);
    if (hitFree) {
      startEditingText(hitFree.id);
      return;
    }

    // 2. Check bound text
    const hitBound = hitTestBoundText(world);
    if (hitBound) {
      startEditingText(hitBound.id);
      return;
    }

    // 3. Check shape
    const hitSh = hitTestShape(world);
    if (hitSh) {
      editOrCreateShapeText(hitSh.id);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const screen = getScreenPoint(e.clientX, e.clientY);
    if (e.shiftKey) {
      panBy(-e.deltaY, -e.deltaX);
      return;
    }
    const factor = Math.exp(-e.deltaY * 0.0018);
    zoomAt(screen, viewport.zoom * factor);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const screen = getScreenPoint(e.clientX, e.clientY);
    const world = screenToWorld(screen, viewport);
    const hitSh = hitTestShape(world);
    if (hitSh) {
      setSelection({ shapes: [hitSh.id], textNodes: [], edges: [] });
      setContextMenu({
        kind: 'shape',
        screen: { x: e.clientX, y: e.clientY },
        shapeId: hitSh.id,
      });
      return;
    }
    setContextMenu({
      kind: 'canvas',
      screen: { x: e.clientX, y: e.clientY },
      world,
    });
  };

  const cursorClass =
    spaceHeld || tool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'select'
        ? 'cursor-default'
        : tool === 'text'
          ? 'cursor-text'
          : 'cursor-crosshair';

  const editingEdge = editingEdgeId ? edges[editingEdgeId] : null;

  return (
    <div
      ref={containerRef}
      data-testid="whiteboard-canvas"
      className={`relative h-full w-full overflow-hidden bg-[#0d0f14] ${cursorClass}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onWheel={handleWheel}
      onContextMenu={handleContextMenu}
    >
      <GridBackground viewport={viewport} />

      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <g
          transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}
        >
          <EdgeLayer
            shapes={shapes}
            edges={edges}
            selectedEdgeIds={selectedIds.edges}
            onSelectEdge={(edgeId, shiftKey) => {
              if (shiftKey) {
                const exists = selectedIds.edges.includes(edgeId);
                setSelection({
                  ...selectedIds,
                  edges: exists
                    ? selectedIds.edges.filter((id) => id !== edgeId)
                    : [...selectedIds.edges, edgeId],
                });
              } else {
                setSelection({ shapes: [], textNodes: [], edges: [edgeId] });
              }
            }}
            onDoubleClickEdge={(edgeId) => startEditingEdge(edgeId)}
            onContextMenuEdge={(edgeId, ev) => {
              setSelection({ shapes: [], textNodes: [], edges: [edgeId] });
              setContextMenu({
                kind: 'edge',
                screen: { x: ev.clientX, y: ev.clientY },
                edgeId,
              });
            }}
          />

          <ShapeLayer
            shapes={shapes}
            selectedShapeIds={selectedIds.shapes}
            hoveredShapeId={hoveredShapeId}
          />

          <InteractionLayer
            draftShape={draftShape}
            candidateBindCount={candidateBindIds.length}
            freehandPoints={freehandPoints}
            detectedFreehandKind={detectedFreehandKind}
            marqueeRect={marqueeRect}
            draftConnector={
              draftConnector
                ? {
                    start: draftConnector.start,
                    startPort: draftConnector.startPort,
                    current: draftConnector.current,
                    snappedPoint: draftConnector.snappedPoint,
                    routing: defaultRouting,
                  }
                : null
            }
            singleSelectedShape={singleSelectedShape}
            guides={guides}
          />

          <PortOverlay
            shapes={shapes}
            hoveredShapeId={hoveredShapeId}
            selectedShapeIds={selectedIds.shapes}
            showAllPorts={tool === 'connect' || interactionRef.current.mode === 'connecting'}
            onStartConnectFromPort={handleStartConnectFromPort}
          />
        </g>
      </svg>

      <TextOverlayLayer
        viewport={viewport}
        textNodes={textNodes}
        editingTextId={editingTextId}
        selectedTextIds={selectedIds.textNodes}
        candidateBindIds={candidateBindIds}
        onUpdateText={updateTextNode}
        onCommitText={commitTextNode}
      />

      {editingEdge && (
        <EdgeLabelEditor
          edge={editingEdge}
          shapes={shapes}
          viewport={viewport}
          onCommit={(label) => {
            updateEdge(editingEdge.id, { label: label.trim() });
            startEditingEdge(null);
          }}
          onCancel={() => startEditingEdge(null)}
        />
      )}

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
}
