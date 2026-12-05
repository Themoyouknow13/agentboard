import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'Tools',
    items: [
      ['V', 'Select & Move'],
      ['T', 'Text (or click empty space)'],
      ['R', 'Rectangle'],
      ['O', 'Rounded Pill'],
      ['D', 'Diamond (Router)'],
      ['H', 'Hexagon (Memory)'],
      ['E', 'Gate (Octagon)'],
      ['A', 'Artifact (Document)'],
      ['N', 'Sticky Note'],
      ['G', 'Group Frame'],
      ['F', 'Freehand to Shape'],
      ['C', 'Connect Shapes'],
    ],
  },
  {
    title: 'Navigation & Editing',
    items: [
      ['Ctrl/Cmd + K', 'Command Palette'],
      ['L', 'Toggle Diagram Legend'],
      ['Right-Click', 'Context Menu'],
      ['M', 'Toggle Mini-Map'],
      ['Space + Drag', 'Pan Canvas'],
      ['Mouse Wheel', 'Zoom at Cursor'],
      ['Double-click Shape', 'Edit Bound Text'],
      ['Double-click Edge', 'Edit Connector Label'],
      ['Ctrl/Cmd + Z / Shift+Z', 'Undo / Redo'],
      ['Ctrl/Cmd + C / V / D', 'Copy / Paste / Duplicate'],
      ['Backspace / Del', 'Delete Selection'],
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        className="glass-panel w-full max-w-xl rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-semibold text-zinc-100">
            Keyboard Shortcuts &amp; Tips
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                {group.title}
              </h3>
              <div className="space-y-1.5">
                {group.items.map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-zinc-300">{desc}</span>
                    <kbd className="shrink-0 rounded border border-white/15 bg-[#0b0d13] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
