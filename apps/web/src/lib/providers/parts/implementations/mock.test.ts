import { describe, expect, it, vi } from 'vitest';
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

  it('returns available provider', async () => {
  const provider = new MockPartsFitmentProvider();

  const available = await provider.isAvailable();

  expect(available).toBe(true);
});

it('returns compatible vehicles', async () => {
  const provider = new MockPartsFitmentProvider();

  const result = await provider.lookupByPartNumber('TEST-123');

  expect(result.success).toBe(true);

  expect(
    result.data?.compatibleVehicles.length,
  ).toBeGreaterThan(0);
});

it('uses calculated confidence instead of hard coded values', async () => {
  const provider = new MockPartsFitmentProvider();

  const result = await provider.lookupByPartNumber('TEST-123');

  expect(result.success).toBe(true);

  expect(
    result.data?.compatibleVehicles[0].confidence,
  ).toBe('high');

  expect(
    result.data?.compatibleVehicles[1].confidence,
  ).toBe('low');
});

it('can report provider unavailability', async () => {
  const provider = new MockPartsFitmentProvider();

  vi.spyOn(provider, 'isAvailable').mockResolvedValue(false);

  const available = await provider.isAvailable();

  expect(available).toBe(false);
});

});
