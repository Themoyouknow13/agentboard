import { Download, Share2, Sparkles, Trash2 } from 'lucide-react';
import { SAMPLE_AGENT_FLOW } from '../../data/sampleAgentFlow';
import { useBoardStore } from '../../store/useBoardStore';

interface TopRightActionsProps {
  onOpenExport: () => void;
  onOpenShare: () => void;
}

export function TopRightActions({ onOpenExport, onOpenShare }: TopRightActionsProps) {
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const clearBoard = useBoardStore((s) => s.clearBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);

  const handleLoadSample = () => {
    loadBoard(SAMPLE_AGENT_FLOW);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    zoomToFit(w, h);
  };

  return (
    <div className="pointer-events-auto fixed top-3 right-3 z-30 flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#14171f]/90 px-2 py-1.5 shadow-2xl shadow-black/50 backdrop-blur-md">
      <button
        type="button"
        data-testid="load-sample-btn"
        onClick={handleLoadSample}
        className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/15"
      >
        <Sparkles size={13} />
        <span className="hidden sm:inline">Sample Flow</span>
      </button>

      <button
        type="button"
        data-testid="share-sync-btn"
        onClick={onOpenShare}
        className="flex h-7 items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/35 transition hover:bg-emerald-500/25"
      >
        <Share2 size={13} />
        <span className="hidden sm:inline">Share / Sync</span>
      </button>

      <button
        type="button"
        data-testid="export-btn"
        onClick={onOpenExport}
        className="flex h-7 items-center gap-1.5 rounded-lg bg-indigo-500/20 px-2.5 text-xs font-medium text-indigo-200 ring-1 ring-indigo-400/40 transition hover:bg-indigo-500/30"
      >
        <Download size={13} />
        <span>Export / Import</span>
      </button>

      <button
        type="button"
        data-testid="clear-board-btn"
        onClick={clearBoard}
        title="Clear canvas"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-400"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}
