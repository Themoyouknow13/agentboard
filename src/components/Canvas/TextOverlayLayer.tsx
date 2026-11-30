import { useEffect, useLayoutEffect, useRef } from 'react';
import type { TextNode, Viewport } from '../../types/board';

interface TextItemProps {
  node: TextNode;
  isEditing: boolean;
  isSelected: boolean;
  isCandidateBind: boolean;
  onChange: (text: string, width: number, height: number) => void;
  onCommit: () => void;
}

function TextNodeItem({
  node,
  isEditing,
  isSelected,
  isCandidateBind,
  onChange,
  onCommit,
}: TextItemProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [isEditing]);

  useLayoutEffect(() => {
    if (!isEditing || !mirrorRef.current) return;
    const rect = mirrorRef.current.getBoundingClientRect();
    // Measure natural unscaled size via scrollWidth / scrollHeight of mirror
    const nextW = Math.max(80, Math.min(440, mirrorRef.current.scrollWidth + 14));
    const nextH = Math.max(26, mirrorRef.current.scrollHeight + 4);
    if (
      rect.width >= 0 &&
      (Math.abs(nextW - node.width) > 2 || Math.abs(nextH - node.height) > 2)
    ) {
      onChange(node.text, nextW, nextH);
    }
  }, [isEditing, node.text, node.fontSize, node.width, node.height, onChange]);

  const commonStyle: React.CSSProperties = {
    fontSize: `${node.fontSize}px`,
    lineHeight: 1.4,
    textAlign: node.align,
    color: node.color || '#f4f4f5',
    fontWeight: 500,
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  };

  return (
    <div
      data-text-id={node.id}
      className="absolute"
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${Math.max(80, node.width)}px`,
        minHeight: `${Math.max(26, node.height)}px`,
        pointerEvents: isEditing ? 'auto' : 'none',
      }}
    >
      {isCandidateBind && (
        <div className="pointer-events-none -inset-1.5 absolute rounded-md border border-dashed border-indigo-400/90 bg-indigo-500/15" />
      )}
      {isSelected && !isEditing && !node.parentShapeId && (
        <div className="pointer-events-none -inset-1.5 absolute rounded-md border border-indigo-400/75 bg-indigo-500/5" />
      )}

      {isEditing ? (
        <div className="relative">
          <div
            ref={mirrorRef}
            aria-hidden
            className="invisible whitespace-pre-wrap break-words px-1 py-0.5"
            style={{
              ...commonStyle,
              minWidth: '80px',
              maxWidth: '440px',
              width: 'max-content',
            }}
          >
            {node.text ? `${node.text} ` : 'Type...'}
          </div>
          <textarea
            ref={textareaRef}
            value={node.text}
            placeholder="Type..."
            rows={1}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              const val = e.target.value;
              const mirror = mirrorRef.current;
              let nextW = node.width;
              let nextH = node.height;
              if (mirror) {
                mirror.textContent = val ? `${val} ` : 'Type...';
                nextW = Math.max(80, Math.min(440, mirror.scrollWidth + 14));
                nextH = Math.max(26, mirror.scrollHeight + 4);
              }
              onChange(val, nextW, nextH);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                e.preventDefault();
                onCommit();
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                onCommit();
              }
            }}
            onBlur={() => onCommit()}
            className="absolute inset-0 h-full w-full resize-none overflow-hidden rounded-md border border-indigo-400/80 bg-[#141720]/95 px-1 py-0.5 outline-none shadow-lg shadow-indigo-950/40 placeholder:text-zinc-500"
            style={commonStyle}
          />
        </div>
      ) : (
        <div
          className="whitespace-pre-wrap break-words px-1 py-0.5 select-none"
          style={commonStyle}
        >
          {node.text}
        </div>
      )}
    </div>
  );
}

interface TextOverlayLayerProps {
  viewport: Viewport;
  textNodes: Record<string, TextNode>;
  editingTextId: string | null;
  selectedTextIds: string[];
  candidateBindIds: string[];
  onUpdateText: (id: string, patch: Partial<TextNode>) => void;
  onCommitText: (id: string) => void;
}

export function TextOverlayLayer({
  viewport,
  textNodes,
  editingTextId,
  selectedTextIds,
  candidateBindIds,
  onUpdateText,
  onCommitText,
}: TextOverlayLayerProps) {
  const selectedSet = new Set(selectedTextIds);
  const candidateSet = new Set(candidateBindIds);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-visible"
      style={{
        transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
        transformOrigin: '0 0',
      }}
    >
      {Object.values(textNodes).map((node) => (
        <TextNodeItem
          key={node.id}
          node={node}
          isEditing={editingTextId === node.id}
          isSelected={selectedSet.has(node.id)}
          isCandidateBind={candidateSet.has(node.id)}
          onChange={(text, width, height) =>
            onUpdateText(node.id, { text, width, height })
          }
          onCommit={() => onCommitText(node.id)}
        />
      ))}
    </div>
  );
}
