import { describe, expect, it } from 'vitest';

import { escapeLikeSearch } from './escapeLikeSearch';

describe('escapeLikeSearch', () => {
  it('escapes SQL wildcard characters in literal search input', () => {
    expect(escapeLikeSearch('50%_\\')).toBe('50\\%\\_\\\\');
  });
});

