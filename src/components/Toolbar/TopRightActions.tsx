import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Share2, Sparkles, Trash2 } from 'lucide-react';
import { AGENT_TEMPLATES } from '../../data/templates';
import { useBoardStore } from '../../store/useBoardStore';

interface TopRightActionsProps {
  onOpenExport: () => void;
  onOpenShare: () => void;
}

export function TopRightActions({ onOpenExport, onOpenShare }: TopRightActionsProps) {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadBoard = useBoardStore((s) => s.loadBoard);
  const clearBoard = useBoardStore((s) => s.clearBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);
  const setBoardTitle = useBoardStore((s) => s.setBoardTitle);

  useEffect(() => {
    if (!templatesOpen) return;
    const onDocDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setTemplatesOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDocDown);
    return () => window.removeEventListener('pointerdown', onDocDown);
  }, [templatesOpen]);

  const handleLoadTemplate = (templateId: string) => {
    const tpl = AGENT_TEMPLATES.find((t) => t.id === templateId) ?? AGENT_TEMPLATES[0];
    loadBoard(tpl.data);
    setBoardTitle(tpl.name);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    zoomToFit(w, h);
    setTemplatesOpen(false);
  };

  return (
    <div
      ref={menuRef}
      className="glass-panel pointer-events-auto fixed top-3 right-3 z-30 flex items-center gap-1.5 rounded-2xl px-2 py-1.5"
    >
      <div className="relative">
        <button
          type="button"
          data-testid="templates-btn"
          onClick={() => setTemplatesOpen((o) => !o)}
          className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/15"
        >
          <Sparkles size={13} />
          <span className="hidden sm:inline">Templates</span>
          <ChevronDown size={12} className="opacity-70" />
        </button>

        {templatesOpen && (
          <div
            data-testid="templates-menu"
            className="glass-panel absolute top-9 right-0 z-40 w-72 rounded-xl p-1.5"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
              AI Agent Architectures
            </div>
            {AGENT_TEMPLATES.map((tpl, idx) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={idx === 0 ? 'load-sample-btn' : `template-${tpl.id}`}
                onClick={() => handleLoadTemplate(tpl.id)}
                className="flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/8"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-100">
                    {tpl.name}
                  </span>
                  <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[9px] text-indigo-300">
                    {tpl.badge}
                  </span>
                </div>
                <span className="text-[11px] leading-snug text-zinc-400">
                  {tpl.description}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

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
        <span className="hidden md:inline">Export</span>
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
