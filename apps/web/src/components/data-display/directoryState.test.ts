import { describe, expect, it } from 'vitest';

import { resolveDirectoryState } from './directoryState';

describe('directory presentation state', () => {
  it('never reports an empty success for a failed fetch', () => {
    expect(resolveDirectoryState({ loading: false, failed: true, itemCount: 0 })).toBe('error');
  });

  it('keeps loading distinct from stale rows and fetch failures', () => {
    expect(resolveDirectoryState({ loading: true, failed: true, itemCount: 4 })).toBe('loading');
  });

  it('shows empty only after a successful zero-result fetch', () => {
    expect(resolveDirectoryState({ loading: false, failed: false, itemCount: 0 })).toBe('empty');
    expect(resolveDirectoryState({ loading: false, failed: false, itemCount: 2 })).toBe('ready');
  });
});

