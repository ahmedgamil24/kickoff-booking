import { Skeleton } from "../ui/skeleton";

export function BookingPageSkeleton() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-8 w-64 max-w-full" />
        <Skeleton className="mt-4 h-4 w-full max-w-2xl" />
        <Skeleton className="mt-3 h-4 w-3/4 max-w-xl" />
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-25.5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-4 h-8 w-16" />
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="min-h-97.5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="mt-6 h-4 w-24" />
          <Skeleton className="mt-2 h-12 w-full" />
          <Skeleton className="mt-5 h-4 w-28" />
          <Skeleton className="mt-2 h-12 w-full" />
          <Skeleton className="mt-6 h-12 w-full" />
        </div>
        <div className="min-h-[390px] rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <Skeleton className="h-6 w-40" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-4 w-full" />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="mb-6 h-27.5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-8 w-64 max-w-full" />
      </div>

      <section className="grid gap-6 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-[102px] rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-4 h-8 w-16" />
          </div>
        ))}
      </section>

      <section className="mt-8 h-70 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <Skeleton className="h-7 w-40" />
        <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="grid grid-cols-3 gap-4">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-10 w-full" />
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-9 w-full" />
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8 h-[280px] rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <Skeleton className="h-7 w-40" />
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item}>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-2 h-12 w-full" />
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-3">
          <Skeleton className="h-12 w-36" />
          <Skeleton className="h-12 w-36" />
        </div>
      </section>
    </main>
  );
}

export function AdminSignInSkeleton() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
      <div className="h-97.5 w-full rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-4 w-72 max-w-full" />
        <div className="mt-6 space-y-5">
          {[0, 1].map((item) => (
            <div key={item}>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-2 h-12 w-full" />
            </div>
          ))}
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </main>
  );
}
