export type DirectoryState = 'loading' | 'error' | 'empty' | 'ready';

export function resolveDirectoryState(input: {
  loading: boolean;
  failed: boolean;
  itemCount: number;
}): DirectoryState {
  if (input.loading) return 'loading';
  if (input.failed) return 'error';
  return input.itemCount === 0 ? 'empty' : 'ready';
}

