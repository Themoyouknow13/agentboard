import type { Viewport } from '../../types/board';

interface GridBackgroundProps {
  viewport: Viewport;
}

export function GridBackground({ viewport }: GridBackgroundProps) {
  const spacing = 24 * viewport.zoom;
  const majorSpacing = spacing * 5;
  const dotRadius = Math.max(0.75, Math.min(1.6, 1.05 * viewport.zoom));
  const majorRadius = Math.max(1.1, Math.min(2.1, 1.45 * viewport.zoom));

  const offsetX = ((viewport.x % spacing) + spacing) % spacing;
  const offsetY = ((viewport.y % spacing) + spacing) % spacing;
  const majorOffsetX = ((viewport.x % majorSpacing) + majorSpacing) % majorSpacing;
  const majorOffsetY = ((viewport.y % majorSpacing) + majorSpacing) % majorSpacing;

  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundColor: '#0b0d13',
        backgroundImage: [
          'radial-gradient(ellipse 72% 45% at 50% -5%, rgba(99, 102, 241, 0.11), transparent 70%)',
          'radial-gradient(ellipse 45% 35% at 85% 95%, rgba(34, 211, 238, 0.05), transparent 70%)',
          `radial-gradient(circle, rgba(255,255,255,0.22) ${majorRadius}px, transparent ${majorRadius}px)`,
          `radial-gradient(circle, rgba(255,255,255,0.11) ${dotRadius}px, transparent ${dotRadius}px)`,
        ].join(', '),
        backgroundSize: `100% 100%, 100% 100%, ${majorSpacing}px ${majorSpacing}px, ${spacing}px ${spacing}px`,
        backgroundPosition: `0 0, 0 0, ${majorOffsetX}px ${majorOffsetY}px, ${offsetX}px ${offsetY}px`,
      }}
    />
  );
}
