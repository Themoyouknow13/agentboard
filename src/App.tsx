import { useEffect, useState } from 'react';
import { Command, Sparkles, X } from 'lucide-react';
import { LegendPanel } from './components/Canvas/LegendPanel';
import { MiniMap } from './components/Canvas/MiniMap';
import { WhiteboardCanvas } from './components/Canvas/WhiteboardCanvas';
import { PropertiesPanel } from './components/Inspector/PropertiesPanel';
import { CommandPalette } from './components/Modals/CommandPalette';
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);

  const shapeCount = useBoardStore((s) => Object.keys(s.shapes).length);
  const edgeCount = useBoardStore((s) => Object.keys(s.edges).length);
  const textCount = useBoardStore((s) => Object.keys(s.textNodes).length);
  const boardTitle = useBoardStore((s) => s.boardTitle);
  const setBoardTitle = useBoardStore((s) => s.setBoardTitle);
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
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0d13] text-zinc-100">
      <WhiteboardCanvas
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onToggleLegend={() => setShowLegend((s) => !s)}
      />

      {/* Top-left workspace header pill */}
      <div className="glass-panel pointer-events-auto fixed top-3 left-3 z-20 hidden items-center gap-2 rounded-2xl px-3 py-1.5 md:flex">
        <span className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_10px_#818cf8]" />
        <span className="text-xs font-semibold tracking-tight text-zinc-100">
          AgentBoard
        </span>
        <span className="h-3.5 w-px bg-white/10" />
        {editingTitle ? (
          <input
            type="text"
            autoFocus
            value={boardTitle}
            onChange={(e) => setBoardTitle(e.target.value)}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' || e.key === 'Escape') {
                setEditingTitle(false);
              }
            }}
            className="w-36 rounded bg-[#0b0d13] px-1.5 py-0.5 text-[11px] text-zinc-100 outline-none ring-1 ring-indigo-400/60"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Click to rename board"
            className="max-w-[140px] truncate text-[11px] text-zinc-400 transition hover:text-zinc-200"
          >
            {boardTitle}
          </button>
        )}
        {shapeCount > 0 && (
          <span className="hidden rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 xl:inline">
            {shapeCount}n · {edgeCount}e
          </span>
        )}
        <button
          type="button"
          data-testid="command-palette-trigger"
          onClick={() => setPaletteOpen(true)}
          title="Command Palette (Ctrl/Cmd+K)"
          className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 transition hover:bg-white/10"
        >
          <Command size={10} />
          <span>K</span>
        </button>
      </div>

      <FloatingToolbar />
      <TopRightActions
        onOpenExport={() => setExportOpen(true)}
        onOpenShare={() => setShareOpen(true)}
      />
      <PropertiesPanel />
      <MiniMap />
      <LegendPanel open={showLegend} onClose={() => setShowLegend(false)} />
      <ZoomControls
        onOpenShortcuts={() => setShortcutsOpen(true)}
        showLegend={showLegend}
        onToggleLegend={() => setShowLegend((s) => !s)}
      />

      {shareToast && (
        <div
          data-testid="share-toast"
          className="glass-panel pointer-events-auto fixed top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border-emerald-400/35 px-3.5 py-2 text-xs text-emerald-200"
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
        <div className="glass-panel pointer-events-auto fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl px-3.5 py-2 text-xs text-zinc-300">
          <span>
            Click anywhere to type, press <kbd className="rounded bg-white/10 px-1 font-mono text-[10px]">⌘K</kbd> for quick nodes, or
          </span>
          <button
            type="button"
            onClick={() => {
              loadBoard(SAMPLE_AGENT_FLOW);
              setBoardTitle('Tool-Calling Agent + HITL');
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

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenExport={() => setExportOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onToggleLegend={() => setShowLegend((s) => !s)}
      />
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
