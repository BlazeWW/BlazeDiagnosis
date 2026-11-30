
'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

function getSafeErrorMessage(status: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'Please check the tenant details and try again.';
    case 401:
      return 'Please sign in again to continue.';
    case 403:
      return 'You do not have permission to create tenants.';
    case 409:
      return 'A tenant with this slug may already exist. Choose another slug.';
    default:
      return 'Unable to create the tenant. Please try again.';
  }
}

export function TenantCreateForm() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [legalName, setLegalName] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setSuccess(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();
    const trimmedLegalName = legalName.trim();

    if (!trimmedName || !trimmedSlug) {
      setError('Tenant name and slug are required.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/platform/tenants', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: trimmedName,
          slug: trimmedSlug,
          ...(trimmedLegalName
            ? { legalName: trimmedLegalName }
            : {}),
        }),
      });

      if (!response.ok) {
        throw new Error(getSafeErrorMessage(response.status));
      }

      setName('');
      setSlug('');
      setLegalName('');
      setSuccess('Tenant created successfully.');

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to create the tenant. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border p-5"
    >
      <div>
        <h2 className="text-lg font-semibold">Create tenant</h2>
        <p className="text-sm text-gray-500">
          Register a new service station or business tenant.
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="tenant-name" className="text-sm font-medium">
          Tenant name
        </label>
        <input
          id="tenant-name"
          name="name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={120}
          disabled={isSubmitting}
          placeholder="Example Service Centre"
          className="w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="tenant-slug" className="text-sm font-medium">
          Tenant slug
        </label>
        <input
          id="tenant-slug"
          name="slug"
          type="text"
          value={slug}
          onChange={(event) =>
            setSlug(
              event.target.value
                .toLowerCase()
                .replace(/\s+/g, '-'),
            )
          }
          required
          maxLength={120}
          disabled={isSubmitting}
          placeholder="example-service-centre"
          className="w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
        />
        <p className="text-xs text-gray-500">
          Use a unique URL-friendly identifier.
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="tenant-legal-name" className="text-sm font-medium">
          Legal name (optional)
        </label>
        <input
          id="tenant-legal-name"
          name="legalName"
          type="text"
          value={legalName}
          onChange={(event) => setLegalName(event.target.value)}
          maxLength={200}
          disabled={isSubmitting}
          placeholder="Example Service Centre (Pty) Ltd"
          className="w-full rounded-md border px-3 py-2 text-sm disabled:opacity-50"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="text-sm text-green-700">
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? 'Creating tenant...' : 'Create tenant'}
      </button>
    </form>
  );
}
