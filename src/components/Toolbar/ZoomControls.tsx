import { BookOpen, Grid, HelpCircle, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react';
import { useBoardStore } from '../../store/useBoardStore';

interface ZoomControlsProps {
  onOpenShortcuts: () => void;
  showLegend: boolean;
  onToggleLegend: () => void;
}

export function ZoomControls({
  onOpenShortcuts,
  showLegend,
  onToggleLegend,
}: ZoomControlsProps) {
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
        data-testid="toggle-legend-btn"
        onClick={onToggleLegend}
        aria-label="Toggle diagram legend"
        aria-expanded={showLegend}
        title="Diagram Legend (L)"
        className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition ${
          showLegend
            ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40'
            : 'text-zinc-300 hover:bg-white/5 hover:text-white'
        }`}
      >
        <BookOpen size={13} />
        <span className="hidden sm:inline">Legend</span>
      </button>

      <button
        type="button"
        data-testid="toggle-minimap-btn"
        onClick={toggleMiniMap}
        aria-label={showMiniMap ? 'Hide Mini-Map' : 'Show Mini-Map'}
        aria-pressed={showMiniMap}
        title={showMiniMap ? 'Hide Mini-Map (M)' : 'Show Mini-Map (M)'}
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
          showMiniMap
            ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40'
            : 'text-zinc-300 hover:bg-white/5 hover:text-white'
        }`}
      >
        <MapIcon size={14} />
      </button>

      <button
        type="button"
        onClick={toggleSnapToGrid}
        aria-label={snapToGridEnabled ? 'Disable snap to grid' : 'Enable snap to grid'}
        aria-pressed={snapToGridEnabled}
        title={snapToGridEnabled ? 'Snap to Grid: ON' : 'Snap to Grid: OFF'}
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
          snapToGridEnabled
            ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40'
            : 'text-zinc-300 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Grid size={14} />
      </button>

      <div className="mx-0.5 h-4 w-px bg-white/10" />

      <button
        type="button"
        onClick={() => zoomOut(w, h)}
        aria-label="Zoom out"
        title="Zoom out"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-200 hover:bg-white/5"
      >
        <Minus size={14} />
      </button>
      <span className="min-w-[44px] text-center font-mono text-[11px] text-zinc-200">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={() => zoomIn(w, h)}
        aria-label="Zoom in"
        title="Zoom in"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-200 hover:bg-white/5"
      >
        <Plus size={14} />
      </button>

      <button
        type="button"
        onClick={() => zoomToFit(w, h)}
        aria-label="Zoom to fit"
        title="Zoom to fit"
        className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-zinc-200 hover:bg-white/5"
      >
        <Maximize2 size={13} />
        <span>Fit</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-white/10" />

      <button
        type="button"
        onClick={onOpenShortcuts}
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts (?)"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5 hover:text-white"
      >
        <HelpCircle size={14} />
      </button>
    </div>
  );
}
