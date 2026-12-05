import { describe, expect, it } from 'vitest';
import { AGENT_TEMPLATES } from '../../data/templates';
import { rectsIntersect } from '../geometry';
import { VALID_PRESET_IDS, VALID_SHAPE_KINDS } from '../migrate';

describe('templates schema & layout sanity', () => {
  it('contains 7 templates including the 3 v1 templates', () => {
    const ids = AGENT_TEMPLATES.map((t) => t.id);
    expect(ids).toContain('plan-execute-review');
    expect(ids).toContain('draft-never-send');
    expect(ids).toContain('mistake-to-lesson');
    expect(AGENT_TEMPLATES).toHaveLength(7);
  });

  it('validates unique IDs, valid endpoints, valid kinds/presets, no hardcoded gemini models, and non-overlapping shapes', () => {
    for (const tpl of AGENT_TEMPLATES) {
      const { shapes, textNodes, edges } = tpl.data;
      const shapeIds = Object.keys(shapes);
      const textIds = Object.keys(textNodes);
      const edgeIds = Object.keys(edges);

      expect(new Set(shapeIds).size, `${tpl.id} shape IDs`).toBe(shapeIds.length);
      expect(new Set(textIds).size, `${tpl.id} text IDs`).toBe(textIds.length);
      expect(new Set(edgeIds).size, `${tpl.id} edge IDs`).toBe(edgeIds.length);

      for (const [key, sh] of Object.entries(shapes)) {
        expect(sh.id, `${tpl.id} shape key match`).toBe(key);
        expect(VALID_SHAPE_KINDS.has(sh.kind), `${tpl.id}.${sh.id} kind`).toBe(true);
        expect(VALID_PRESET_IDS.has(sh.preset), `${tpl.id}.${sh.id} preset`).toBe(true);
        expect(sh.metadata?.model, `${tpl.id}.${sh.id} no hardcoded model`).toBeUndefined();
        for (const cid of sh.childTextIds) {
          expect(textNodes[cid], `${tpl.id}.${sh.id} missing child ${cid}`).toBeDefined();
        }
      }

      for (const [key, txt] of Object.entries(textNodes)) {
        expect(txt.id).toBe(key);
        if (txt.parentShapeId !== null) {
          expect(
            shapes[txt.parentShapeId],
            `${tpl.id}.${txt.id} missing parent ${txt.parentShapeId}`
          ).toBeDefined();
        }
      }

      for (const [key, edge] of Object.entries(edges)) {
        expect(edge.id).toBe(key);
        expect(shapes[edge.sourceShapeId], `${tpl.id}.${edge.id} src`).toBeDefined();
        expect(shapes[edge.targetShapeId], `${tpl.id}.${edge.id} tgt`).toBeDefined();
      }

      // Non-overlapping check across non-group shapes
      const nonGroup = Object.values(shapes).filter((s) => s.kind !== 'group');
      for (let i = 0; i < nonGroup.length; i++) {
        for (let j = i + 1; j < nonGroup.length; j++) {
          expect(
            rectsIntersect(nonGroup[i], nonGroup[j]),
            `${tpl.id}: ${nonGroup[i].id} overlaps ${nonGroup[j].id}`
          ).toBe(false);
        }
      }
    }
  });
});
