'use client';

import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';

import {
  buildInspectionDraft,
  isInspectionAnswered,
  responsesFromDraft,
  validateChecklist,
} from './checklist';
import type { InspectionDraft, InspectionItem, InspectionResponse, InspectionValue } from './checklist';

type Props = {
  items: InspectionItem[];
  initialDraft?: InspectionDraft;
  onComplete: (draft: InspectionDraft) => void;
};

export function InspectionChecklist({ items, initialDraft, onComplete }: Props) {
  const prefix = useId();
  const [responses, setResponses] = useState<Record<string, InspectionResponse>>(
    () => initialDraft ? responsesFromDraft(initialDraft) : {},
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = (itemId: string, patch: Partial<InspectionResponse>) => {
    setResponses((current) => ({
      ...current,
      [itemId]: {
        itemId,
        value: current[itemId]?.value ?? null,
        comment: current[itemId]?.comment ?? '',
        ...patch,
      },
    }));
    setErrors((current) => ({ ...current, [itemId]: '' }));
  };

  const complete = () => {
    const nextErrors = validateChecklist(items, responses);
    setErrors(nextErrors);
    const firstInvalid = items.find((item) => nextErrors[item.id]);
    if (firstInvalid) {
      document.getElementById(`${prefix}-${firstInvalid.id}`)?.focus();
      return;
    }
    onComplete(buildInspectionDraft(items, responses));
  };

  return (
    <section aria-label="Inspection checklist" className="grid gap-4">
      {items.map((item) => {
        const fieldId = `${prefix}-${item.id}`;
        const value: InspectionValue = responses[item.id]?.value ?? null;
        const error = errors[item.id];
        return (
          <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:p-5" key={item.id}>
            <div>
              <label className="font-semibold text-foreground" htmlFor={fieldId}>
                {item.label}{item.required ? <span className="ml-1 text-destructive">*</span> : null}
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                {isInspectionAnswered(item, value) ? 'Answered' : item.required ? 'Required answer pending' : 'Optional'}
              </p>
              {item.description ? <p className="mt-1 text-sm text-muted-foreground">{item.description}</p> : null}
            </div>
            {item.kind === 'condition' ? (
              <select
                aria-describedby={error ? `${fieldId}-error` : undefined}
                aria-invalid={Boolean(error)}
                className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-xs"
                id={fieldId}
                onChange={(event) => update(item.id, { value: event.target.value || null })}
                value={typeof value === 'string' ? value : ''}
              >
                <option value="">Not answered</option>
                <option value="normal">Normal</option>
                <option value="advisory">Advisory</option>
                <option value="critical">Critical</option>
              </select>
            ) : item.kind === 'check' ? (
              <select
                aria-describedby={error ? `${fieldId}-error` : undefined}
                aria-invalid={Boolean(error)}
                className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-xs"
                id={fieldId}
                onChange={(event) => update(item.id, { value: event.target.value === '' ? null : event.target.value === 'yes' })}
                value={value === null ? '' : value === true ? 'yes' : 'no'}
              >
                <option value="">Not answered</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            ) : (
              <textarea
                aria-describedby={error ? `${fieldId}-error` : undefined}
                aria-invalid={Boolean(error)}
                className="min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm"
                id={fieldId}
                onChange={(event) => update(item.id, { value: event.target.value })}
                value={typeof value === 'string' ? value : ''}
              />
            )}
            {error ? <p className="text-sm text-destructive" id={`${fieldId}-error`} role="alert">{error}</p> : null}
            <label className="grid gap-2 text-sm text-muted-foreground">
              Comment (optional)
              <textarea
                className="min-h-20 w-full rounded-md border border-input bg-background p-3 text-foreground"
                onChange={(event) => update(item.id, { comment: event.target.value })}
                value={responses[item.id]?.comment ?? ''}
              />
            </label>
          </div>
        );
      })}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button onClick={complete} type="button">Complete checklist</Button>
      </div>
    </section>
  );
}

