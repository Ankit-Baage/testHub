"use client";

import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";
import { DashboardSkeleton, HeroSkeleton, StatSkeleton, TableSkeleton } from "./Skeleton";

type Props = {
  variant?: "page" | "dashboard" | "table" | "hero";
  cards?: number;
  rows?: number;
  cols?: number;
};

function OfflineNotice() {
  return (
    <div
      role="status"
      className="animate-scale-in mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 shadow-sm"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
      </span>
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Waiting for connection — this section will load automatically when you&rsquo;re back online.</span>
    </div>
  );
}

export function ConnectivityFallback({ variant = "page", cards = 3, rows = 5, cols = 5 }: Props) {
  const isOffline = useOffline();

  return (
    <div className="space-y-6" aria-busy="true" aria-label={isOffline ? "Waiting for connection" : "Loading content"}>
      {isOffline && <OfflineNotice />}
      {variant === "dashboard" ? (
        <DashboardSkeleton />
      ) : variant === "table" ? (
        <div className="ui-card overflow-hidden">
          <TableSkeleton rows={rows} cols={cols} />
        </div>
      ) : variant === "hero" ? (
        <HeroSkeleton />
      ) : (
        <>
          <StatSkeleton count={cards} />
          <div className="ui-card overflow-hidden">
            <TableSkeleton rows={rows} cols={cols} />
          </div>
        </>
      )}
    </div>
  );
}
