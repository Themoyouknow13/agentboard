import { getShapeSvgPath } from '../../engine/geometry';
import { computeBezierPath, computeOrthogonalPath, getPortNormal } from '../../engine/routing';
import type { AlignmentGuide } from '../../engine/snap';
import type {
  EdgeRouting,
  Point,
  PortSide,
  Rect,
  ShapeKind,
  ShapeNode,
} from '../../types/board';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface InteractionLayerProps {
  draftShape: (Rect & { kind: ShapeKind }) | null;
  candidateBindCount: number;
  freehandPoints: Point[];
  detectedFreehandKind: ShapeKind | null;
  marqueeRect: Rect | null;
  draftConnector: {
    start: Point;
    startPort: PortSide;
    current: Point;
    snappedPoint: Point | null;
    routing: EdgeRouting;
  } | null;
  singleSelectedShape: ShapeNode | null;
  guides: AlignmentGuide[];
}

export function getResizeHandles(shape: Rect): Array<{ handle: ResizeHandle; x: number; y: number; cursor: string }> {
  return [
    { handle: 'nw', x: shape.x, y: shape.y, cursor: 'nwse-resize' },
    { handle: 'ne', x: shape.x + shape.width, y: shape.y, cursor: 'nesw-resize' },
    { handle: 'se', x: shape.x + shape.width, y: shape.y + shape.height, cursor: 'nwse-resize' },
    { handle: 'sw', x: shape.x, y: shape.y + shape.height, cursor: 'nesw-resize' },
  ];
}

export function InteractionLayer({
  draftShape,
  candidateBindCount,
  freehandPoints,
  detectedFreehandKind,
  marqueeRect,
  draftConnector,
  singleSelectedShape,
  guides,
}: InteractionLayerProps) {
  let connectorD: string | null = null;
  if (draftConnector) {
    const end = draftConnector.snappedPoint ?? draftConnector.current;
    const startNormal = getPortNormal(draftConnector.startPort);
    const endNormal = {
      x: draftConnector.start.x - end.x,
      y: draftConnector.start.y - end.y,
    };
    const len = Math.hypot(endNormal.x, endNormal.y) || 1;
    const normEnd = { x: endNormal.x / len, y: endNormal.y / len };
    connectorD =
      draftConnector.routing === 'orthogonal'
        ? computeOrthogonalPath(draftConnector.start, startNormal, end, normEnd).d
        : computeBezierPath(draftConnector.start, startNormal, end, normEnd).d;
  }

  return (
    <g className="pointer-events-none">
      {/* Smart alignment guides */}
      {guides.map((g, idx) =>
        g.orientation === 'vertical' ? (
          <line
            key={`gv-${idx}`}
            x1={g.position}
            y1={g.start}
            x2={g.position}
            y2={g.end}
            stroke="#818cf8"
            strokeWidth={1}
            strokeDasharray="4 4"
            strokeOpacity={0.8}
          />
        ) : (
          <line
            key={`gh-${idx}`}
            x1={g.start}
            y1={g.position}
            x2={g.end}
            y2={g.position}
            stroke="#818cf8"
            strokeWidth={1}
            strokeDasharray="4 4"
            strokeOpacity={0.8}
          />
        )
      )}

      {/* Draft shape preview with live auto-bind indicator */}
      {draftShape && (
        <g>
          <path
            d={getShapeSvgPath(draftShape)}
            fill="rgba(99, 102, 241, 0.1)"
            stroke="#818cf8"
            strokeWidth={2}
            strokeDasharray={candidateBindCount > 0 ? undefined : '6 4'}
          />
          {candidateBindCount > 0 && (
            <g
              transform={`translate(${draftShape.x}, ${draftShape.y - 26})`}
            >
              <rect
                x={0}
                y={0}
                width={106}
                height={20}
                rx={6}
                fill="#312e81"
                stroke="#818cf8"
                strokeWidth={1}
              />
              <text
                x={53}
                y={13.5}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={600}
                fill="#e0e7ff"
              >
                Binds {candidateBindCount} text{candidateBindCount > 1 ? 's' : ''}
              </text>
            </g>
          )}
        </g>
      )}

      {/* Freehand-to-shape live trail */}
      {freehandPoints.length > 1 && (
        <g>
          <polyline
            points={freehandPoints.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="#a5b4fc"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="4 3"
          />
          {detectedFreehandKind && (
            <g
              transform={`translate(${freehandPoints[freehandPoints.length - 1].x + 10}, ${
                freehandPoints[freehandPoints.length - 1].y - 12
              })`}
            >
              <rect
                width={76}
                height={20}
                rx={5}
                fill="#1e1b4b"
                stroke="#818cf8"
                strokeWidth={1}
              />
              <text
                x={38}
                y={13.5}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#c7d2fe"
              >
                {detectedFreehandKind.toUpperCase()}
              </text>
            </g>
          )}
        </g>
      )}

      {/* Marquee selection rect */}
      {marqueeRect && (
        <rect
          x={marqueeRect.x}
          y={marqueeRect.y}
          width={marqueeRect.width}
          height={marqueeRect.height}
          fill="rgba(99, 102, 241, 0.1)"
          stroke="#818cf8"
          strokeWidth={1.25}
        />
      )}

      {/* Draft connector line */}
      {draftConnector && connectorD && (
        <g>
          <path
            d={connectorD}
            fill="none"
            stroke={draftConnector.snappedPoint ? '#34d399' : '#818cf8'}
            strokeWidth={2.2}
            strokeDasharray="5 4"
          />
          {draftConnector.snappedPoint && (
            <circle
              cx={draftConnector.snappedPoint.x}
              cy={draftConnector.snappedPoint.y}
              r={8}
              fill="rgba(52, 211, 153, 0.2)"
              stroke="#34d399"
              strokeWidth={2}
            />
          )}
        </g>
      )}

      {/* Single shape resize frame */}
      {singleSelectedShape && (
        <g>
          <rect
            x={singleSelectedShape.x - 1}
            y={singleSelectedShape.y - 1}
            width={singleSelectedShape.width + 2}
            height={singleSelectedShape.height + 2}
            fill="none"
            stroke="#818cf8"
            strokeWidth={1}
            strokeDasharray="4 3"
            strokeOpacity={0.65}
          />
          {getResizeHandles(singleSelectedShape).map((h) => (
            <rect
              key={h.handle}
              x={h.x - 4}
              y={h.y - 4}
              width={8}
              height={8}
              rx={2}
              fill="#0d0f14"
              stroke="#a5b4fc"
              strokeWidth={1.6}
            />
          ))}
        </g>
      )}
    </g>
  );
}
