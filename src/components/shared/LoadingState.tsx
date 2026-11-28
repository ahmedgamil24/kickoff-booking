import { Skeleton } from "../ui/skeleton";

type LoadingStateProps = {
  message?: string;
};

export function LoadingState({ message }: LoadingStateProps) {
  return (
    <div
      className="flex h-50 flex-col items-start justify-center gap-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
      aria-label={message}
    >
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
