import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen flex-col" role="status" aria-label="Memuat dashboard">
      <div className="h-14 border-b border-dark-outline-variant bg-dark-surface-container-low" />
      <div className="h-11 border-b border-dark-outline-variant bg-dark-surface-container-low" />
      <div className="flex flex-1">
        <div className="w-64 border-r border-dark-outline-variant bg-dark-surface-container-low" />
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
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
