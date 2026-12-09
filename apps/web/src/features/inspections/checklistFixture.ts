import type { InspectionItem } from './checklist';

export const sampleInspectionItems: InspectionItem[] = [
  { id: 'exterior', label: 'Exterior condition', kind: 'condition', required: true },
  { id: 'tyres', label: 'Tyres and tread', kind: 'condition', required: true },
  { id: 'warning-lights', label: 'Warning lights present', kind: 'check', required: true },
  { id: 'road-test', label: 'Road test notes', kind: 'text', required: false,
    description: 'Record observations only when a road test was performed.' },
];

