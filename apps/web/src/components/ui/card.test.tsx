import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { StatCard } from '@/components/common/statCard';
import { CardLabel, CardTitle } from './card';

describe('card semantics', () => {
  it('keeps metric labels out of the page heading outline', () => {
    const markup = renderToStaticMarkup(
      <StatCard label="Total customers" value="12" />,
    );

    expect(markup).toContain('<p class="text-sm font-medium text-muted-foreground">Total customers</p>');
    expect(markup).not.toContain('<h2');
  });

  it('preserves headings for content card titles', () => {
    expect(renderToStaticMarkup(<CardTitle>Customer directory</CardTitle>)).toContain(
      '<h2',
    );
    expect(renderToStaticMarkup(<CardLabel>Summary</CardLabel>)).not.toContain(
      '<h2',
    );
  });
});

