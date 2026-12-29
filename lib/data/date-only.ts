function partsToDateOnly(year: number, month: number, day: number): string | null {
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

/** Normalizes PostgreSQL DATE values (string or Date) without leaking locale text into UI. */
export function dateOnly(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return null;
    return partsToDateOnly(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }

  const raw = String(value).trim();
  const datePrefix = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(raw);
  if (datePrefix) return partsToDateOnly(Number(datePrefix[1]), Number(datePrefix[2]), Number(datePrefix[3]));

  const parsed = new Date(raw);
  if (!Number.isFinite(parsed.getTime())) return null;
  return partsToDateOnly(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
}
