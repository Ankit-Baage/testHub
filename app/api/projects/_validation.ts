export function parseText(
  value: unknown,
  name: string,
  max: number,
  required = true,
): string {
  const text = String(value ?? "").trim();
  if (!text) {
    if (required) throw new Error(`${name} is required.`);
    return "";
  }
  if (text.length > max) throw new Error(`${name} is too long.`);
  return text;
}

export function parseCode(value: unknown, name: string): string {
  const code = parseText(value, name, 40, true).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code)) {
    throw new Error(`${name} may contain only letters, numbers, hyphens and underscores.`);
  }
  return code;
}

export function parseId(value: unknown, name = "id"): number {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) throw new Error(`${name} is invalid.`);
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`${name} is invalid.`);
  return n;
}

export function parseOptionalDate(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("dueDate must use YYYY-MM-DD.");
  return raw;
}
