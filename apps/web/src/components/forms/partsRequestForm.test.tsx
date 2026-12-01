 import { renderToStaticMarkup } from 'react-dom/server';
  import { describe, expect, it } from 'vitest';

  import type { PartsRequestFormProps } from '@/types/parts';

  import { PartsRequestForm } from './partsRequestForm';

  const props = { jobCardId: 1 } as unknown as PartsRequestFormProps;

  describe('PartsRequestForm', () => {
    it('marks the required fields', () => {
      const markup = renderToStaticMarkup(<PartsRequestForm {...props} />);

      expect(markup.split('(required)').length - 1).toBe(2);
    });

    it('turns off the browser popup so field messages show', () => {
      const markup = renderToStaticMarkup(<PartsRequestForm {...props} />);

      expect(markup).toContain('novalidate');
    });
  });
