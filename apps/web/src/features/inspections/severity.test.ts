import { describe, expect, it } from 'vitest';

import { getSeverityPresentation } from './severity';

describe('defect severity presentation', () => {
  it.each(['normal', 'advisory', 'critical'] as const)('maps %s to a readable label', (value) => {
    const result = getSeverityPresentation(value);
    expect(result.label.toLowerCase()).toBe(value);
    expect(result.description.length).toBeGreaterThan(0);
  });

  it.each([null, undefined, '', 'unknown', 'NORMAL', 2])('treats unsupported severity as unclassified', (value) => {
    expect(getSeverityPresentation(value)).toMatchObject({
      label: 'Unclassified',
      tone: 'danger',
    });
  });
});

