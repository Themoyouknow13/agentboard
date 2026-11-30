import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { WhiteboardCanvas } from './components/Canvas/WhiteboardCanvas';
import { PropertiesPanel } from './components/Inspector/PropertiesPanel';
import { ExportModal } from './components/Modals/ExportModal';
import { ShortcutsModal } from './components/Modals/ShortcutsModal';
import { SyncModal } from './components/Modals/SyncModal';
import { FloatingToolbar } from './components/Toolbar/FloatingToolbar';
import { TopRightActions } from './components/Toolbar/TopRightActions';
import { ZoomControls } from './components/Toolbar/ZoomControls';
import { SAMPLE_AGENT_FLOW } from './data/sampleAgentFlow';
import { decodeBoardFromHash } from './engine/shareUrl';
import { useBoardStore } from './store/useBoardStore';

export function App() {
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const shapeCount = useBoardStore((s) => Object.keys(s.shapes).length);
  const textCount = useBoardStore((s) => Object.keys(s.textNodes).length);
  const showHint = useBoardStore((s) => s.showHint);
  const dismissHint = useBoardStore((s) => s.dismissHint);
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);

  useEffect(() => {
    const importFromHash = async () => {
      const hash = window.location.hash;
      if (!hash.startsWith('#board=')) return;
      try {
        const decoded = await decodeBoardFromHash(hash);
        if (!decoded) return;
        loadBoard(decoded);
        zoomToFit(window.innerWidth, window.innerHeight);
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
        setShareToast('Loaded shared board from link — press Ctrl+Z to undo');
      } catch (err) {
        setShareToast(
          err instanceof Error ? err.message : 'Failed to decode shared board link.'
        );
      }
    };

    void importFromHash();
    window.addEventListener('hashchange', importFromHash);
    return () => window.removeEventListener('hashchange', importFromHash);
  }, [loadBoard, zoomToFit]);

  const isBoardEmpty = shapeCount === 0 && textCount === 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0d0f14] text-zinc-100">
      <WhiteboardCanvas onOpenShortcuts={() => setShortcutsOpen(true)} />

      {/* Subtle brand pill top-left */}
      <div className="pointer-events-none fixed top-3 left-3 z-20 hidden items-center gap-2 rounded-xl border border-white/10 bg-[#14171f]/80 px-3 py-1.5 backdrop-blur-md md:flex">
        <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_#818cf8]" />
        <span className="text-xs font-semibold tracking-tight text-zinc-100">
          AgentBoard
        </span>
      </div>

      <FloatingToolbar />
      <TopRightActions
        onOpenExport={() => setExportOpen(true)}
        onOpenShare={() => setShareOpen(true)}
      />
      <PropertiesPanel />
      <ZoomControls onOpenShortcuts={() => setShortcutsOpen(true)} />

      {shareToast && (
        <div
          data-testid="share-toast"
          className="pointer-events-auto fixed top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-emerald-400/35 bg-[#14171f]/95 px-3.5 py-2 text-xs text-emerald-200 shadow-xl backdrop-blur-md"
        >
          <span>{shareToast}</span>
          <button
            type="button"
            onClick={() => setShareToast(null)}
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-zinc-200"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {isBoardEmpty && showHint && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-[#14171f]/90 px-3.5 py-2 text-xs text-zinc-300 shadow-xl backdrop-blur-md">
          <span>
            Click anywhere to type, draw a shape around text to bind it, or
          </span>
          <button
            type="button"
            onClick={() => {
              loadBoard(SAMPLE_AGENT_FLOW);
              zoomToFit(window.innerWidth, window.innerHeight);
            }}
            className="inline-flex items-center gap-1 rounded-md bg-indigo-500/25 px-2 py-0.5 font-medium text-indigo-200 hover:bg-indigo-500/35"
          >
            <Sparkles size={12} />
            <span>Load Sample Flow</span>
          </button>
          <button
            type="button"
            onClick={dismissHint}
            aria-label="Dismiss hint"
            className="text-zinc-500 hover:text-zinc-300"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <SyncModal open={shareOpen} onClose={() => setShareOpen(false)} />
      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}

export default App;
