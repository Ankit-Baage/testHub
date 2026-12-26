// Shared between the test-cases filter UI and its tests.
// Returns the target URL only when the project filter actually changed;
// null means "no navigation" so no extra server query is triggered.
export function testCasesFilterHref(selected: string, currentProjectId?: number): string | null {
  const next = /^\d+$/.test(selected.trim()) ? selected.trim() : "";
  const current = currentProjectId ? String(currentProjectId) : "";
  if (next === current) return null;
  return next ? `/test-cases?projectId=${encodeURIComponent(next)}` : "/test-cases";
}
