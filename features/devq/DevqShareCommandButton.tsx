"use client";

import { useState } from "react";
import { Check, Clipboard } from "lucide-react";

export function DevqShareCommandButton({ projectCode, moduleCode, compact = false }: { projectCode: string; moduleCode?: string | null; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const command = `npx devq share --project ${projectCode}${moduleCode ? ` --module ${moduleCode}` : ""}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return <button type="button" onClick={copy} title={command} className={`ui-btn-secondary min-h-9 ${compact ? "px-2.5 text-xs" : "px-3 text-sm"}`}>
    {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Clipboard className="h-4 w-4" aria-hidden="true" />}
    {copied ? "Copied" : "Copy DevQ share command"}
  </button>;
}
