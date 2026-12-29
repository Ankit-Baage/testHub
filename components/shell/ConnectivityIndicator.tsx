"use client";

import { useOffline } from "next/offline";
import { Wifi, WifiOff } from "lucide-react";

export function ConnectivityIndicator() {
  const isOffline = useOffline();
  return (
    <span
      role="status"
      aria-live="polite"
      title={isOffline ? "Offline â€” changes will retry when connected" : "Connected to Task Management Center"}
      className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-300 md:inline-flex ${
        isOffline
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      <span className="relative flex h-2 w-2">
        {!isOffline && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            isOffline ? "bg-amber-500" : "bg-emerald-500"
          }`}
        />
      </span>
      {isOffline ? (
        <WifiOff className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Wifi className="h-3 w-3" aria-hidden="true" />
      )}
      {isOffline ? "Offline" : "Online"}
    </span>
  );
}

