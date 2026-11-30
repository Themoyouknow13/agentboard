import { Grid, HelpCircle, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react';
import { useBoardStore } from '../../store/useBoardStore';

interface ZoomControlsProps {
  onOpenShortcuts: () => void;
}

export function ZoomControls({ onOpenShortcuts }: ZoomControlsProps) {
  const zoom = useBoardStore((s) => s.viewport.zoom);
  const zoomIn = useBoardStore((s) => s.zoomIn);
  const zoomOut = useBoardStore((s) => s.zoomOut);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);
  const snapToGridEnabled = useBoardStore((s) => s.snapToGridEnabled);
  const toggleSnapToGrid = useBoardStore((s) => s.toggleSnapToGrid);
  const showMiniMap = useBoardStore((s) => s.showMiniMap);
  const toggleMiniMap = useBoardStore((s) => s.toggleMiniMap);

  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;

  return (
    <div className="glass-panel pointer-events-auto fixed right-3 bottom-3 z-30 flex items-center gap-1 rounded-xl px-2 py-1">
      <button
        type="button"
        data-testid="toggle-minimap-btn"
        onClick={toggleMiniMap}
        title={showMiniMap ? 'Hide Mini-Map (M)' : 'Show Mini-Map (M)'}
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
          showMiniMap
            ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/40'
            : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
        }`}
      >
        <MapIcon size={14} />
      </button>

      <button
        type="button"
        onClick={toggleSnapToGrid}
        title={snapToGridEnabled ? 'Snap to Grid: ON' : 'Snap to Grid: OFF'}
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
          snapToGridEnabled
            ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/40'
            : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
        }`}
      >
        <Grid size={14} />
      </button>

      <div className="mx-0.5 h-4 w-px bg-white/10" />

      <button
        type="button"
        onClick={() => zoomOut(w, h)}
        title="Zoom out"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5"
      >
        <Minus size={14} />
      </button>
      <span className="min-w-[44px] text-center font-mono text-[11px] text-zinc-300">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={() => zoomIn(w, h)}
        title="Zoom in"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5"
      >
        <Plus size={14} />
      </button>

      <button
        type="button"
        onClick={() => zoomToFit(w, h)}
        title="Zoom to fit"
        className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-zinc-300 hover:bg-white/5"
      >
        <Maximize2 size={13} />
        <span>Fit</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-white/10" />

      <button
        type="button"
        onClick={onOpenShortcuts}
        title="Keyboard shortcuts (?)"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
      >
        <HelpCircle size={14} />
      </button>
    </div>
  );
}
