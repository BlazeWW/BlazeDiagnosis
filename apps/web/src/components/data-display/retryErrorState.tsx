

'use client';

import { useRouter } from 'next/navigation';

import { ErrorState } from '@/components/data-display/errorState';

type RetryErrorStateProps = {
  title?: string;
  message: string;
};

export function RetryErrorState({
  title,
  message,
}: RetryErrorStateProps) {
  const router = useRouter();

  return (
    <ErrorState
      title={title}
      message={message}
      onRetry={() => router.refresh()}
    />
  );
}
