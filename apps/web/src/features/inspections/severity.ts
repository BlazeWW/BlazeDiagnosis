export type DefectSeverity = 'normal' | 'advisory' | 'critical';

export type SeverityPresentation = {
  label: string;
  description: string;
  tone: 'success' | 'warning' | 'danger';
  symbol: string;
};

const presentations: Record<DefectSeverity, SeverityPresentation> = {
  normal: {
    label: 'Normal',
    description: 'No action is currently needed for this finding.',
    tone: 'success',
    symbol: '✓',
  },
  advisory: {
    label: 'Advisory',
    description: 'Review or plan follow-up for this finding.',
    tone: 'warning',
    symbol: '!',
  },
  critical: {
    label: 'Critical',
    description: 'Prompt attention is needed for this finding.',
    tone: 'danger',
    symbol: '!',
  },
};

const unknownPresentation: SeverityPresentation = {
  label: 'Unclassified',
  description: 'Severity is unavailable. Review this finding before making a decision.',
  tone: 'danger',
  symbol: '?',
};

export function getSeverityPresentation(value: unknown): SeverityPresentation {
  if (typeof value === 'string' && Object.hasOwn(presentations, value)) {
    return presentations[value as DefectSeverity];
  }
  return unknownPresentation;
}

