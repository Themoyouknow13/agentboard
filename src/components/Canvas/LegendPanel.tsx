import {
  Bot,
  Box,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Group,
  Play,
  ShieldCheck,
  StickyNote,
  UserCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { FALLBACK_EDGE_STROKE, SEMANTIC_PRESETS } from '../../constants/presets';

interface LegendPanelProps {
  open: boolean;
  onClose: () => void;
}

const NODE_ITEMS = [
  {
    id: 'trigger',
    label: 'Trigger (Event / Schedule)',
    shape: 'Pill',
    color: SEMANTIC_PRESETS.trigger.stroke,
    icon: <Zap size={12} className="text-blue-300" />,
  },
  {
    id: 'agent',
    label: 'Agent / LLM',
    shape: 'Rect',
    color: SEMANTIC_PRESETS.agent.stroke,
    icon: <Bot size={12} className="text-indigo-300" />,
  },
  {
    id: 'tool',
    label: 'Tool / API',
    shape: 'Rect',
    color: SEMANTIC_PRESETS.tool.stroke,
    icon: <Wrench size={12} className="text-emerald-300" />,
  },
  {
    id: 'router',
    label: 'Router / Condition',
    shape: 'Diamond',
    color: SEMANTIC_PRESETS.router.stroke,
    icon: <GitBranch size={12} className="text-amber-300" />,
  },
  {
    id: 'gate',
    label: 'Gate (Budget / Check)',
    shape: 'Octagon',
    color: SEMANTIC_PRESETS.gate.stroke,
    icon: <ShieldCheck size={12} className="text-orange-300" />,
  },
  {
    id: 'artifact',
    label: 'Artifact (Brief / File)',
    shape: 'Folded Doc',
    color: SEMANTIC_PRESETS.artifact.stroke,
    icon: <FileText size={12} className="text-teal-300" />,
  },
  {
    id: 'memory',
    label: 'Memory / RAG',
    shape: 'Hexagon',
    color: SEMANTIC_PRESETS.memory.stroke,
    icon: <Database size={12} className="text-cyan-300" />,
  },
  {
    id: 'hitl',
    label: 'Human-in-the-Loop',
    shape: 'Rect',
    color: SEMANTIC_PRESETS.hitl.stroke,
    icon: <UserCheck size={12} className="text-rose-300" />,
  },
  {
    id: 'terminal',
    label: 'Start / End',
    shape: 'Pill',
    color: SEMANTIC_PRESETS.terminal.stroke,
    icon: <Play size={12} className="text-purple-300" />,
  },
  {
    id: 'sticky',
    label: 'Sticky Note',
    shape: 'Note Card',
    color: '#f59e0b',
    icon: <StickyNote size={12} className="text-amber-300" />,
  },
  {
    id: 'group',
    label: 'Group Frame',
    shape: 'Dashed Box',
    color: '#6366f1',
    icon: <Group size={12} className="text-indigo-300" />,
  },
  {
    id: 'default',
    label: 'Default Node',
    shape: 'Rect',
    color: SEMANTIC_PRESETS.default.stroke,
    icon: <Box size={12} className="text-slate-300" />,
  },
];

export function LegendPanel({ open, onClose }: LegendPanelProps) {
  if (!open) return null;

  return (
    <section
      role="region"
      aria-label="Diagram Legend"
      data-testid="legend-panel"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="glass-panel pointer-events-auto fixed right-3 bottom-14 z-30 max-h-[72vh] w-72 overflow-y-auto rounded-2xl p-3.5 text-zinc-100"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
        <h2 className="text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
          Diagram Legend
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close legend"
          className="rounded-md p-1 text-zinc-300 hover:bg-white/10 hover:text-white"
        >
          <X size={13} />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
            Node Kinds &amp; Roles
          </div>
          <div className="space-y-1">
            {NODE_ITEMS.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2 py-1 text-[11px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded border"
                    style={{
                      borderColor: `${item.color}88`,
                      backgroundColor: `${item.color}1e`,
                    }}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate font-medium text-zinc-100">
                    {item.label}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-zinc-300">
                  {item.shape}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-white/10 pt-2.5">
          <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
            Edges &amp; Tiers
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-200">Standard Transition</span>
              <svg width="56" height="12" aria-hidden="true">
                <line x1="2" y1="6" x2="48" y2="6" stroke="#94a3b8" strokeWidth="2" />
                <polygon points="46,2 54,6 46,10" fill="#94a3b8" />
              </svg>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-200">Animated Flow</span>
              <svg width="56" height="12" aria-hidden="true">
                <line
                  x1="2"
                  y1="6"
                  x2="48"
                  y2="6"
                  stroke="#818cf8"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <polygon points="46,2 54,6 46,10" fill="#818cf8" />
              </svg>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-red-200">Fallback (! Quota/Err)</span>
              <svg width="56" height="12" aria-hidden="true">
                <line
                  x1="2"
                  y1="6"
                  x2="48"
                  y2="6"
                  stroke={FALLBACK_EDGE_STROKE}
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <polygon points="46,2 54,6 46,10" fill={FALLBACK_EDGE_STROKE} />
              </svg>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-200">Retry Cap Badge</span>
              <span className="rounded border border-amber-500/70 bg-[#1f1810] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-100">
                max 3
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-200">Model Tiers</span>
              <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#0b0d13] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold">
                <Cpu size={9} className="text-emerald-300" />
                <span className="text-emerald-200">CHEAP</span>
                <span className="text-zinc-500">/</span>
                <span className="text-amber-200">STRONG</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
