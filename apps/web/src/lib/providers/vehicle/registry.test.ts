import { describe, expect, it, vi } from 'vitest';

import * as registry from './registry';

describe('lookupVehicleByVin', () => {
  it('returns ALL_PROVIDERS_FAILED when every provider is unavailable', async () => {
    vi.spyOn(registry, 'getVehicleProviders').mockReturnValue([
      {
        priority: 1,
        isAvailable: vi.fn().mockResolvedValue(false),
        lookupByVin: vi.fn(),
      } as never,
    ]);

    const result = await registry.lookupVehicleByVin('VIN123');

    expect(result).toEqual({
      success: false,
      error: {
        code: 'ALL_PROVIDERS_FAILED',
        message: 'No vehicle provider returned a successful result.',
      },
      source: 'registry',
    });
  });
});