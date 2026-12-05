import {
  ArrowRight,
  Circle,
  Diamond,
  FileText,
  GitCommitHorizontal,
  Group,
  Hand,
  Hexagon,
  LayoutGrid,
  Lock,
  MousePointer2,
  Pencil,
  Redo2,
  ShieldCheck,
  Spline,
  Square,
  StickyNote,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import { useBoardStore } from '../../store/useBoardStore';
import type { ToolMode } from '../../types/board';

interface ToolButtonDef {
  id: ToolMode;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOLS: ToolButtonDef[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 size={15} /> },
  { id: 'pan', label: 'Pan', shortcut: 'Space', icon: <Hand size={15} /> },
  { id: 'text', label: 'Text', shortcut: 'T', icon: <Type size={15} /> },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: <Square size={15} /> },
  { id: 'pill', label: 'Pill', shortcut: 'O', icon: <Circle size={15} /> },
  { id: 'diamond', label: 'Diamond', shortcut: 'D', icon: <Diamond size={15} /> },
  { id: 'hexagon', label: 'Hexagon', shortcut: 'H', icon: <Hexagon size={15} /> },
  { id: 'gate', label: 'Gate (Octagon)', shortcut: 'E', icon: <ShieldCheck size={15} /> },
  { id: 'artifact', label: 'Artifact (Doc)', shortcut: 'A', icon: <FileText size={15} /> },
  { id: 'sticky', label: 'Sticky Note', shortcut: 'N', icon: <StickyNote size={15} /> },
  { id: 'group', label: 'Group Frame', shortcut: 'G', icon: <Group size={15} /> },
  { id: 'freehand', label: 'Freehand to Shape', shortcut: 'F', icon: <Pencil size={15} /> },
  { id: 'connect', label: 'Connect', shortcut: 'C', icon: <ArrowRight size={15} /> },
];

export function FloatingToolbar() {
  const tool = useBoardStore((s) => s.tool);
  const setTool = useBoardStore((s) => s.setTool);
  const toolLock = useBoardStore((s) => s.toolLock);
  const toggleToolLock = useBoardStore((s) => s.toggleToolLock);
  const defaultRouting = useBoardStore((s) => s.defaultRouting);
  const setDefaultRouting = useBoardStore((s) => s.setDefaultRouting);
  const applyAutoLayout = useBoardStore((s) => s.applyAutoLayout);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);
  const hasShapes = useBoardStore((s) => Object.keys(s.shapes).length > 0);
  const canUndo = useBoardStore((s) => s.history.past.length > 0);
  const canRedo = useBoardStore((s) => s.history.future.length > 0);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);

  const handleAutoLayout = () => {
    applyAutoLayout('TD');
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    zoomToFit(w, h);
  };

  return (
    <div className="glass-panel pointer-events-auto fixed top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl px-2 py-1.5">
      <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/10">
        <button
          type="button"
          onClick={toggleToolLock}
          aria-label={toolLock ? 'Disable tool lock' : 'Enable tool lock'}
          aria-pressed={toolLock}
          title={toolLock ? 'Tool Lock ON (stays on active tool)' : 'Tool Lock OFF (returns to Select after draw)'}
          className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs transition ${
            toolLock
              ? 'bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/45'
              : 'text-zinc-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          {toolLock ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
      </div>

      <div className="flex items-center gap-0.5">
        {TOOLS.map((t) => {
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-tool={t.id}
              aria-label={`${t.label} (${t.shortcut})`}
              aria-pressed={active}
              onClick={() => setTool(t.id)}
              title={`${t.label} (${t.shortcut})`}
              className={`group relative flex h-8 items-center gap-1 rounded-lg px-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-indigo-400/50 shadow-sm shadow-indigo-500/20'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {t.icon}
              <span className="hidden 2xl:inline text-[10px] font-mono opacity-75">
                {t.shortcut === 'Space' ? '' : t.shortcut}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-0.5 pl-1.5 border-l border-white/10">
        <button
          type="button"
          onClick={() =>
            setDefaultRouting(defaultRouting === 'bezier' ? 'orthogonal' : 'bezier')
          }
          aria-label={`Default routing: ${defaultRouting === 'bezier' ? 'Smooth Bezier' : 'Orthogonal Elbow'}`}
          title={`Default routing: ${defaultRouting === 'bezier' ? 'Smooth Bezier' : 'Orthogonal Elbow'} (click to toggle)`}
          className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-zinc-200 hover:bg-white/5"
        >
          {defaultRouting === 'bezier' ? (
            <Spline size={14} className="text-indigo-400" />
          ) : (
            <GitCommitHorizontal size={14} className="text-emerald-400" />
          )}
          <span className="hidden 2xl:inline">
            {defaultRouting === 'bezier' ? 'Bezier' : 'Elbow'}
          </span>
        </button>

        <button
          type="button"
          data-testid="auto-layout-btn"
          onClick={handleAutoLayout}
          disabled={!hasShapes}
          aria-label="Auto-layout flowchart top-down"
          title="Auto-Layout Flowchart (Top-Down)"
          className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-zinc-200 transition hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none"
        >
          <LayoutGrid size={14} className="text-cyan-400" />
          <span className="hidden 2xl:inline">Tidy</span>
        </button>
      </div>

      <div className="flex items-center gap-0.5 pl-1.5 border-l border-white/10">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Ctrl/Cmd+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none"
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Ctrl/Cmd+Shift+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none"
        >
          <Redo2 size={14} />
        </button>
      </div>
    </div>
  );
}
