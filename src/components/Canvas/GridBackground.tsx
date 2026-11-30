import type { Viewport } from '../../types/board';

interface GridBackgroundProps {
  viewport: Viewport;
}

export function GridBackground({ viewport }: GridBackgroundProps) {
  const spacing = 24 * viewport.zoom;
  const dotRadius = Math.max(0.75, Math.min(1.6, 1.1 * viewport.zoom));
  const offsetX = ((viewport.x % spacing) + spacing) % spacing;
  const offsetY = ((viewport.y % spacing) + spacing) % spacing;

  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundColor: '#0d0f14',
        backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.14) ${dotRadius}px, transparent ${dotRadius}px)`,
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundPosition: `${offsetX}px ${offsetY}px`,
      }}
    />
  );
}
