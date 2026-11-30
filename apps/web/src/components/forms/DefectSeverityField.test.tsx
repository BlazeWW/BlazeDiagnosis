//@vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DefectSeverityField, validateSeverity } from './DefectSeverityField';

describe('DefectSeverityField', () => {
  it('unknown severity does not show as normal', () => {
    expect(validateSeverity('bogus' as Parameters<typeof validateSeverity>[0])).toBe('unknown');

    render(<DefectSeverityField value={"unknown"} onChange={() => {}} />);

    // Badge shows Unknown, not Normal
    expect(screen.getByText(/Unknown: Severity not recognised/)).toBeTruthy();

    // The select itself is set to unknown, not normal
   const select = screen.getByRole('combobox') as HTMLSelectElement;
    expect(select.value).toBe('unknown');
  });
});