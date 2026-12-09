'use client';

import { ErrorState } from '@/components/data-display/errorState';

export default function CustomerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <ErrorState
        message="We couldn't load your customer workspace. Please try again."
        onRetry={reset}
      />
    </div>
  );
}

