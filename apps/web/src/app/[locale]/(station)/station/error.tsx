'use client';

import { ErrorState } from '@/components/data-display/errorState';

export default function StationError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <ErrorState
        message={
          error?.message ||
          "We couldn't load your station dashboard. Please try again."
        }
        onRetry={reset}
      />
    </div>
  );
}