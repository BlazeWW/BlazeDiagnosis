
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type TenantStatus = 'trial' | 'active' | 'suspended' | 'archived';

type TenantLifecycleActionsProps = {
  tenantId: string;
  currentStatus: TenantStatus;
};

type LifecycleTarget = 'active' | 'suspended';

function getSafeErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Please sign in again to continue.';
    case 403:
      return 'You do not have permission to manage this tenant.';
    case 404:
      return 'This tenant could not be found.';
    case 409:
      return 'This tenant status has changed. Refresh the page and try again.';
    case 422:
      return 'The requested status change is invalid.';
    default:
      return 'Unable to update the tenant status. Please try again.';
  }
}

export function TenantLifecycleActions({
  tenantId,
  currentStatus,
}: TenantLifecycleActionsProps) {
  const router = useRouter();

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changeStatus(status: LifecycleTarget) {
    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/platform/tenants/${tenantId}/lifecycle`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status }),
        },
      );

      if (!response.ok) {
        throw new Error(getSafeErrorMessage(response.status));
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to update the tenant status. Please try again.',
      );
    } finally {
      setIsProcessing(false);
    }
  }

  const canActivate =
    currentStatus === 'trial' || currentStatus === 'suspended';

  const canSuspend =
    currentStatus === 'trial' || currentStatus === 'active';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canActivate && (
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => changeStatus('active')}
          className="rounded-md bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isProcessing ? 'Processing...' : 'Activate'}
        </button>
      )}

      {canSuspend && (
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => changeStatus('suspended')}
          className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isProcessing ? 'Processing...' : 'Suspend'}
        </button>
      )}

      {!canActivate && !canSuspend && (
        <span className="text-sm text-gray-500">
          No lifecycle actions available
        </span>
      )}

      {error && (
        <p role="alert" className="w-full text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
