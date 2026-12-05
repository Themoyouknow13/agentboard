import {
  Bot,
  Box,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Play,
  ShieldCheck,
  StickyNote,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PRESET_ORDER,
  SEMANTIC_PRESETS,
  type PresetIconKey,
} from '../../constants/presets';
import { getOctagonCuts, getShapeSvgPath } from '../../engine/geometry';
import type { ShapeNode } from '../../types/board';

function PresetIcon({ icon, color }: { icon: PresetIconKey; color: string }) {
  const props = { size: 10, strokeWidth: 2.3, color };
  switch (icon) {
    case 'zap':
      return <Zap {...props} />;
    case 'bot':
      return <Bot {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    case 'git-branch':
      return <GitBranch {...props} />;
    case 'shield-check':
      return <ShieldCheck {...props} />;
    case 'file-text':
      return <FileText {...props} />;
    case 'database':
      return <Database {...props} />;
    case 'user-check':
      return <UserCheck {...props} />;
    case 'play':
      return <Play {...props} />;
    default:
      return <Box {...props} />;
  }
}

interface ShapeLayerProps {
  shapes: Record<string, ShapeNode>;
  selectedShapeIds: string[];
  hoveredShapeId: string | null;
}

export function ShapeLayer({
  shapes,
  selectedShapeIds,
  hoveredShapeId,
}: ShapeLayerProps) {
  const sorted = Object.values(shapes).sort((a, b) => a.zIndex - b.zIndex);
  const selectedSet = new Set(selectedShapeIds);

  return (
    <g>
      <defs>
        <filter id="node-shadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow
            dx="0"
            dy="8"
            stdDeviation="10"
            floodColor="#000000"
            floodOpacity="0.42"
          />
        </filter>
        {PRESET_ORDER.map((presetId) => {
          const p = SEMANTIC_PRESETS[presetId];
          return (
            <linearGradient
              key={presetId}
              id={`grad-${presetId}`}
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor={p.accent} stopOpacity="0.18" />
              <stop offset="100%" stopColor="#121520" stopOpacity="0.95" />
            </linearGradient>
          );
        })}
      </defs>

      {sorted.map((shape) => {
        const preset = SEMANTIC_PRESETS[shape.preset];
        const isGroup = shape.kind === 'group';
        const isSticky = shape.kind === 'sticky';
        const isArtifact = shape.kind === 'artifact';
        const isGate = shape.kind === 'gate';
        const stroke = shape.stroke || preset.stroke;
        const fill =
          shape.fill ||
          (isGroup
            ? 'rgba(99, 102, 241, 0.04)'
            : isSticky
              ? 'rgba(251, 191, 36, 0.11)'
              : `url(#grad-${shape.preset})`);
        const d = getShapeSvgPath(shape);
        const isSelected = selectedSet.has(shape.id);
        const isHovered = hoveredShapeId === shape.id;

        const badgeX =
          shape.kind === 'diamond'
            ? shape.x + shape.width / 2 - 34
            : shape.kind === 'pill'
              ? shape.x + 18
              : shape.kind === 'hexagon'
                ? shape.x + Math.min(shape.width * 0.18, shape.height * 0.42) + 4
                : isGate
                  ? shape.x + getOctagonCuts(shape).cutX + 4
                  : shape.x + 10;
        const badgeY = shape.kind === 'diamond' ? shape.y + 14 : shape.y + 8;

        const cornerFold =
          isSticky || isArtifact
            ? Math.min(18, shape.width * 0.2, shape.height * 0.25)
            : 0;

        const tier = shape.metadata?.tier;
        const customModel = shape.metadata?.model?.trim();
        const hasChip = Boolean(tier || customModel);

        const effectiveStroke = isSelected
          ? '#a5b4fc'
          : isHovered
            ? '#cbd5e1'
            : isSticky && !shape.stroke && shape.preset === 'default'
              ? '#f59e0b'
              : stroke;

        return (
          <g
            key={shape.id}
            data-shape-id={shape.id}
            data-shape-kind={shape.kind}
            data-shape-preset={shape.preset}
            filter={!isGroup ? 'url(#node-shadow)' : undefined}
          >
            {isSelected && (
              <path
                d={d}
                fill="none"
                stroke="#818cf8"
                strokeWidth={shape.strokeWidth + 6}
                strokeOpacity={0.22}
              />
            )}

            <path
              d={d}
              fill={fill}
              stroke={effectiveStroke}
              strokeWidth={isSelected ? shape.strokeWidth + 0.5 : shape.strokeWidth}
              strokeDasharray={isGroup ? '7 5' : undefined}
              style={{ transition: 'stroke 120ms ease' }}
            />

            {/* Subtle top inner specular highlight on standard rect/pill */}
            {(shape.kind === 'rect' || shape.kind === 'pill') && (
              <line
                x1={shape.x + (shape.kind === 'pill' ? shape.height / 2 : 12)}
                y1={shape.y + 1.5}
                x2={
                  shape.x +
                  shape.width -
                  (shape.kind === 'pill' ? shape.height / 2 : 12)
                }
                y2={shape.y + 1.5}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={1}
                className="pointer-events-none"
              />
            )}

            {/* Folded corner accent for sticky notes and artifacts */}
            {(isSticky || isArtifact) && cornerFold > 0 && (
              <path
                d={`M ${shape.x + shape.width - cornerFold} ${shape.y} L ${
                  shape.x + shape.width - cornerFold
                } ${shape.y + cornerFold} L ${shape.x + shape.width} ${
                  shape.y + cornerFold
                } Z`}
                fill="rgba(255, 255, 255, 0.14)"
                stroke={effectiveStroke}
                strokeWidth={1}
                strokeLinejoin="round"
                className="pointer-events-none"
              />
            )}

            {/* Semantic Preset Badge */}
            {shape.preset !== 'default' && !isGroup && (
              <foreignObject
                x={badgeX}
                y={badgeY}
                width={104}
                height={20}
                className="pointer-events-none overflow-visible"
              >
                <div
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider uppercase"
                  style={{
                    backgroundColor: preset.badgeBg,
                    color: preset.badgeText,
                    border: `1px solid ${stroke}66`,
                    lineHeight: 1.1,
                  }}
                >
                  <PresetIcon icon={preset.icon} color={preset.accent} />
                  <span>{preset.shortLabel}</span>
                </div>
              </foreignObject>
            )}

            {isSticky && shape.preset === 'default' && (
              <foreignObject
                x={shape.x + 10}
                y={shape.y + 8}
                width={74}
                height={20}
                className="pointer-events-none overflow-visible"
              >
                <div className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/18 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-amber-100 uppercase">
                  <StickyNote size={9} />
                  <span>NOTE</span>
                </div>
              </foreignObject>
            )}

            {/* Bottom-right Tier + Custom Model Chip */}
            {hasChip && !isGroup && (
              <foreignObject
                x={shape.x + 10}
                y={shape.y + shape.height - 21}
                width={Math.max(40, shape.width - 20)}
                height={19}
                className="pointer-events-none overflow-visible"
              >
                <div className="flex justify-end">
                  <div
                    data-testid="node-model-chip"
                    className="inline-flex max-w-full items-center gap-1 truncate rounded border border-white/15 bg-[#0b0d13]/92 px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-100"
                  >
                    <Cpu
                      size={9}
                      className={`shrink-0 ${
                        tier === 'strong'
                          ? 'text-amber-300'
                          : tier === 'cheap'
                            ? 'text-emerald-300'
                            : 'text-indigo-300'
                      }`}
                    />
                    {tier && (
                      <span
                        className={`font-semibold uppercase ${
                          tier === 'strong' ? 'text-amber-200' : 'text-emerald-200'
                        }`}
                      >
                        {tier}
                      </span>
                    )}
                    {tier && customModel && <span className="text-zinc-400">·</span>}
                    {customModel && <span className="truncate">{customModel}</span>}
                  </div>
                </div>
              </foreignObject>
            )}
          </g>
        );
      })}
    </g>
  );
}
