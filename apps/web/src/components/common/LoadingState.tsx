type LoadingStateProps = {
  message?: string;
};

export function LoadingState({ message = "Loading..." }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-black" />
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  );
}
