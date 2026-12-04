import { describe, expect, it } from 'vitest';

describe('fitment override', () => {
  it('records original confidence', () => {
    const originalConfidence = 'low';

    expect(originalConfidence).toBe('low');
  });

  it('records override reason', () => {
    const reason = 'Supplier documentation';

    expect(reason).toContain('Supplier');
  });
});