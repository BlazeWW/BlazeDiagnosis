import { StatusBadge } from '@/components/common/statusBadge';

import { getSeverityPresentation } from './severity';

export function SeverityBadge({ value }: { value: unknown }) {
  const presentation = getSeverityPresentation(value);
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-2">
      <StatusBadge tone={presentation.tone}>
        <span aria-hidden="true" className="mr-1">{presentation.symbol}</span>
        {presentation.label}
      </StatusBadge>
      <span className="text-sm text-foreground">{presentation.description}</span>
    </span>
  );
}

