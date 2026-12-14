import type { DefectSeverity } from './severity';

export type InspectionItem = {
  id: string;
  label: string;
  description?: string;
  required: boolean;
  kind: 'condition' | 'check' | 'text';
};

export type InspectionValue = DefectSeverity | boolean | string | null;

export type InspectionResponse = {
  itemId: string;
  value: InspectionValue;
  comment: string;
};

export type InspectionDraft = { items: InspectionResponse[] };

export function isInspectionAnswered(item: InspectionItem, value: InspectionValue | undefined) {
  return item.kind === 'condition'
    ? value === 'normal' || value === 'advisory' || value === 'critical'
    : item.kind === 'check'
      ? typeof value === 'boolean'
      : typeof value === 'string' && value.trim().length > 0;
}

export function validateChecklist(
  items: InspectionItem[],
  responses: Record<string, InspectionResponse>,
) {
  const errors: Record<string, string> = {};
  for (const item of items) {
    const value = responses[item.id]?.value;
    const answered = isInspectionAnswered(item, value);
    if (!answered && (item.required || (value !== null && value !== undefined && value !== ''))) {
      errors[item.id] = `Answer ${item.label.toLowerCase()} before completing the checklist.`;
    }
  }
  return errors;
}

export function buildInspectionDraft(
  items: InspectionItem[],
  responses: Record<string, InspectionResponse>,
): InspectionDraft {
  return {
    items: items.map((item) => ({
      itemId: item.id,
      value: responses[item.id]?.value ?? null,
      comment: responses[item.id]?.comment.trim() ?? '',
    })),
  };
}

export function responsesFromDraft(draft: InspectionDraft) {
  return Object.fromEntries(draft.items.map((item) => [item.itemId, item])) as Record<string, InspectionResponse>;
}

