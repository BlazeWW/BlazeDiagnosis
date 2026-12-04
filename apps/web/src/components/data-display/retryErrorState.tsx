
'use client';

import { useRouter } from 'next/navigation';

import { ErrorState } from '@/components/data-display/errorState';

type RetryErrorStateProps = {
  message: string;
};

export function RetryErrorState({
  message,
}: RetryErrorStateProps) {
  const router = useRouter();

  return (
    <ErrorState
      message={message}
      onRetry={() => router.refresh()}
    />
  );
}
