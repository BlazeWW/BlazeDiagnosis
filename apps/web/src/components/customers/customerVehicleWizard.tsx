'use client';

import { CheckCircle2, ChevronLeft, ChevronRight, UserRound, Wrench } from 'lucide-react';
import type { ChangeEvent, FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';

import { FormActions, FormField } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { createCustomerVehicleIntake } from '@/lib/apiClient';
import {
  customerIntakeCustomerSchema,
  customerIntakeVehicleSchema,
} from '@/features/customers/schemas/customerVehicleIntakeSchema';
  
import type {
  CustomerVehicleIntake,
  CustomerWizardCustomer,
  CustomerWizardStep,
  CustomerWizardVehicle,
} from '@/types/customerIntake';

const customerInitialState: CustomerWizardCustomer = {
  address: '',
  companyName: '',
  email: '',
  firstName: '',
  lastName: '',
  notes: '',
  phone: '',
  preferredContactMethod: '',
};

const vehicleInitialState: CustomerWizardVehicle = {
  color: '',
  engineDetails: '',
  fuelType: '',
  make: '',
  mileage: '',
  model: '',
  notes: '',
  registrationNumber: '',
  transmission: '',
  vin: '',
  year: '',
};

const steps: { description: string; key: CustomerWizardStep; title: string }[] = [
  {
    description: 'Capture the customer contact profile and communication preferences.',
    key: 'customer',
    title: 'Customer',
  },
  {
    description: 'Capture registration, VIN, mileage, engine, and workshop notes.',
    key: 'vehicle',
    title: 'Vehicle',
  },
  {
    description: 'Review the intake record before creating the customer and vehicle.',
    key: 'review',
    title: 'Review',
  },
];

export function CustomerVehicleWizard() {
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const [stepIndex, setStepIndex] = useState(0);
  const [customer, setCustomer] = useState<CustomerWizardCustomer>(customerInitialState);
  const [vehicle, setVehicle] = useState<CustomerWizardVehicle>(vehicleInitialState);
  const [savedIntake, setSavedIntake] = useState<CustomerVehicleIntake | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupSuccess, setLookupSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const activeStep = steps[stepIndex];

  const completionScore = useMemo(() => {
    const requiredValues = [
      customer.firstName,
      customer.lastName,
      customer.email || customer.phone,
      vehicle.registrationNumber,
      vehicle.make,
      vehicle.model,
    ];
    const completed = requiredValues.filter(Boolean).length;
    return Math.round((completed / requiredValues.length) * 100);
  }, [customer, vehicle]);

  const updateCustomer = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = event.currentTarget;
    setCustomer((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setStatusMessage(null);
  };

  const updateVehicle = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = event.currentTarget;
    setVehicle((current) => ({ ...current, [name]: name === 'vin' ? value.toUpperCase() : value, }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setStatusMessage(null);
  };

  const validateStep = (step: 'customer' | 'vehicle') => {
    const result = step === 'customer'
      ? customerIntakeCustomerSchema.safeParse(customer)
      : customerIntakeVehicleSchema.safeParse(vehicle);
    if (result.success) {
      setFieldErrors({});
      setStatusMessage(null);
      return true;
    }
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? '');
      if (field && !errors[field]) errors[field] = issue.message;
    }
    setFieldErrors(errors);
    setStatusMessage('Correct the highlighted fields to continue.');
    const firstField = String(result.error.issues[0]?.path[0] ?? '');
    requestAnimationFrame(() => document.getElementById(firstField)?.focus());
    return false;
  };

  const next = () => {
    if (activeStep.key === 'customer' && !validateStep('customer')) return;
    if (activeStep.key === 'vehicle' && !validateStep('vehicle')) return;
    setStepIndex((current) => Math.min(current + 1, steps.length - 1));
  };
  const back = () => setStepIndex((current) => Math.max(current - 1, 0));
  const handleVinLookup = async () => {
    if (vehicle.vin.length !== 17) {
      setLookupError('VIN must be exactly 17 characters.');
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setLookupSuccess(null);

    try {
      const response = await fetch(
         `/api/vehicles/lookup?vin=${encodeURIComponent(vehicle.vin)}`
      );

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          payload?.error?.message ??
          'VIN lookup failed.'
        );
      }

      const result = payload.data;
    

      if(result.success && result.data) {
        const vehicleData = result.data;

        setVehicle((current) => ({
          ...current,
          make: vehicleData.make,
          model: vehicleData.model,
          year: String(vehicleData.year),
          
        }));


        setLookupSuccess(
          `Vehicle details loaded successfully from ${result.source}.`
        );

        
      } else {
        setLookupError(`Failed to retrieve vehicle details for VIN ${vehicle.vin}.`);
      }
      } catch (error) {
      setLookupError(error instanceof Error ? error.message : 'An unexpected error occurred during VIN lookup.');
    
    } finally {
      setLookupLoading(false);
    }
    };


  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateStep('customer')) { setStepIndex(0); return; }
    if (!validateStep('vehicle')) { setStepIndex(1); return; }
    setIsSubmitting(true);
    setStatusMessage(null);
    
    const intake: CustomerVehicleIntake = {
      createdAt: new Date().toISOString(),
      customer,
      id: `intake_${Date.now()}`,
      status: 'queued_for_save',
      vehicle,
    };

    try {
      await createCustomerVehicleIntake({ customer, vehicle });
      setSavedIntake({ ...intake, status: 'ready_for_review' });
      setStatusMessage('Customer and vehicle intake created successfully.');

      setTimeout(() => {
        router.push(`/${locale}/station/job-cards`);
      }, 1500);

    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Failed to create customer and vehicle intake.');

    } finally {
      setIsSubmitting(false);
    }
  };

  const reset = () => {
    setCustomer(customerInitialState);
    setVehicle(vehicleInitialState);
    setSavedIntake(null);
    setStepIndex(0);
    setFieldErrors({});
    setStatusMessage(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <Card variant="panel">
        <CardHeader>
          <CardTitle as="h2">Intake progress</CardTitle>
          <CardDescription>{completionScore}% required details captured</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div 
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={completionScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Form completion profile progress"
          >
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${completionScore}%` }} />
          </div>
          <ol className="grid gap-2" aria-label="Intake registration steps">
            {steps.map((step, index) => {
              const isActive = index === stepIndex;
              const isComplete = index < stepIndex;

              return (
                <li
                  className={`rounded-xl border p-3 text-sm transition ${
                    isActive ? 'border-accent bg-accent/10' : 'border-border bg-card'
                  }`}
                  key={step.key}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {isComplete ? <CheckCircle2 className="size-4 text-success" aria-label="Step completed" /> : null}
                    {step.title}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{step.description}</p>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{activeStep.title} details</CardTitle>
          <CardDescription>{activeStep.description}</CardDescription>
        </CardHeader>
        <CardContent>
           {statusMessage && (
            <div 
              id="wizard-status-alert" 
              role="alert" 
              className={`mb-4 p-3 rounded-lg text-sm border ${
                savedIntake ? 'bg-success/10 border-success/30 text-success' : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              {statusMessage}
            </div>
          )}

          <form className="grid gap-6" onSubmit={handleSubmit}>
            {activeStep.key === 'customer' ? (
              <CustomerStep customer={customer} errors={fieldErrors} onChange={updateCustomer} />
            ) : null}

            {activeStep.key === 'vehicle' ? (
              <VehicleStep
                vehicle={vehicle}
                onChange={updateVehicle}
                onLookup={handleVinLookup}
                lookupLoading={lookupLoading}
                lookupError={lookupError}
                lookupSuccess={lookupSuccess}
                errors={fieldErrors}
              />
            ) : null}

            {activeStep.key === 'review' ? (
              <ReviewStep customer={customer} savedIntake={savedIntake} vehicle={vehicle} />
            ) : null}

            <FormActions className="justify-between">
              <div className="flex gap-2">
                <Button disabled={stepIndex === 0} onClick={back} type="button" variant="outline">
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Back
                </Button>
                {activeStep.key !== 'review' ? (
                  <Button
                    onClick={next}
                    type="button"
                    variant="accent"
                  >
                    Next
                    <ChevronRight className="size-4" aria-hidden="true"/>
                  </Button>
                ) : null}
              </div>

              {activeStep.key === 'review' ? (
                <div className="flex gap-2">
                  <Button onClick={reset} type="button" variant="outline">Reset</Button>
                  <Button disabled={isSubmitting} type="submit" variant="accent">
                    <CheckCircle2 className="size-4" aria-hidden="true"/>
                    {isSubmitting ? 'Creating...' : 'Create intake'}
                  </Button>
                </div>
              ) : null}
            </FormActions>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function CustomerStep({
  customer,
  errors,
  onChange,
}: {
  customer: CustomerWizardCustomer;
  errors: Record<string, string>;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField error={errors.firstName} id="firstName" label="First name" required>
          <Input autoComplete="given-name" id="firstName" name="firstName" onChange={onChange} required value={customer.firstName} />
        </FormField>
        <FormField error={errors.lastName} id="lastName" label="Last name" required>
          <Input autoComplete="family-name" id="lastName" name="lastName" onChange={onChange} required value={customer.lastName} />
        </FormField>
        <FormField error={errors.email} id="email" label="Email">
          <Input autoComplete="email" id="email" name="email" onChange={onChange} type="email" value={customer.email} />
        </FormField>
        <FormField error={errors.phone} id="phone" label="Mobile / phone">
          <Input autoComplete="tel" id="phone" name="phone" onChange={onChange} value={customer.phone} />
        </FormField>
        <FormField id="companyName" label="Company / fleet name">
          <Input id="companyName" name="companyName" onChange={onChange} value={customer.companyName} />
        </FormField>
        <FormField id="preferredContactMethod" label="Preferred contact method">
          <select
            className="h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
            id="preferredContactMethod"
            name="preferredContactMethod"
            onChange={onChange}
            value={customer.preferredContactMethod}
          >
            <option value="">Select method</option>
            <option value="email">Email</option>
            <option value="phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </FormField>
      </div>
      <FormField id="address" label="Address">
        <textarea
          className="min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
          id="address"
          name="address"
          onChange={onChange}
          value={customer.address}
        />
      </FormField>
      <FormField id="customerNotes" label="Customer notes">
        <textarea
          className="min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
          id="customerNotes"
          name="notes"
          onChange={onChange}
          value={customer.notes}
        />
      </FormField>
      <p className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground flex items-center">
        <UserRound className="mr-2 inline size-4" aria-hidden="true"/>
        <span>Either an email or phone number is required so the station can send approvals and service updates.</span>
      </p>
    </div>
  );
}

function VehicleStep({
  onChange,
  vehicle,
  errors,
  onLookup,
  lookupLoading,
  lookupError,
  lookupSuccess,
}: {
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  vehicle: CustomerWizardVehicle;
  errors: Record<string, string>;
  onLookup: () => Promise<void>;
  lookupLoading: boolean;
  lookupError: string | null;
  lookupSuccess: string | null;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField error={errors.registrationNumber} id="registrationNumber" label="Registration number" required>
          <Input id="registrationNumber" name="registrationNumber" onChange={onChange} required value={vehicle.registrationNumber} />
        </FormField>
        <FormField error={errors.vin} id="vin" label="VIN">
          <Input id="vin" name="vin" maxLength={17} onChange={onChange} value={vehicle.vin} placeholder="17-character VIN" />
          <Button
          type="button"
          onClick={onLookup}
          disabled={vehicle.vin.length !== 17 || lookupLoading}


          >
            {lookupLoading ? 'Looking up...' : 'Lookup VIN'}
          </Button>
          
          {vehicle.vin.length > 0 && vehicle.vin.length !== 17 && (
            <p className="text-sm text-destructive">
              VIN must be exactly 17 characters ({vehicle.vin.length} provided).
            </p>
          )}

            {lookupError &&(
              <p className="text-sm text-destructive">
                {lookupError}
              </p>
            )}

            {lookupSuccess &&(
              <p className="text-sm text-success">
                {lookupSuccess}
              </p>
            )}
        </FormField>
        <FormField error={errors.mileage} id="mileage" label="Mileage / odometer">
          <Input id="mileage" inputMode="numeric" name="mileage" onChange={onChange} value={vehicle.mileage} />
        </FormField>
        <FormField error={errors.make} id="make" label="Make" required>
          <Input id="make" name="make" onChange={onChange} required value={vehicle.make} />
        </FormField>
        <FormField error={errors.model} id="model" label="Model" required>
          <Input id="model" name="model" onChange={onChange} required value={vehicle.model} />
        </FormField>
        <FormField error={errors.year} id="year" label="Year">
          <Input id="year" inputMode="numeric" name="year" onChange={onChange} value={vehicle.year} />
        </FormField>
        <FormField id="color" label="Color">
          <Input id="color" name="color" onChange={onChange} value={vehicle.color} />
        </FormField>
        <FormField id="engineDetails" label="Engine details">
          <Input id="engineDetails" name="engineDetails" onChange={onChange} value={vehicle.engineDetails} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField id="fuelType" label="Fuel type">
          <select
            className="h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
            id="fuelType"
            name="fuelType"
            onChange={onChange}
            value={vehicle.fuelType}
          >
            <option value="">Select fuel type</option>
            <option value="petrol">Petrol</option>
            <option value="diesel">Diesel</option>
            <option value="hybrid">Hybrid</option>
            <option value="electric">Electric</option>
          </select>
        </FormField>
        <FormField id="transmission" label="Transmission">
          <select
            className="h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
            id="transmission"
            name="transmission"
            onChange={onChange}
            value={vehicle.transmission}
          >
            <option value="">Select transmission</option>
            <option value="manual">Manual</option>
            <option value="automatic">Automatic</option>
          </select>
        </FormField>
      </div>
      <FormField id="vehicleNotes" label="Vehicle notes">
        <textarea
          className="min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-shadow"
          id="vehicleNotes"
          name="notes"
          onChange={onChange}
          value={vehicle.notes}
        />
      </FormField>
      <p className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground flex items-center">
        <Wrench className="mr-2 inline size-4 shrink-0" aria-hidden="true"/>
        <span>Required fields are registration number, make, and model. VIN and mileage improve service-history accuracy.</span>
      </p>
    </div>
  );
}

function ReviewStep({
  customer,
  savedIntake,
  vehicle,
}: {
  customer: CustomerWizardCustomer;
  savedIntake: CustomerVehicleIntake | null;
  vehicle: CustomerWizardVehicle;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ReviewCard
        rows={[
          ['Name', `${customer.firstName} ${customer.lastName}`],
          ['Email', customer.email || 'Not captured'],
          ['Phone', customer.phone || 'Not captured'],
          ['Company', customer.companyName || 'Not captured'],
          ['Contact method', customer.preferredContactMethod || 'Not captured'],
        ]}
        title="Customer summary"
      />
      <ReviewCard
        rows={[
          ['Registration', vehicle.registrationNumber],
          ['Vehicle', `${vehicle.year} ${vehicle.make} ${vehicle.model}`.trim()],
          ['VIN', vehicle.vin || 'Not captured'],
          ['Mileage', vehicle.mileage || 'Not captured'],
          ['Engine', vehicle.engineDetails || 'Not captured'],
        ]}
        title="Vehicle summary"
      />
      {savedIntake ? (
        <p className="rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success lg:col-span-2" role="status">
          Intake {savedIntake.id} was created successfully.
        </p>
      ) : (
        <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground lg:col-span-2">
          Submit to create the customer and vehicle records through the tenant API.
        </p>
      )}
    </div>
  );
}

function ReviewCard({ rows, title }: { rows: [string, string][]; title: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <h2 className="font-semibold text-sm text-foreground">{title}</h2>
      <dl className="mt-4 grid gap-3 text-sm">
        {rows.map(([label, value]) => (
          <div className="grid gap-1" key={label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
            <dd className="font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}


