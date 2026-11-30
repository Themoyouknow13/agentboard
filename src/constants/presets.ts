import type { SemanticPresetId, ShapeKind } from '../types/board';

export type PresetIconKey =
  | 'box'
  | 'bot'
  | 'wrench'
  | 'git-branch'
  | 'database'
  | 'user-check'
  | 'play';

export interface SemanticPreset {
  id: SemanticPresetId;
  label: string;
  shortLabel: string;
  fill: string;
  stroke: string;
  badgeBg: string;
  badgeText: string;
  accent: string;
  icon: PresetIconKey;
  recommendedKind: ShapeKind;
}

export const SEMANTIC_PRESETS: Record<SemanticPresetId, SemanticPreset> = {
  default: {
    id: 'default',
    label: 'Default Node',
    shortLabel: 'NODE',
    fill: 'rgba(26, 30, 42, 0.92)',
    stroke: '#475569',
    badgeBg: 'rgba(71, 85, 105, 0.25)',
    badgeText: '#cbd5e1',
    accent: '#94a3b8',
    icon: 'box',
    recommendedKind: 'rect',
  },
  agent: {
    id: 'agent',
    label: 'Agent / LLM',
    shortLabel: 'AGENT',
    fill: 'rgba(49, 46, 129, 0.26)',
    stroke: '#818cf8',
    badgeBg: 'rgba(99, 102, 241, 0.22)',
    badgeText: '#c7d2fe',
    accent: '#818cf8',
    icon: 'bot',
    recommendedKind: 'rect',
  },
  tool: {
    id: 'tool',
    label: 'Tool / API',
    shortLabel: 'TOOL',
    fill: 'rgba(6, 78, 59, 0.25)',
    stroke: '#34d399',
    badgeBg: 'rgba(16, 185, 129, 0.2)',
    badgeText: '#a7f3d0',
    accent: '#34d399',
    icon: 'wrench',
    recommendedKind: 'rect',
  },
  router: {
    id: 'router',
    label: 'Router / Condition',
    shortLabel: 'ROUTER',
    fill: 'rgba(120, 53, 15, 0.25)',
    stroke: '#fbbf24',
    badgeBg: 'rgba(245, 158, 11, 0.2)',
    badgeText: '#fde68a',
    accent: '#fbbf24',
    icon: 'git-branch',
    recommendedKind: 'diamond',
  },
  memory: {
    id: 'memory',
    label: 'Memory / RAG',
    shortLabel: 'MEMORY',
    fill: 'rgba(22, 78, 99, 0.26)',
    stroke: '#22d3ee',
    badgeBg: 'rgba(6, 182, 212, 0.2)',
    badgeText: '#a5f3fc',
    accent: '#22d3ee',
    icon: 'database',
    recommendedKind: 'hexagon',
  },
  hitl: {
    id: 'hitl',
    label: 'Human-in-the-Loop',
    shortLabel: 'HUMAN',
    fill: 'rgba(136, 19, 55, 0.24)',
    stroke: '#fb7185',
    badgeBg: 'rgba(244, 63, 94, 0.2)',
    badgeText: '#fecdd3',
    accent: '#fb7185',
    icon: 'user-check',
    recommendedKind: 'rect',
  },
  terminal: {
    id: 'terminal',
    label: 'Start / End',
    shortLabel: 'START/END',
    fill: 'rgba(76, 29, 149, 0.24)',
    stroke: '#c084fc',
    badgeBg: 'rgba(168, 85, 247, 0.2)',
    badgeText: '#e9d5ff',
    accent: '#c084fc',
    icon: 'play',
    recommendedKind: 'pill',
  },
};

export const PRESET_ORDER: SemanticPresetId[] = [
  'default',
  'agent',
  'tool',
  'router',
  'memory',
  'hitl',
  'terminal',
];

export const STROKE_PALETTE = [
  '#818cf8', // Indigo
  '#34d399', // Emerald
  '#fbbf24', // Amber
  '#22d3ee', // Cyan
  '#fb7185', // Rose
  '#c084fc', // Purple
  '#94a3b8', // Slate
];

export const GRID_SIZE = 16;
export const SNAP_THRESHOLD = 6;
export const PORT_SNAP_RADIUS = 28;
export const MIN_SHAPE_WIDTH = 64;
export const MIN_SHAPE_HEIGHT = 44;
export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 3.0;
