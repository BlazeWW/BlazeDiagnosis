import { describe, expect, it } from 'vitest';

import { buildInspectionDraft, responsesFromDraft, validateChecklist } from './checklist';
import { sampleInspectionItems } from './checklistFixture';

describe('inspection checklist', () => {
  it('blocks missing required answers but allows optional items to remain empty', () => {
    const responses = {
      exterior: { itemId: 'exterior', value: 'normal' as const, comment: '' },
      tyres: { itemId: 'tyres', value: 'advisory' as const, comment: '' },
      'warning-lights': { itemId: 'warning-lights', value: false, comment: '' },
    };
    expect(validateChecklist(sampleInspectionItems, responses)).toEqual({});
    expect(validateChecklist(sampleInspectionItems, { exterior: responses.exterior }))
      .toHaveProperty('tyres');
  });

  it('round trips configured answers and comments in item order', () => {
    const responses = {
      exterior: { itemId: 'exterior', value: 'normal' as const, comment: '  Clean  ' },
      tyres: { itemId: 'tyres', value: 'critical' as const, comment: 'Replace soon' },
      'warning-lights': { itemId: 'warning-lights', value: false, comment: '' },
    };
    const draft = buildInspectionDraft(sampleInspectionItems, responses);
    expect(draft.items.map((item) => item.itemId)).toEqual(sampleInspectionItems.map((item) => item.id));
    expect(responsesFromDraft(draft).exterior.comment).toBe('Clean');
    expect(responsesFromDraft(draft)['road-test'].value).toBeNull();
  });

  it('rejects an unsupported condition value', () => {
    expect(validateChecklist(sampleInspectionItems, {
      exterior: { itemId: 'exterior', value: 'unknown', comment: '' },
    })).toHaveProperty('exterior');
  });
});

