'use client';

import type { FormEvent } from 'react';
import { useState } from 'react';

import { FormActions, FormField } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { requestJson } from '@/lib/apiClient';
import type { PartsRequestFormProps } from '@/types/parts';

const partMapping: Record<string, number> = {
  'AL-001': 3,
  'BP-001': 4,
  'SM-001': 1,
  'SM-002': 2,
};

export function PartsRequestForm({ jobCardId }: PartsRequestFormProps) {
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  // I added these error states in case you want to display validation errors for each field. You can use them to show error messages next to the corresponding input fields if needed.
   const [partNameError, setPartNameError] = useState<string | undefined>();
  const [partNumberError, setPartNumberError] = useState<string | undefined>();
  const [quantityError, setQuantityError] = useState<string | undefined>();


  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setStatusMessage(null);

    try {
        // I added validation logic to check for empty fields and invalid values before making the API request. If any field is invalid, it sets the corresponding error state and focuses on the first invalid field.
      const numericPartId = partMapping[partNumber] ?? Number.parseInt(partNumber, 10);
  const nameProblem = partName.trim() ? undefined : 'Enter the part name.';
  const numberProblem =
    !numericPartId || Number.isNaN(numericPartId)
      ? 'Enter a valid part number or mapped SKU.'
      : undefined;
  const quantityProblem =
    Number.isInteger(quantity) && quantity >= 1
      ? undefined
      : 'Enter a quantity of 1 or more.';

  setPartNameError(nameProblem);
  setPartNumberError(numberProblem);
  setQuantityError(quantityProblem);

  const invalid = [
    { id: 'partName', problem: nameProblem },
    { id: 'partNumber', problem: numberProblem },
    { id: 'quantity', problem: quantityProblem },
  ].find((field) => field.problem);

  if (invalid) {
    document.getElementById(invalid.id)?.focus();
    return;
  }
    

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create parts request</CardTitle>
        <CardDescription>
          Capture the required part and send it into the supplier workflow.
        </CardDescription>
      </CardHeader>
      <CardContent>
         <form className="grid gap-4" noValidate onSubmit={handleSubmit}> //I added the noValidate attribute to prevent the browser's default validation UI from appearing, allowing you to handle validation messages in your own way.
          <div className="grid gap-4 sm:grid-cols-2">
          // I added the error prop to the FormField components to display validation errors next to the corresponding input fields if needed.
              <FormField error={partNameError} id="partName" label="Part name" required>
              <Input
                id="partName"
                name="partName"
                onChange={(event) => setPartName(event.target.value)}
                required
                value={partName}
              />
            </FormField>

            <FormField
              description="Use a mapped demo SKU such as SM-001 or the numeric part ID."
              id="partNumber"
              label="Part number / SKU"
              // I added the error prop to the FormField component to display validation errors next to the corresponding input field if needed.
              error={partNumberError}
              required
            >
              <Input
                id="partNumber"
                name="partNumber"
                onChange={(event) => setPartNumber(event.target.value)}
                placeholder="SM-001"
                required
                value={partNumber}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
              <FormField error={quantityError} id="quantity" label="Quantity"> //
              <Input
                id="quantity"
                min={1}
                name="quantity"
                onChange={(event) => setQuantity(Number(event.target.value))}
                type="number"
                value={quantity}
              />
            </FormField>

            <FormField id="notes" label="Supplier notes">
              <textarea
                className="min-h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                id="notes"
                name="notes"
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Brand preference, urgency, delivery instructions..."
                value={notes}
              />
            </FormField>
          </div>

          {statusMessage ? (
            <p aria-live="polite" className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              {statusMessage}
            </p>
          ) : null}

          <FormActions>
            <Button disabled={loading} type="submit" variant="accent">
              {loading ? 'Submitting...' : 'Submit request'}
            </Button>
          </FormActions>
        </form>
      </CardContent>
    </Card>
  );
}
