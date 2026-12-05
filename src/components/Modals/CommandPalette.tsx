import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Database,
  Download,
  FileText,
  GitBranch,
  Group,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Play,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { AGENT_TEMPLATES } from '../../data/templates';
import { screenToWorld } from '../../engine/geometry';
import { useBoardStore } from '../../store/useBoardStore';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenExport: () => void;
  onOpenShare: () => void;
  onToggleLegend: () => void;
}

interface CommandItem {
  id: string;
  group: 'Insert Node' | 'Templates' | 'Actions';
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenExport,
  onOpenShare,
  onToggleLegend,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const viewport = useBoardStore((s) => s.viewport);
  const insertQuickNode = useBoardStore((s) => s.insertQuickNode);
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const zoomToFit = useBoardStore((s) => s.zoomToFit);
  const applyAutoLayout = useBoardStore((s) => s.applyAutoLayout);
  const toggleMiniMap = useBoardStore((s) => s.toggleMiniMap);
  const toggleSnapToGrid = useBoardStore((s) => s.toggleSnapToGrid);
  const clearBoard = useBoardStore((s) => s.clearBoard);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const center = screenToWorld({ x: w / 2, y: h / 2 }, viewport);

    const insertItems: CommandItem[] = [
      {
        id: 'ins-trigger',
        group: 'Insert Node',
        label: 'Insert Trigger / Event',
        hint: 'Blue Pill',
        icon: <Zap size={14} className="text-blue-400" />,
        run: () => insertQuickNode('trigger', 'pill', center, 'Inbound Event'),
      },
      {
        id: 'ins-agent',
        group: 'Insert Node',
        label: 'Insert Agent / LLM Node',
        hint: 'Indigo Rect',
        icon: <Bot size={14} className="text-indigo-400" />,
        run: () => insertQuickNode('agent', 'rect', center, 'Planner Agent'),
      },
      {
        id: 'ins-tool',
        group: 'Insert Node',
        label: 'Insert Tool / API Node',
        hint: 'Emerald Rect',
        icon: <Wrench size={14} className="text-emerald-400" />,
        run: () => insertQuickNode('tool', 'rect', center, 'API Tool'),
      },
      {
        id: 'ins-router',
        group: 'Insert Node',
        label: 'Insert Router / Condition',
        hint: 'Amber Diamond',
        icon: <GitBranch size={14} className="text-amber-400" />,
        run: () => insertQuickNode('router', 'diamond', center, 'Route?'),
      },
      {
        id: 'ins-gate',
        group: 'Insert Node',
        label: 'Insert Gate / Check',
        hint: 'Octagon (E)',
        icon: <ShieldCheck size={14} className="text-orange-400" />,
        run: () => insertQuickNode('gate', 'gate', center, 'QA Gate'),
      },
      {
        id: 'ins-artifact',
        group: 'Insert Node',
        label: 'Insert Artifact / File',
        hint: 'Doc (A)',
        icon: <FileText size={14} className="text-teal-400" />,
        run: () => insertQuickNode('artifact', 'artifact', center, 'Brief.md'),
      },
      {
        id: 'ins-memory',
        group: 'Insert Node',
        label: 'Insert Memory / RAG Store',
        hint: 'Cyan Hexagon',
        icon: <Database size={14} className="text-cyan-400" />,
        run: () => insertQuickNode('memory', 'hexagon', center, 'Vector Memory'),
      },
      {
        id: 'ins-hitl',
        group: 'Insert Node',
        label: 'Insert Human-in-the-Loop Gate',
        hint: 'Rose Rect',
        icon: <UserCheck size={14} className="text-rose-400" />,
        run: () => insertQuickNode('hitl', 'rect', center, 'Human Review'),
      },
      {
        id: 'ins-terminal',
        group: 'Insert Node',
        label: 'Insert Start / End Terminal',
        hint: 'Purple Pill',
        icon: <Play size={14} className="text-purple-400" />,
        run: () => insertQuickNode('terminal', 'pill', center, 'Start'),
      },
      {
        id: 'ins-sticky',
        group: 'Insert Node',
        label: 'Insert Sticky Note',
        hint: 'Shortcut N',
        icon: <StickyNote size={14} className="text-amber-300" />,
        run: () => insertQuickNode('default', 'sticky', center, 'Note...'),
      },
      {
        id: 'ins-group',
        group: 'Insert Node',
        label: 'Insert Group Frame',
        hint: 'Shortcut G',
        icon: <Group size={14} className="text-indigo-300" />,
        run: () => insertQuickNode('default', 'group', center, 'Agent Stage'),
      },
    ];

    const templateItems: CommandItem[] = AGENT_TEMPLATES.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      group: 'Templates',
      label: `Load Template: ${tpl.name}`,
      hint: tpl.badge,
      icon: <Sparkles size={14} className="text-indigo-300" />,
      run: () => {
        loadBoard(tpl.data);
        zoomToFit(w, h);
      },
    }));

    const actionItems: CommandItem[] = [
      {
        id: 'act-layout-td',
        group: 'Actions',
        label: 'Auto-Layout Flowchart (Top-Down)',
        hint: 'Tidy DAG',
        icon: <LayoutGrid size={14} className="text-emerald-300" />,
        run: () => {
          applyAutoLayout('TD');
          zoomToFit(w, h);
        },
      },
      {
        id: 'act-layout-lr',
        group: 'Actions',
        label: 'Auto-Layout Flowchart (Left-Right)',
        hint: 'Horizontal',
        icon: <LayoutGrid size={14} className="text-cyan-300" />,
        run: () => {
          applyAutoLayout('LR');
          zoomToFit(w, h);
        },
      },
      {
        id: 'act-fit',
        group: 'Actions',
        label: 'Zoom to Fit All Nodes',
        icon: <Maximize2 size={14} className="text-zinc-300" />,
        run: () => zoomToFit(w, h),
      },
      {
        id: 'act-legend',
        group: 'Actions',
        label: 'Toggle Diagram Legend',
        hint: 'L',
        icon: <BookOpen size={14} className="text-indigo-300" />,
        run: () => onToggleLegend(),
      },
      {
        id: 'act-minimap',
        group: 'Actions',
        label: 'Toggle Mini-Map',
        hint: 'M',
        icon: <MapIcon size={14} className="text-zinc-300" />,
        run: () => toggleMiniMap(),
      },
      {
        id: 'act-grid',
        group: 'Actions',
        label: 'Toggle Snap to Grid',
        icon: <LayoutGrid size={14} className="text-zinc-300" />,
        run: () => toggleSnapToGrid(),
      },
      {
        id: 'act-share',
        group: 'Actions',
        label: 'Open Share & Cloud Sync',
        icon: <Share2 size={14} className="text-emerald-400" />,
        run: () => onOpenShare(),
      },
      {
        id: 'act-export',
        group: 'Actions',
        label: 'Open Export / Import (Mermaid, JSON, SVG, PNG)',
        icon: <Download size={14} className="text-indigo-400" />,
        run: () => onOpenExport(),
      },
      {
        id: 'act-clear',
        group: 'Actions',
        label: 'Clear Canvas',
        icon: <Trash2 size={14} className="text-rose-400" />,
        run: () => clearBoard(),
      },
    ];

    return [...insertItems, ...templateItems, ...actionItems];
  }, [
    viewport,
    insertQuickNode,
    loadBoard,
    zoomToFit,
    applyAutoLayout,
    toggleMiniMap,
    toggleSnapToGrid,
    onOpenShare,
    onOpenExport,
    onToggleLegend,
    clearBoard,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const runSelected = (item?: CommandItem) => {
    const target = item ?? filtered[activeIndex];
    if (!target) return;
    target.run();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex((i) =>
            filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
          );
        } else if (e.key === 'Enter') {
          e.preventDefault();
          runSelected();
        }
      }}
    >
      <div
        className="glass-panel w-full max-w-lg overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search size={15} className="text-zinc-400" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Insert agent node, load template, or run action..."
            className="flex-1 bg-transparent text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
          />
          <kbd className="rounded border border-white/15 bg-[#0b0d13] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">
              No matching commands
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-command-id={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runSelected(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition ${
                    active
                      ? 'bg-indigo-500/20 text-zinc-100'
                      : 'text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/5">
                      {item.icon}
                    </span>
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.hint && (
                      <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {item.hint}
                      </span>
                    )}
                    <span className="text-[10px] text-zinc-500">{item.group}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
