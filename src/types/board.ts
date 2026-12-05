export type ShapeKind =
  | 'rect'
  | 'pill'
  | 'diamond'
  | 'hexagon'
  | 'sticky'
  | 'group'
  | 'gate'
  | 'artifact';

export type PortSide = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export type EdgeRouting = 'bezier' | 'orthogonal';

export type EdgeStyle = 'default' | 'fallback';

export type SemanticPresetId =
  | 'default'
  | 'trigger'
  | 'agent'
  | 'tool'
  | 'router'
  | 'gate'
  | 'artifact'
  | 'memory'
  | 'hitl'
  | 'terminal';

export type ModelTier = 'cheap' | 'strong';

export type ToolMode =
  | 'select'
  | 'text'
  | 'rect'
  | 'pill'
  | 'diamond'
  | 'hexagon'
  | 'gate'
  | 'artifact'
  | 'sticky'
  | 'group'
  | 'freehand'
  | 'connect'
  | 'pan';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  align: 'left' | 'center' | 'right';
  color?: string;
  parentShapeId: string | null;
  offsetX?: number;
  offsetY?: number;
}

export interface ShapeMetadata {
  tier?: ModelTier;
  model?: string;
  modelLegacy?: string;
  description?: string;
}

export interface ShapeNode {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  preset: SemanticPresetId;
  fill?: string;
  stroke?: string;
  strokeWidth: number;
  childTextIds: string[];
  zIndex: number;
  metadata?: ShapeMetadata;
}

export interface Edge {
  id: string;
  sourceShapeId: string;
  sourcePort: PortSide;
  targetShapeId: string;
  targetPort: PortSide;
  routing: EdgeRouting;
  label: string;
  style?: EdgeStyle;
  maxRetries?: number;
  dashed?: boolean;
  animated?: boolean;
  stroke?: string;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface BoardData {
  shapes: Record<string, ShapeNode>;
  textNodes: Record<string, TextNode>;
  edges: Record<string, Edge>;
}

export interface SelectionState {
  shapes: string[];
  textNodes: string[];
  edges: string[];
}

export interface AgentGraphNode {
  id: string;
  label: string;
  role: SemanticPresetId;
  kind: ShapeKind;
  metadata?: ShapeMetadata;
}

export interface AgentGraphEdge {
  id: string;
  from: string;
  to: string;
  condition: string;
  routing: EdgeRouting;
  style?: EdgeStyle;
  maxRetries?: number;
  dashed?: boolean;
}

export interface BoardDocument {
  version: 1;
  exportedAt: string;
  agentGraph: {
    nodes: AgentGraphNode[];
    edges: AgentGraphEdge[];
  };
  board: BoardData & {
    viewport: Viewport;
  };
}
