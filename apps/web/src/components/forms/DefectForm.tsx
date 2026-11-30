'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';

import { DefectSeverityField, type DefectSeverity, type UnknownSeverity } from './DefectSeverityField';
import { FormActions, FormField } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function DefectForm({ jobCardId, onCreated }: { jobCardId: string; onCreated?: () => void }) {
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<DefectSeverity | UnknownSeverity | ''>('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!severity) {
      setError('Select a severity.');
      return;
    }
    // BD-018 fixture only: no persistence. Show a preview, do not claim it was saved.
    setStatusMessage(`Preview (not saved): ${title} - ${severity}`);
    setTitle('');
    setSeverity('');
    setNotes('');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log defect</CardTitle>
        <CardDescription>Capture a defect found during inspection.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={handleSubmit}>
          <FormField id="defectTitle" label="Defect title">
            <Input
              id="defectTitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cracked brake disc"
              required
            />
          </FormField>

          <DefectSeverityField
            value={severity}
            onChange={(value) => {
              setSeverity(value);
              setError(undefined);
            }}
            error={error}
          />

          <FormField id="defectNotes" label="Notes">
            <textarea
              id="defectNotes"
              className="min-h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Where was it found, what was observed..."
            />
          </FormField>

          {statusMessage ? (
            <p aria-live="polite" className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              {statusMessage}
            </p>
          ) : null}

          <FormActions>
            <Button type="submit" variant="accent">Preview defect</Button>
          </FormActions>
        </form>
      </CardContent>
    </Card>
  );
}