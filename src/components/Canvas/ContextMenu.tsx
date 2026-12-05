import {
  AlignCenter,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpToLine,
  Bot,
  Copy,
  Edit3,
  FileText,
  GitBranch,
  Group,
  LayoutGrid,
  Maximize2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Spline,
  StickyNote,
  Trash2,
  Type,
  Unlink,
  Wrench,
  Zap,
} from 'lucide-react';
import { useBoardStore } from '../../store/useBoardStore';
import type { Point } from '../../types/board';

export type ContextMenuState =
  | { kind: 'canvas'; screen: Point; world: Point }
  | { kind: 'shape'; screen: Point; shapeId: string }
  | { kind: 'edge'; screen: Point; edgeId: string }
  | null;

interface ContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
}

export function ContextMenu({ menu, onClose }: ContextMenuProps) {
  const shapes = useBoardStore((s) => s.shapes);
  const edges = useBoardStore((s) => s.edges);

  const createTextNode = useBoardStore((s) => s.createTextNode);
  const insertQuickNode = useBoardStore((s) => s.insertQuickNode);
  const applyAutoLayout = useBoardStore((s) => s.applyAutoLayout);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);
  const editOrCreateShapeText = useBoardStore((s) => s.editOrCreateShapeText);
  const centerShapeText = useBoardStore((s) => s.centerShapeText);
  const unbindShapeText = useBoardStore((s) => s.unbindShapeText);
  const duplicateSelection = useBoardStore((s) => s.duplicateSelection);
  const bringToFront = useBoardStore((s) => s.bringToFront);
  const sendToBack = useBoardStore((s) => s.sendToBack);
  const deleteSelection = useBoardStore((s) => s.deleteSelection);
  const startEditingEdge = useBoardStore((s) => s.startEditingEdge);
  const updateEdge = useBoardStore((s) => s.updateEdge);
  const reverseEdge = useBoardStore((s) => s.reverseEdge);

  if (!menu) return null;

  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.min(menu.screen.x, w - 220);
  const top = Math.min(menu.screen.y, h - 280);

  const itemCls =
    'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 transition hover:bg-white/8';

  const shape = menu.kind === 'shape' ? shapes[menu.shapeId] : null;
  const edge = menu.kind === 'edge' ? edges[menu.edgeId] : null;

  return (
    <div
      data-testid="context-menu"
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${left}px`, top: `${top}px` }}
      className="glass-panel fixed z-50 w-52 rounded-xl p-1.5"
    >
      {menu.kind === 'shape' && shape && (
        <>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              editOrCreateShapeText(shape.id);
              onClose();
            }}
          >
            <Edit3 size={13} className="text-indigo-400" />
            <span>Edit Label</span>
          </button>
          {shape.childTextIds.length > 0 && (
            <>
              <button
                type="button"
                className={itemCls}
                onClick={() => {
                  centerShapeText(shape.id);
                  onClose();
                }}
              >
                <AlignCenter size={13} className="text-zinc-400" />
                <span>Center Text</span>
              </button>
              <button
                type="button"
                className={itemCls}
                onClick={() => {
                  unbindShapeText(shape.id);
                  onClose();
                }}
              >
                <Unlink size={13} className="text-zinc-400" />
                <span>Unbind Text</span>
              </button>
            </>
          )}
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              duplicateSelection();
              onClose();
            }}
          >
            <Copy size={13} className="text-zinc-400" />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              bringToFront(shape.id);
              onClose();
            }}
          >
            <ArrowUpToLine size={13} className="text-zinc-400" />
            <span>Bring to Front</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              sendToBack(shape.id);
              onClose();
            }}
          >
            <ArrowDownToLine size={13} className="text-zinc-400" />
            <span>Send to Back</span>
          </button>
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-300 transition hover:bg-rose-500/15"
            onClick={() => {
              deleteSelection();
              onClose();
            }}
          >
            <Trash2 size={13} />
            <span>Delete Node</span>
          </button>
        </>
      )}

      {menu.kind === 'edge' && edge && (
        <>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              startEditingEdge(edge.id);
              onClose();
            }}
          >
            <Edit3 size={13} className="text-indigo-400" />
            <span>Edit Edge Label</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              updateEdge(edge.id, {
                routing: edge.routing === 'bezier' ? 'orthogonal' : 'bezier',
              });
              onClose();
            }}
          >
            <Spline size={13} className="text-zinc-400" />
            <span>
              Switch to {edge.routing === 'bezier' ? 'Elbow' : 'Bezier'}
            </span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              updateEdge(edge.id, { animated: !edge.animated });
              onClose();
            }}
          >
            <Sparkles size={13} className="text-emerald-400" />
            <span>{edge.animated ? 'Disable Flow Pulse' : 'Animate Flow Pulse'}</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              updateEdge(edge.id, {
                style: edge.style === 'fallback' ? 'default' : 'fallback',
              });
              onClose();
            }}
          >
            <ShieldAlert size={13} className="text-red-400" />
            <span>
              {edge.style === 'fallback' ? 'Set Default Edge' : 'Set Fallback Edge'}
            </span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              updateEdge(edge.id, {
                maxRetries: edge.maxRetries ? undefined : 3,
              });
              onClose();
            }}
          >
            <RotateCcw size={13} className="text-amber-300" />
            <span>
              {edge.maxRetries ? 'Clear Retry Cap' : 'Add Retry Cap (max 3)'}
            </span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              reverseEdge(edge.id);
              onClose();
            }}
          >
            <ArrowLeftRight size={13} className="text-zinc-400" />
            <span>Reverse Direction</span>
          </button>
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-300 transition hover:bg-rose-500/15"
            onClick={() => {
              deleteSelection();
              onClose();
            }}
          >
            <Trash2 size={13} />
            <span>Delete Connector</span>
          </button>
        </>
      )}

      {menu.kind === 'canvas' && (
        <>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              createTextNode(menu.world.x, menu.world.y, null);
              onClose();
            }}
          >
            <Type size={13} className="text-zinc-300" />
            <span>Add Text Here</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('trigger', 'pill', menu.world, 'Inbound Event');
              onClose();
            }}
          >
            <Zap size={13} className="text-blue-400" />
            <span>Insert Trigger</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('agent', 'rect', menu.world, 'Planner Agent');
              onClose();
            }}
          >
            <Bot size={13} className="text-indigo-400" />
            <span>Insert Agent / LLM</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('tool', 'rect', menu.world, 'API Tool');
              onClose();
            }}
          >
            <Wrench size={13} className="text-emerald-400" />
            <span>Insert Tool / API</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('router', 'diamond', menu.world, 'Route?');
              onClose();
            }}
          >
            <GitBranch size={13} className="text-amber-400" />
            <span>Insert Router</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('gate', 'gate', menu.world, 'QA Gate');
              onClose();
            }}
          >
            <ShieldCheck size={13} className="text-orange-400" />
            <span>Insert Gate</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('artifact', 'artifact', menu.world, 'Brief.md');
              onClose();
            }}
          >
            <FileText size={13} className="text-teal-400" />
            <span>Insert Artifact</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('default', 'sticky', menu.world, 'Note...');
              onClose();
            }}
          >
            <StickyNote size={13} className="text-amber-300" />
            <span>Insert Sticky Note</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              insertQuickNode('default', 'group', menu.world, 'Agent Stage');
              onClose();
            }}
          >
            <Group size={13} className="text-indigo-300" />
            <span>Insert Group Frame</span>
          </button>
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              applyAutoLayout('TD');
              zoomToFit(w, h);
              onClose();
            }}
          >
            <LayoutGrid size={13} className="text-emerald-300" />
            <span>Auto-Layout (Top-Down)</span>
          </button>
          <button
            type="button"
            className={itemCls}
            onClick={() => {
              zoomToFit(w, h);
              onClose();
            }}
          >
            <Maximize2 size={13} className="text-zinc-400" />
            <span>Zoom to Fit</span>
          </button>
        </>
      )}
    </div>
  );
}
