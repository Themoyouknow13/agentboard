import { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpToLine,
  ChevronDown,
  ChevronRight,
  Circle,
  Diamond,
  FileText,
  GitCommitHorizontal,
  Group,
  Hexagon,
  ShieldCheck,
  Sparkles,
  Spline,
  Square,
  StickyNote,
  Trash2,
  Unlink,
} from 'lucide-react';
import { PRESET_ORDER, SEMANTIC_PRESETS, STROKE_PALETTE } from '../../constants/presets';
import { useBoardStore } from '../../store/useBoardStore';
import type { ModelTier, ShapeKind } from '../../types/board';

const SHAPE_KINDS: Array<{ kind: ShapeKind; label: string; icon: React.ReactNode }> = [
  { kind: 'rect', label: 'Rect', icon: <Square size={13} /> },
  { kind: 'pill', label: 'Pill', icon: <Circle size={13} /> },
  { kind: 'diamond', label: 'Diamond', icon: <Diamond size={13} /> },
  { kind: 'hexagon', label: 'Hex', icon: <Hexagon size={13} /> },
  { kind: 'gate', label: 'Gate', icon: <ShieldCheck size={13} /> },
  { kind: 'artifact', label: 'Artifact', icon: <FileText size={13} /> },
  { kind: 'sticky', label: 'Sticky', icon: <StickyNote size={13} /> },
  { kind: 'group', label: 'Group', icon: <Group size={13} /> },
];

export function PropertiesPanel() {
  const [metadataOpen, setMetadataOpen] = useState(true);

  const selectedIds = useBoardStore((s) => s.selectedIds);
  const shapes = useBoardStore((s) => s.shapes);
  const edges = useBoardStore((s) => s.edges);
  const textNodes = useBoardStore((s) => s.textNodes);

  const applyPreset = useBoardStore((s) => s.applyPreset);
  const updateShape = useBoardStore((s) => s.updateShape);
  const centerShapeText = useBoardStore((s) => s.centerShapeText);
  const unbindShapeText = useBoardStore((s) => s.unbindShapeText);
  const bringToFront = useBoardStore((s) => s.bringToFront);
  const sendToBack = useBoardStore((s) => s.sendToBack);
  const updateEdge = useBoardStore((s) => s.updateEdge);
  const reverseEdge = useBoardStore((s) => s.reverseEdge);
  const updateTextNode = useBoardStore((s) => s.updateTextNode);
  const pushHistorySnapshot = useBoardStore((s) => s.pushHistorySnapshot);
  const deleteSelection = useBoardStore((s) => s.deleteSelection);

  const selShapes = selectedIds.shapes.map((id) => shapes[id]).filter(Boolean);
  const selEdges = selectedIds.edges.map((id) => edges[id]).filter(Boolean);
  const selTexts = selectedIds.textNodes.map((id) => textNodes[id]).filter(Boolean);

  if (selShapes.length === 0 && selEdges.length === 0 && selTexts.length === 0) {
    return null;
  }

  const primaryShape = selShapes.length === 1 ? selShapes[0] : null;
  const primaryEdge = selEdges.length === 1 ? selEdges[0] : null;
  const primaryText = selTexts.length === 1 ? selTexts[0] : null;

  return (
    <aside
      data-testid="properties-panel"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="glass-panel pointer-events-auto fixed top-16 left-3 z-30 max-h-[calc(100vh-10rem)] w-64 overflow-y-auto rounded-2xl p-3"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          {selShapes.length > 0
            ? selShapes.length === 1
              ? 'Node Properties'
              : `${selShapes.length} Nodes`
            : selEdges.length > 0
              ? selEdges.length === 1
                ? 'Connector'
                : `${selEdges.length} Connectors`
              : selTexts.length === 1
                ? 'Text Properties'
                : `${selTexts.length} Text Nodes`}
        </span>
        <button
          type="button"
          onClick={deleteSelection}
          aria-label="Delete selection"
          title="Delete selection (Del)"
          className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-300 hover:bg-rose-500/15 hover:text-rose-300"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* SHAPE INSPECTOR */}
      {selShapes.length > 0 && (
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              AI Agent Preset
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_ORDER.map((presetId) => {
                const preset = SEMANTIC_PRESETS[presetId];
                const isActive = selShapes.every((s) => s.preset === presetId);
                return (
                  <button
                    key={presetId}
                    type="button"
                    data-preset={presetId}
                    onClick={() =>
                      applyPreset(
                        selShapes.map((s) => s.id),
                        presetId
                      )
                    }
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                      isActive
                        ? 'border-indigo-400/70 bg-indigo-500/15 text-zinc-100'
                        : 'border-white/8 bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/5'
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: preset.accent }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Shape
            </div>
            <div className="grid grid-cols-4 gap-1">
              {SHAPE_KINDS.map((item) => {
                const active = selShapes.every((s) => s.kind === item.kind);
                return (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => {
                      pushHistorySnapshot();
                      selShapes.forEach((s) =>
                        updateShape(s.id, { kind: item.kind }, false)
                      );
                    }}
                    className={`flex flex-col items-center gap-0.5 rounded-lg border py-1.5 text-[10px] transition ${
                      active
                        ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                        : 'border-white/8 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Border Color
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STROKE_PALETTE.map((color) => {
                const active = selShapes.every(
                  (s) => (s.stroke || SEMANTIC_PRESETS[s.preset].stroke) === color
                );
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Set border color ${color}`}
                    onClick={() => {
                      pushHistorySnapshot();
                      selShapes.forEach((s) =>
                        updateShape(s.id, { stroke: color }, false)
                      );
                    }}
                    className={`h-5 w-5 rounded-full border transition ${
                      active ? 'scale-110 border-white ring-2 ring-white/25' : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
            </div>
          </div>

          {primaryShape && primaryShape.childTextIds.length > 0 && (
            <div className="flex gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => centerShapeText(primaryShape.id)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10"
              >
                <AlignCenter size={12} />
                <span>Center Text</span>
              </button>
              <button
                type="button"
                onClick={() => unbindShapeText(primaryShape.id)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
              >
                <Unlink size={12} />
                <span>Unbind</span>
              </button>
            </div>
          )}

          {primaryShape && (
            <div className="flex gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => bringToFront(primaryShape.id)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
              >
                <ArrowUpToLine size={12} />
                <span>Front</span>
              </button>
              <button
                type="button"
                onClick={() => sendToBack(primaryShape.id)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
              >
                <ArrowDownToLine size={12} />
                <span>Back</span>
              </button>
            </div>
          )}

          {primaryShape && (
            <div className="border-t border-white/10 pt-2.5">
              <button
                type="button"
                aria-expanded={metadataOpen}
                onClick={() => setMetadataOpen((o) => !o)}
                className="flex w-full items-center justify-between text-[11px] font-medium text-zinc-200 hover:text-white"
              >
                <span>Agent Metadata</span>
                {metadataOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>

              {metadataOpen && (
                <div className="mt-2.5 space-y-2.5">
                  <div>
                    <div className="mb-1 text-[10px] font-medium text-zinc-300">
                      Model Tier
                    </div>
                    <div className="grid grid-cols-3 gap-1" role="group" aria-label="Model tier">
                      {(
                        [
                          [undefined, 'None'],
                          ['cheap', 'Cheap'],
                          ['strong', 'Strong'],
                        ] as Array<[ModelTier | undefined, string]>
                      ).map(([tierVal, label]) => {
                        const isActive = primaryShape.metadata?.tier === tierVal;
                        return (
                          <button
                            key={label}
                            type="button"
                            data-tier={tierVal ?? 'none'}
                            aria-pressed={isActive}
                            onClick={() => {
                              pushHistorySnapshot();
                              const nextMeta = { ...primaryShape.metadata };
                              if (tierVal) {
                                nextMeta.tier = tierVal;
                              } else {
                                delete nextMeta.tier;
                              }
                              updateShape(primaryShape.id, { metadata: nextMeta }, false);
                            }}
                            className={`rounded-md border py-1 text-[11px] font-medium transition ${
                              isActive
                                ? tierVal === 'strong'
                                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                                  : tierVal === 'cheap'
                                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100'
                                    : 'border-indigo-400/70 bg-indigo-500/20 text-indigo-100'
                                : 'border-white/10 text-zinc-300 hover:bg-white/5'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="custom-model-input"
                      className="mb-1 block text-[10px] font-medium text-zinc-300"
                    >
                      Custom model (optional)
                    </label>
                    <input
                      id="custom-model-input"
                      type="text"
                      value={primaryShape.metadata?.model ?? ''}
                      placeholder="e.g. my-custom-model"
                      onChange={(e) =>
                        updateShape(
                          primaryShape.id,
                          {
                            metadata: {
                              ...primaryShape.metadata,
                              model: e.target.value,
                            },
                          },
                          false
                        )
                      }
                      className="w-full rounded-md border border-white/12 bg-[#0b0d13] px-2 py-1 text-xs text-zinc-100 outline-none focus:border-indigo-400/70"
                    />
                    {primaryShape.metadata?.modelLegacy && (
                      <div className="mt-1 font-mono text-[10px] text-zinc-400">
                        Legacy tag: {primaryShape.metadata.modelLegacy}
                      </div>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="role-notes-input"
                      className="mb-1 block text-[10px] font-medium text-zinc-300"
                    >
                      Notes / Role Spec
                    </label>
                    <textarea
                      id="role-notes-input"
                      rows={2}
                      value={primaryShape.metadata?.description ?? ''}
                      placeholder="Schedule, event, or role contract..."
                      onChange={(e) =>
                        updateShape(
                          primaryShape.id,
                          {
                            metadata: {
                              ...primaryShape.metadata,
                              description: e.target.value,
                            },
                          },
                          false
                        )
                      }
                      className="w-full resize-none rounded-md border border-white/12 bg-[#0b0d13] px-2 py-1 text-xs text-zinc-100 outline-none focus:border-indigo-400/70"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EDGE INSPECTOR */}
      {selEdges.length > 0 && selShapes.length === 0 && (
        <div className="space-y-3.5">
          {primaryEdge && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Transition Label
              </label>
              <input
                type="text"
                value={primaryEdge.label}
                placeholder="e.g. Tool Call"
                onChange={(e) =>
                  updateEdge(primaryEdge.id, { label: e.target.value }, false)
                }
                className="w-full rounded-lg border border-white/10 bg-[#0d0f14] px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-indigo-400/70"
              />
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Routing
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-routing="bezier"
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { routing: 'bezier' }, false)
                  );
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium ${
                  selEdges.every((e) => e.routing === 'bezier')
                    ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                <Spline size={13} />
                <span>Bezier</span>
              </button>
              <button
                type="button"
                data-routing="orthogonal"
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { routing: 'orthogonal' }, false)
                  );
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium ${
                  selEdges.every((e) => e.routing === 'orthogonal')
                    ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                <GitCommitHorizontal size={13} />
                <span>Elbow</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Line Style &amp; Flow
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { dashed: false }, false)
                  );
                }}
                className={`rounded-lg border py-1 text-[11px] font-medium ${
                  selEdges.every((e) => !e.dashed)
                    ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                Solid
              </button>
              <button
                type="button"
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { dashed: true }, false)
                  );
                }}
                className={`rounded-lg border py-1 text-[11px] font-medium ${
                  selEdges.every((e) => Boolean(e.dashed))
                    ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                Dashed
              </button>
              <button
                type="button"
                data-testid="toggle-edge-animated"
                onClick={() => {
                  pushHistorySnapshot();
                  const nextAnim = !selEdges.every((e) => Boolean(e.animated));
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { animated: nextAnim }, false)
                  );
                }}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1 text-[11px] font-medium ${
                  selEdges.every((e) => Boolean(e.animated))
                    ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                <Sparkles size={11} />
                <span>Flow</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-300">
              Edge Style
            </div>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Edge style">
              <button
                type="button"
                data-edge-style="default"
                aria-pressed={selEdges.every((e) => (e.style ?? 'default') === 'default')}
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { style: 'default' }, false)
                  );
                }}
                className={`rounded-lg border py-1 text-[11px] font-medium ${
                  selEdges.every((e) => (e.style ?? 'default') === 'default')
                    ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-100'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                Default
              </button>
              <button
                type="button"
                data-edge-style="fallback"
                aria-pressed={selEdges.every((e) => e.style === 'fallback')}
                onClick={() => {
                  pushHistorySnapshot();
                  selEdges.forEach((e) =>
                    updateEdge(e.id, { style: 'fallback' }, false)
                  );
                }}
                className={`rounded-lg border py-1 text-[11px] font-medium ${
                  selEdges.every((e) => e.style === 'fallback')
                    ? 'border-red-400/80 bg-red-500/20 text-red-100'
                    : 'border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                ! Fallback
              </button>
            </div>
          </div>

          {primaryEdge && (
            <div>
              <label
                htmlFor="edge-max-retries-input"
                className="mb-1 block text-[11px] font-medium text-zinc-300"
              >
                Max Retries (optional)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="edge-max-retries-input"
                  data-testid="edge-max-retries-input"
                  type="number"
                  min={1}
                  max={99}
                  value={primaryEdge.maxRetries ?? ''}
                  placeholder="None"
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    const num = val ? Math.max(1, Math.min(99, parseInt(val, 10))) : undefined;
                    updateEdge(
                      primaryEdge.id,
                      { maxRetries: Number.isFinite(num) ? num : undefined },
                      false
                    );
                  }}
                  className="flex-1 rounded-lg border border-white/12 bg-[#0b0d13] px-2.5 py-1 text-xs text-zinc-100 outline-none focus:border-indigo-400/70"
                />
                {primaryEdge.maxRetries !== undefined && (
                  <button
                    type="button"
                    aria-label="Clear max retries"
                    onClick={() =>
                      updateEdge(primaryEdge.id, { maxRetries: undefined }, true)
                    }
                    className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Color
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STROKE_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Set connector color ${color}`}
                  onClick={() => {
                    pushHistorySnapshot();
                    selEdges.forEach((e) =>
                      updateEdge(e.id, { stroke: color }, false)
                    );
                  }}
                  className="h-5 w-5 rounded-full border border-white/20 hover:scale-105"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {primaryEdge && (
            <button
              type="button"
              onClick={() => reverseEdge(primaryEdge.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10"
            >
              <ArrowLeftRight size={13} />
              <span>Reverse Direction</span>
            </button>
          )}
        </div>
      )}

      {/* TEXT INSPECTOR */}
      {selTexts.length > 0 && selShapes.length === 0 && selEdges.length === 0 && (
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Font Size
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[13, 15, 18, 22].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    pushHistorySnapshot();
                    selTexts.forEach((t) =>
                      updateTextNode(t.id, { fontSize: size })
                    );
                  }}
                  className={`rounded-lg border py-1 text-[11px] font-medium ${
                    primaryText?.fontSize === size
                      ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/10 text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Alignment
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  ['left', <AlignLeft key="l" size={13} />],
                  ['center', <AlignCenter key="c" size={13} />],
                  ['right', <AlignRight key="r" size={13} />],
                ] as const
              ).map(([align, icon]) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => {
                    pushHistorySnapshot();
                    selTexts.forEach((t) => updateTextNode(t.id, { align }));
                  }}
                  className={`flex items-center justify-center rounded-lg border py-1.5 ${
                    primaryText?.align === align
                      ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-200'
                      : 'border-white/10 text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
