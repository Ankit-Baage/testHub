"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";
import { Spinner } from "./Spinner";

export function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-danger-soft hover:text-danger disabled:opacity-60"
    >
      {pending ? (
        <Spinner size="xs" label="Signing out" />
      ) : (
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {pending ? "Signing out..." : "Sign out"}
    </button>
  );
}
