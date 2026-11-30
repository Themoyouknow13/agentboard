import {
  Bot,
  Box,
  Database,
  GitBranch,
  Play,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { SEMANTIC_PRESETS, type PresetIconKey } from '../../constants/presets';
import { getShapeSvgPath } from '../../engine/geometry';
import type { ShapeNode } from '../../types/board';

function PresetIcon({ icon, color }: { icon: PresetIconKey; color: string }) {
  const props = { size: 10, strokeWidth: 2.3, color };
  switch (icon) {
    case 'bot':
      return <Bot {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    case 'git-branch':
      return <GitBranch {...props} />;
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
      {sorted.map((shape) => {
        const preset = SEMANTIC_PRESETS[shape.preset];
        const fill = shape.fill || preset.fill;
        const stroke = shape.stroke || preset.stroke;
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
                : shape.x + 10;
        const badgeY = shape.kind === 'diamond' ? shape.y + 16 : shape.y + 8;

        return (
          <g key={shape.id} data-shape-id={shape.id}>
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
              stroke={isSelected ? '#a5b4fc' : isHovered ? '#cbd5e1' : stroke}
              strokeWidth={isSelected ? shape.strokeWidth + 0.5 : shape.strokeWidth}
              style={{ transition: 'stroke 120ms ease' }}
            />
            {shape.preset !== 'default' && (
              <foreignObject
                x={badgeX}
                y={badgeY}
                width={96}
                height={20}
                className="pointer-events-none overflow-visible"
              >
                <div
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase"
                  style={{
                    backgroundColor: preset.badgeBg,
                    color: preset.badgeText,
                    border: `1px solid ${stroke}55`,
                    lineHeight: 1.1,
                  }}
                >
                  <PresetIcon icon={preset.icon} color={preset.accent} />
                  <span>{preset.shortLabel}</span>
                </div>
              </foreignObject>
            )}
          </g>
        );
      })}
    </g>
  );
}
