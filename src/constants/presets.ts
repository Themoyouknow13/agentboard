import type { SemanticPresetId, ShapeKind } from '../types/board';

export type PresetIconKey =
  | 'box'
  | 'zap'
  | 'bot'
  | 'wrench'
  | 'git-branch'
  | 'shield-check'
  | 'file-text'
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
    stroke: '#64748b',
    badgeBg: 'rgba(71, 85, 105, 0.28)',
    badgeText: '#e2e8f0',
    accent: '#94a3b8',
    icon: 'box',
    recommendedKind: 'rect',
  },
  trigger: {
    id: 'trigger',
    label: 'Trigger / Event',
    shortLabel: 'TRIGGER',
    fill: 'rgba(30, 58, 138, 0.28)',
    stroke: '#60a5fa',
    badgeBg: 'rgba(59, 130, 246, 0.24)',
    badgeText: '#dbeafe',
    accent: '#60a5fa',
    icon: 'zap',
    recommendedKind: 'pill',
  },
  agent: {
    id: 'agent',
    label: 'Agent / LLM',
    shortLabel: 'AGENT',
    fill: 'rgba(49, 46, 129, 0.28)',
    stroke: '#818cf8',
    badgeBg: 'rgba(99, 102, 241, 0.24)',
    badgeText: '#e0e7ff',
    accent: '#818cf8',
    icon: 'bot',
    recommendedKind: 'rect',
  },
  tool: {
    id: 'tool',
    label: 'Tool / API',
    shortLabel: 'TOOL',
    fill: 'rgba(6, 78, 59, 0.28)',
    stroke: '#34d399',
    badgeBg: 'rgba(16, 185, 129, 0.22)',
    badgeText: '#d1fae5',
    accent: '#34d399',
    icon: 'wrench',
    recommendedKind: 'rect',
  },
  router: {
    id: 'router',
    label: 'Router / Condition',
    shortLabel: 'ROUTER',
    fill: 'rgba(120, 53, 15, 0.28)',
    stroke: '#fbbf24',
    badgeBg: 'rgba(245, 158, 11, 0.22)',
    badgeText: '#fef3c7',
    accent: '#fbbf24',
    icon: 'git-branch',
    recommendedKind: 'diamond',
  },
  gate: {
    id: 'gate',
    label: 'Gate / Check',
    shortLabel: 'GATE',
    fill: 'rgba(124, 45, 18, 0.28)',
    stroke: '#fb923c',
    badgeBg: 'rgba(249, 115, 22, 0.24)',
    badgeText: '#ffedd5',
    accent: '#fb923c',
    icon: 'shield-check',
    recommendedKind: 'gate',
  },
  artifact: {
    id: 'artifact',
    label: 'Artifact / File',
    shortLabel: 'ARTIFACT',
    fill: 'rgba(19, 78, 74, 0.28)',
    stroke: '#2dd4bf',
    badgeBg: 'rgba(20, 184, 166, 0.22)',
    badgeText: '#ccfbf1',
    accent: '#2dd4bf',
    icon: 'file-text',
    recommendedKind: 'artifact',
  },
  memory: {
    id: 'memory',
    label: 'Memory / RAG',
    shortLabel: 'MEMORY',
    fill: 'rgba(22, 78, 99, 0.28)',
    stroke: '#22d3ee',
    badgeBg: 'rgba(6, 182, 212, 0.22)',
    badgeText: '#cffafe',
    accent: '#22d3ee',
    icon: 'database',
    recommendedKind: 'hexagon',
  },
  hitl: {
    id: 'hitl',
    label: 'Human-in-the-Loop',
    shortLabel: 'HUMAN',
    fill: 'rgba(136, 19, 55, 0.26)',
    stroke: '#fb7185',
    badgeBg: 'rgba(244, 63, 94, 0.22)',
    badgeText: '#ffe4e6',
    accent: '#fb7185',
    icon: 'user-check',
    recommendedKind: 'rect',
  },
  terminal: {
    id: 'terminal',
    label: 'Start / End',
    shortLabel: 'START/END',
    fill: 'rgba(76, 29, 149, 0.26)',
    stroke: '#c084fc',
    badgeBg: 'rgba(168, 85, 247, 0.22)',
    badgeText: '#f3e8ff',
    accent: '#c084fc',
    icon: 'play',
    recommendedKind: 'pill',
  },
};

export const PRESET_ORDER: SemanticPresetId[] = [
  'default',
  'trigger',
  'agent',
  'tool',
  'router',
  'gate',
  'artifact',
  'memory',
  'hitl',
  'terminal',
];

export const STROKE_PALETTE = [
  '#818cf8', // Indigo
  '#60a5fa', // Blue
  '#34d399', // Emerald
  '#2dd4bf', // Teal
  '#fbbf24', // Amber
  '#fb923c', // Orange
  '#22d3ee', // Cyan
  '#fb7185', // Rose
  '#c084fc', // Purple
  '#94a3b8', // Slate
];

export const FALLBACK_EDGE_STROKE = '#f87171';
export const FALLBACK_EDGE_DASH = '6 4';

export const GRID_SIZE = 16;
export const SNAP_THRESHOLD = 6;
export const PORT_SNAP_RADIUS = 28;
export const MIN_SHAPE_WIDTH = 64;
export const MIN_SHAPE_HEIGHT = 44;
export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 3.0;
