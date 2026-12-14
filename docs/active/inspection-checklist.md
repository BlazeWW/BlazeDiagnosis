# Inspection checklist component

`InspectionChecklist` in `apps/web/src/features/inspections/inspectionChecklist.tsx` renders configurable condition, yes/no, and text items. Each item can be required or optional and has an optional comment. The included `sampleInspectionItems` fixture demonstrates all three input types.

The component accepts `items`, an optional `initialDraft`, and an `onComplete` callback. It validates required answers, focuses the first missing answer, and sends an ordered `InspectionDraft` to the callback. `responsesFromDraft` restores an existing draft for editing. The caller must persist the draft and enforce tenant, job card, and visibility rules before treating it as a completed inspection.

No checklist persistence or customer report is wired yet. The current `intake_inspections` table does not store these item responses. Do not display this component as a saved inspection until a tenant-scoped storage adapter and job card workflow are added.

