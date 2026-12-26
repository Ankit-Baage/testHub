"use client";

import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";

export function OfflineBanner() {
  const isOffline = useOffline();

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[100] flex justify-center px-4 transition-all duration-300 ease-out ${
        isOffline ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
      }`}
    >
      <div
        role="status"
        className="pointer-events-auto mt-3 inline-flex items-center gap-2.5 rounded-full border border-amber-300/60 bg-slate-900/95 px-4 py-2 text-xs font-medium text-amber-100 shadow-xl shadow-slate-900/20 backdrop-blur-md"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
        </span>
        <WifiOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        <span>Offline — pending actions will retry automatically when the connection returns.</span>
      </div>
    </div>
  );
}
