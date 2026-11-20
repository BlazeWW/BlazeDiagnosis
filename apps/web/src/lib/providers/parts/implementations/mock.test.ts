import { describe, expect, it } from 'vitest';
import { MockPartsFitmentProvider } from './mock';

describe('MockPartsFitmentProvider', () => {
  it('returns high confidence fitment data', async () => {
    const provider = new MockPartsFitmentProvider();

    const result = await provider.lookupByPartNumber('TEST-123');

    expect(result.success).toBe(true);
    expect(
      result.data?.compatibleVehicles[0].confidence,
    ).toBe('high');
  });

  it('returns low confidence fitment data', async () => {
    const provider = new MockPartsFitmentProvider();

    const result = await provider.lookupByPartNumber('TEST-123');

    expect(result.success).toBe(true);
    expect(
      result.data?.compatibleVehicles[1].confidence,
    ).toBe('low');
  });

  it('returns medium confidence search results', async () => {
    const provider = new MockPartsFitmentProvider();

    const result = await provider.searchByVehicle(
      'Toyota',
      'Corolla',
      2022,
    );

    expect(result.success).toBe(true);
    expect(
      result.data?.compatibleVehicles[0].confidence,
    ).toBe('medium');
  });
});
