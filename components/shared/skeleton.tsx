import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen flex-col" role="status" aria-label="Memuat dashboard">
      <div className="h-16 border-b border-white/[0.06] bg-dark-surface-container-lowest/80" />
      <div className="flex flex-1">
        <div className="m-3 w-64 rounded-2xl border border-white/[0.06] bg-dark-surface-container-low/60" />
        <div className="flex-1 p-page-margin">
          <PanelSkeleton />
        </div>
      </div>
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-gutter-xl" role="status" aria-label="Memuat konten">
      <div className="flex flex-col gap-gutter-sm">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-4 w-[28rem] max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}
