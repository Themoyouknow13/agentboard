import { ALL_PORTS, CARDINAL_PORTS, computeEdgeGeometry, getPortPosition } from '../../engine/routing';
import type { Edge, PortSide, ShapeNode } from '../../types/board';

interface EdgeLayerProps {
  shapes: Record<string, ShapeNode>;
  edges: Record<string, Edge>;
  selectedEdgeIds: string[];
  onSelectEdge: (edgeId: string, shiftKey: boolean) => void;
  onDoubleClickEdge: (edgeId: string) => void;
  onContextMenuEdge?: (edgeId: string, e: React.MouseEvent) => void;
}

export function EdgeLayer({
  shapes,
  edges,
  selectedEdgeIds,
  onSelectEdge,
  onDoubleClickEdge,
  onContextMenuEdge,
}: EdgeLayerProps) {
  const selectedEdgeSet = new Set(selectedEdgeIds);
  const edgeList = Object.values(edges);

  const colors = new Set<string>(['#94a3b8', '#818cf8', '#a5b4fc']);
  for (const edge of edgeList) {
    if (edge.stroke) colors.add(edge.stroke);
  }

  return (
    <g>
      <defs>
        {Array.from(colors).map((color) => {
          const safeId = `edge-arrow-${color.replace(/[^a-zA-Z0-9]/g, '')}`;
          return (
            <marker
              key={safeId}
              id={safeId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill={color} />
            </marker>
          );
        })}
      </defs>

      {edgeList.map((edge) => {
        const geom = computeEdgeGeometry(edge, shapes);
        if (!geom) return null;
        const isSelected = selectedEdgeSet.has(edge.id);
        const color = isSelected ? '#a5b4fc' : edge.stroke || '#94a3b8';
        const markerId = `edge-arrow-${color.replace(/[^a-zA-Z0-9]/g, '')}`;
        const label = edge.label.trim();
        const pillW = Math.max(48, label.length * 7.2 + 20);

        return (
          <g key={edge.id} data-edge-id={edge.id}>
            {/* Wide invisible hit target */}
            <path
              d={geom.d}
              fill="none"
              stroke="transparent"
              strokeWidth={16}
              style={{ cursor: 'pointer' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectEdge(edge.id, e.shiftKey);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDoubleClickEdge(edge.id);
              }}
              onContextMenu={(e) => {
                if (onContextMenuEdge) {
                  e.preventDefault();
                  e.stopPropagation();
                  onContextMenuEdge(edge.id, e);
                }
              }}
            />

            {isSelected && (
              <path
                d={geom.d}
                fill="none"
                stroke="#818cf8"
                strokeWidth={7}
                strokeOpacity={0.22}
                className="pointer-events-none"
              />
            )}

            <path
              d={geom.d}
              fill="none"
              stroke={color}
              strokeOpacity={edge.animated ? 0.35 : 1}
              strokeWidth={isSelected ? 2.4 : 2}
              strokeDasharray={edge.dashed ? '6 5' : undefined}
              markerEnd={`url(#${markerId})`}
              className="pointer-events-none"
            />

            {edge.animated && (
              <path
                d={geom.d}
                fill="none"
                stroke={isSelected ? '#c7d2fe' : edge.stroke || '#818cf8'}
                strokeWidth={2.4}
                strokeDasharray="8 10"
                strokeLinecap="round"
                className="pointer-events-none edge-flow-animated"
              />
            )}

            {label && (
              <g
                transform={`translate(${geom.labelPoint.x}, ${geom.labelPoint.y})`}
                style={{ cursor: 'pointer' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id, e.shiftKey);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onDoubleClickEdge(edge.id);
                }}
              >
                <rect
                  x={-pillW / 2}
                  y={-11.5}
                  width={pillW}
                  height={23}
                  rx={7}
                  fill="#121520"
                  stroke={isSelected ? '#a5b4fc' : color}
                  strokeOpacity={isSelected ? 0.95 : 0.48}
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={500}
                  fill="#e4e4e7"
                >
                  {label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface PortOverlayProps {
  shapes: Record<string, ShapeNode>;
  hoveredShapeId: string | null;
  selectedShapeIds: string[];
  showAllPorts: boolean;
  onStartConnectFromPort: (shapeId: string, port: PortSide, e: React.PointerEvent) => void;
}

export function PortOverlay({
  shapes,
  hoveredShapeId,
  selectedShapeIds,
  showAllPorts,
  onStartConnectFromPort,
}: PortOverlayProps) {
  const portShapeIds = new Set<string>();
  if (showAllPorts) {
    Object.keys(shapes).forEach((id) => portShapeIds.add(id));
  } else {
    if (hoveredShapeId && shapes[hoveredShapeId]) {
      portShapeIds.add(hoveredShapeId);
    }
    if (selectedShapeIds.length === 1 && shapes[selectedShapeIds[0]]) {
      portShapeIds.add(selectedShapeIds[0]);
    }
  }

  return (
    <g>
      {Array.from(portShapeIds).map((shapeId) => {
        const shape = shapes[shapeId];
        if (!shape || shape.kind === 'group') return null;
        const isSingleSelected =
          selectedShapeIds.length === 1 && selectedShapeIds[0] === shapeId;
        const portsToShow = isSingleSelected ? CARDINAL_PORTS : ALL_PORTS;

        return (
          <g key={`ports-${shapeId}`}>
            {portsToShow.map((port) => {
              const pt = getPortPosition(shape, port);
              const isCardinal = CARDINAL_PORTS.includes(port);
              return (
                <g
                  key={port}
                  data-port={port}
                  data-port-shape={shapeId}
                  className="group"
                  style={{ cursor: 'crosshair' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStartConnectFromPort(shapeId, port, e);
                  }}
                >
                  <circle cx={pt.x} cy={pt.y} r={11} fill="transparent" />
                  {isCardinal && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={8}
                      fill="rgba(129, 140, 248, 0.14)"
                      className="pointer-events-none"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isCardinal ? 5.2 : 3.5}
                    fill={isCardinal ? '#1e1b4b' : '#181c28'}
                    stroke={isCardinal ? '#818cf8' : '#64748b'}
                    strokeWidth={isCardinal ? 2 : 1.5}
                  />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
