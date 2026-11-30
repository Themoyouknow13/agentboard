import { useRef } from 'react';
import { SEMANTIC_PRESETS } from '../../constants/presets';
import { getCombinedBounds } from '../../engine/geometry';
import { computeEdgeGeometry } from '../../engine/routing';
import { useBoardStore } from '../../store/useBoardStore';
import type { Point } from '../../types/board';

export function MiniMap() {
  const shapes = useBoardStore((s) => s.shapes);
  const textNodes = useBoardStore((s) => s.textNodes);
  const edges = useBoardStore((s) => s.edges);
  const viewport = useBoardStore((s) => s.viewport);
  const showMiniMap = useBoardStore((s) => s.showMiniMap);
  const setViewport = useBoardStore((s) => s.setViewport);

  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const shapeList = Object.values(shapes);
  if (!showMiniMap || (shapeList.length === 0 && Object.keys(textNodes).length === 0)) {
    return null;
  }

  const mapW = 168;
  const mapH = 112;

  const contentBounds = getCombinedBounds([
    ...shapeList,
    ...Object.values(textNodes),
  ]) ?? { x: 0, y: 0, width: 800, height: 600 };

  const screenW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const screenH = typeof window !== 'undefined' ? window.innerHeight : 800;

  const viewWorldX = -viewport.x / viewport.zoom;
  const viewWorldY = -viewport.y / viewport.zoom;
  const viewWorldW = screenW / viewport.zoom;
  const viewWorldH = screenH / viewport.zoom;

  const worldBounds = getCombinedBounds([
    contentBounds,
    { x: viewWorldX, y: viewWorldY, width: viewWorldW, height: viewWorldH },
  ])!;

  const pad = 120;
  const minX = worldBounds.x - pad;
  const minY = worldBounds.y - pad;
  const spanW = Math.max(400, worldBounds.width + pad * 2);
  const spanH = Math.max(300, worldBounds.height + pad * 2);

  const scale = Math.min(mapW / spanW, mapH / spanH);
  const offsetX = (mapW - spanW * scale) / 2;
  const offsetY = (mapH - spanH * scale) / 2;

  const toMap = (pt: Point) => ({
    x: (pt.x - minX) * scale + offsetX,
    y: (pt.y - minY) * scale + offsetY,
  });

  const panToClientPoint = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const worldX = (mx - offsetX) / scale + minX;
    const worldY = (my - offsetY) / scale + minY;
    setViewport({
      zoom: viewport.zoom,
      x: screenW / 2 - worldX * viewport.zoom,
      y: screenH / 2 - worldY * viewport.zoom,
    });
  };

  const vpTopLeft = toMap({ x: viewWorldX, y: viewWorldY });
  const vpW = viewWorldW * scale;
  const vpH = viewWorldH * scale;

  return (
    <div
      data-testid="minimap"
      onPointerDown={(e) => e.stopPropagation()}
      className="glass-panel pointer-events-auto fixed bottom-3 left-3 z-20 hidden overflow-hidden rounded-xl p-1.5 sm:block"
    >
      <svg
        ref={svgRef}
        width={mapW}
        height={mapH}
        className="block cursor-crosshair rounded-lg bg-[#090b10]/90"
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          panToClientPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          panToClientPoint(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
      >
        {Object.values(edges).map((edge) => {
          const geom = computeEdgeGeometry(edge, shapes);
          if (!geom) return null;
          const p1 = toMap(geom.start);
          const p2 = toMap(geom.end);
          return (
            <line
              key={edge.id}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="rgba(148, 163, 184, 0.45)"
              strokeWidth={1}
            />
          );
        })}

        {shapeList.map((sh) => {
          const pos = toMap({ x: sh.x, y: sh.y });
          const preset = SEMANTIC_PRESETS[sh.preset];
          const color = sh.stroke || preset.accent;
          return (
            <rect
              key={sh.id}
              x={pos.x}
              y={pos.y}
              width={Math.max(3, sh.width * scale)}
              height={Math.max(2, sh.height * scale)}
              rx={sh.kind === 'pill' ? 4 : 1.5}
              fill={sh.kind === 'group' ? 'transparent' : `${color}40`}
              stroke={color}
              strokeWidth={sh.kind === 'group' ? 0.8 : 1}
              strokeDasharray={sh.kind === 'group' ? '2 2' : undefined}
            />
          );
        })}

        <rect
          x={vpTopLeft.x}
          y={vpTopLeft.y}
          width={Math.max(8, vpW)}
          height={Math.max(8, vpH)}
          rx={2}
          fill="rgba(129, 140, 248, 0.1)"
          stroke="#818cf8"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  );
}
