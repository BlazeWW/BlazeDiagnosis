'use client';

import { useRef, useState } from 'react';

type ErrorStateProps = {
  message?: string;
  onRetry?: () => void | Promise<void>;
};

export function ErrorState({
  message = 'Something went wrong. Please try again.',
  onRetry,
}: ErrorStateProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const retryInFlight = useRef(false);

  async function handleRetry() {
    if (!onRetry || retryInFlight.current) return;

    retryInFlight.current = true;
    setIsRetrying(true);

    try {
      await onRetry();
    } finally {
      retryInFlight.current = false;
      setIsRetrying(false);
    }
  }

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 p-5 text-center sm:p-8"
    >
      <h3 className="font-semibold text-destructive">
        Unable to load information
      </h3>

      <p className="text-sm text-muted-foreground">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={handleRetry}
          disabled={isRetrying}
          aria-busy={isRetrying}
          className="w-full rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {isRetrying ? 'Retrying...' : 'Try again'}
        </button>
      )}
    </div>
  );
}

