import { useEffect, useRef, useState } from 'react';
import { computeEdgeGeometry } from '../../engine/routing';
import { worldToScreen } from '../../engine/geometry';
import type { Edge, ShapeNode, Viewport } from '../../types/board';

interface EdgeLabelEditorProps {
  edge: Edge;
  shapes: Record<string, ShapeNode>;
  viewport: Viewport;
  onCommit: (label: string) => void;
  onCancel: () => void;
}

export function EdgeLabelEditor({
  edge,
  shapes,
  viewport,
  onCommit,
  onCancel,
}: EdgeLabelEditorProps) {
  const [value, setValue] = useState(edge.label);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const geom = computeEdgeGeometry(edge, shapes);
  if (!geom) return null;
  const screen = worldToScreen(geom.labelPoint, viewport);

  return (
    <div
      className="pointer-events-auto fixed z-40 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${screen.x}px`, top: `${screen.y}px` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder="Edge label (e.g. Tool Call)..."
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            onCommit(value);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        onBlur={() => onCommit(value)}
        className="w-48 rounded-lg border border-indigo-400/80 bg-[#141720] px-2.5 py-1 text-center text-xs font-medium text-zinc-100 shadow-xl shadow-black/60 outline-none placeholder:text-zinc-500"
      />
    </div>
  );
}
