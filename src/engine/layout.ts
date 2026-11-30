import type { BoardData, Edge, ShapeNode, TextNode } from '../types/board';

/**
 * Pure topological layered layout for AI agent flowcharts.
 * Ignores 'group' frames during graph layering, shifts bound childTextIds
 * identically alongside their parent shape, and aligns edge ports to direction.
 */
export function autoLayoutBoard(
  data: BoardData,
  direction: 'TD' | 'LR' = 'TD'
): BoardData {
  const allShapes = Object.values(data.shapes);
  const groupNodes = allShapes.filter((s) => s.kind === 'group');
  const layoutNodes = allShapes.filter((s) => s.kind !== 'group');
  if (layoutNodes.length === 0) return data;

  // Track which layout nodes originally sat inside each group frame
  const groupMembers = new Map<string, string[]>();
  for (const grp of groupNodes) {
    const members = layoutNodes
      .filter((n) => {
        const cx = n.x + n.width / 2;
        const cy = n.y + n.height / 2;
        return (
          cx >= grp.x &&
          cx <= grp.x + grp.width &&
          cy >= grp.y &&
          cy <= grp.y + grp.height
        );
      })
      .map((n) => n.id);
    if (members.length > 0) {
      groupMembers.set(grp.id, members);
    }
  }

  const nodeIds = new Set(layoutNodes.map((s) => s.id));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const s of layoutNodes) {
    inDegree.set(s.id, 0);
    adj.set(s.id, []);
  }

  for (const edge of Object.values(data.edges)) {
    if (
      nodeIds.has(edge.sourceShapeId) &&
      nodeIds.has(edge.targetShapeId) &&
      edge.sourceShapeId !== edge.targetShapeId
    ) {
      adj.get(edge.sourceShapeId)!.push(edge.targetShapeId);
      inDegree.set(
        edge.targetShapeId,
        (inDegree.get(edge.targetShapeId) ?? 0) + 1
      );
    }
  }

  // Deterministic ordering by existing position
  const sortedIds = [...layoutNodes]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((s) => s.id);

  // Kahn's topological layering with cycle fallback
  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const id of sortedIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
      level.set(id, 0);
    }
  }

  // If pure cycle with no zero-indegree root, pick top-most node
  if (queue.length === 0 && sortedIds.length > 0) {
    queue.push(sortedIds[0]);
    level.set(sortedIds[0], 0);
  }

  const visited = new Set<string>();
  while (queue.length > 0) {
    const curr = queue.shift()!;
    visited.add(curr);
    const currLevel = level.get(curr) ?? 0;

    for (const next of adj.get(curr) ?? []) {
      const candidateLevel = currLevel + 1;
      if ((level.get(next) ?? -1) < candidateLevel && !visited.has(next)) {
        level.set(next, candidateLevel);
      }
      const nextIn = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextIn);
      if (nextIn <= 0 && !visited.has(next) && !queue.includes(next)) {
        queue.push(next);
      }
    }
  }

  // Assign any remaining cycle / disconnected nodes
  let maxLevel = 0;
  for (const l of level.values()) maxLevel = Math.max(maxLevel, l);
  for (const id of sortedIds) {
    if (!level.has(id)) {
      maxLevel += 1;
      level.set(id, maxLevel);
    }
  }

  // Group nodes by layer
  const layers = new Map<number, ShapeNode[]>();
  for (const id of sortedIds) {
    const l = level.get(id) ?? 0;
    if (!layers.has(l)) layers.set(l, []);
    layers.get(l)!.push(data.shapes[id]);
  }

  const sortedLayerKeys = Array.from(layers.keys()).sort((a, b) => a - b);
  const gapPrimary = 90;
  const gapSecondary = 68;
  const originX = 120;
  const originY = 100;

  // Measure layer spans for clean centering
  const layerMeta = sortedLayerKeys.map((key) => {
    const nodes = layers.get(key)!;
    // Order within layer by previous cross-axis position
    nodes.sort((a, b) => (direction === 'TD' ? a.x - b.x : a.y - b.y));
    const maxPrimary = nodes.reduce(
      (m, n) => Math.max(m, direction === 'TD' ? n.height : n.width),
      0
    );
    const totalSecondary =
      nodes.reduce(
        (sum, n) => sum + (direction === 'TD' ? n.width : n.height),
        0
      ) +
      gapSecondary * Math.max(0, nodes.length - 1);
    return { key, nodes, maxPrimary, totalSecondary };
  });

  const maxSpan = layerMeta.reduce(
    (m, l) => Math.max(m, l.totalSecondary),
    0
  );

  const nextShapes: Record<string, ShapeNode> = structuredClone(data.shapes);
  const nextTextNodes: Record<string, TextNode> = structuredClone(data.textNodes);

  let primaryCursor = direction === 'TD' ? originY : originX;

  for (const layer of layerMeta) {
    let secondaryCursor =
      (direction === 'TD' ? originX : originY) +
      (maxSpan - layer.totalSecondary) / 2;

    for (const orig of layer.nodes) {
      const targetX =
        direction === 'TD'
          ? Math.round(secondaryCursor)
          : Math.round(primaryCursor + (layer.maxPrimary - orig.width) / 2);
      const targetY =
        direction === 'TD'
          ? Math.round(primaryCursor + (layer.maxPrimary - orig.height) / 2)
          : Math.round(secondaryCursor);

      const dx = targetX - orig.x;
      const dy = targetY - orig.y;

      nextShapes[orig.id] = {
        ...nextShapes[orig.id],
        x: targetX,
        y: targetY,
      };

      for (const tid of orig.childTextIds) {
        const child = nextTextNodes[tid];
        if (!child) continue;
        nextTextNodes[tid] = {
          ...child,
          x: child.x + dx,
          y: child.y + dy,
          offsetX: (child.offsetX ?? child.x - orig.x),
          offsetY: (child.offsetY ?? child.y - orig.y),
        };
      }

      secondaryCursor +=
        (direction === 'TD' ? orig.width : orig.height) + gapSecondary;
    }

    primaryCursor += layer.maxPrimary + gapPrimary;
  }

  // Re-fit group frames cleanly around their enclosed nodes
  for (const [grpId, memberIds] of groupMembers.entries()) {
    const grp = data.shapes[grpId];
    if (!grp) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const mid of memberIds) {
      const m = nextShapes[mid];
      if (!m) continue;
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.width);
      maxY = Math.max(maxY, m.y + m.height);
    }
    if (!Number.isFinite(minX)) continue;
    const gx = Math.round(minX - 28);
    const gy = Math.round(minY - 44);
    const gw = Math.round(maxX - minX + 56);
    const gh = Math.round(maxY - minY + 70);
    nextShapes[grpId] = {
      ...nextShapes[grpId],
      x: gx,
      y: gy,
      width: gw,
      height: gh,
    };
    for (const tid of grp.childTextIds) {
      const child = nextTextNodes[tid];
      if (!child) continue;
      const ox = child.offsetX ?? child.x - grp.x;
      const oy = child.offsetY ?? child.y - grp.y;
      nextTextNodes[tid] = {
        ...child,
        x: gx + ox,
        y: gy + oy,
        offsetX: ox,
        offsetY: oy,
      };
    }
  }

  // Update edge ports to match flow direction cleanly
  const nextEdges: Record<string, Edge> = {};
  for (const [eid, edge] of Object.entries(data.edges)) {
    const src = nextShapes[edge.sourceShapeId];
    const tgt = nextShapes[edge.targetShapeId];
    if (!src || !tgt) {
      nextEdges[eid] = edge;
      continue;
    }

    let sourcePort = edge.sourcePort;
    let targetPort = edge.targetPort;

    if (direction === 'TD') {
      if (tgt.y >= src.y + src.height - 10) {
        sourcePort = 's';
        targetPort = 'n';
      } else if (src.y >= tgt.y + tgt.height - 10) {
        // Back-edge loop
        sourcePort = 'w';
        targetPort = 'w';
      } else if (tgt.x > src.x) {
        sourcePort = 'e';
        targetPort = 'w';
      } else {
        sourcePort = 'w';
        targetPort = 'e';
      }
    } else {
      if (tgt.x >= src.x + src.width - 10) {
        sourcePort = 'e';
        targetPort = 'w';
      } else if (src.x >= tgt.x + tgt.width - 10) {
        sourcePort = 'n';
        targetPort = 'n';
      } else if (tgt.y > src.y) {
        sourcePort = 's';
        targetPort = 'n';
      } else {
        sourcePort = 'n';
        targetPort = 's';
      }
    }

    nextEdges[eid] = {
      ...edge,
      sourcePort,
      targetPort,
    };
  }

  return {
    shapes: nextShapes,
    textNodes: nextTextNodes,
    edges: nextEdges,
  };
}
