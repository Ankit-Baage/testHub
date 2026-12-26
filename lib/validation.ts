// Small, dependency-free validation helpers for server actions.
// They operate on untrusted FormData values and return plain primitive values.

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function readText(
  formData: FormData,
  name: string,
  options: { required?: boolean; max?: number } = {},
): string {
  const raw = formData.get(name);
  if (raw === null) {
    if (options.required) throw new ValidationError(`${name} is required.`);
    return "";
  }
  const value = String(raw).trim();
  if (!value) {
    if (options.required) throw new ValidationError(`${name} is required.`);
    return "";
  }
  if (options.max && value.length > options.max) {
    throw new ValidationError(`${name} must be ${options.max} characters or fewer.`);
  }
  return value;
}

export function readCode(formData: FormData, name: string): string {
  const value = readText(formData, name, { required: true, max: 40 }).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(value)) {
    throw new ValidationError(
      `${name} may contain only letters, numbers, hyphens and underscores.`,
    );
  }
  return value;
}

export function parsePositiveId(value: unknown, name = "id"): number {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) throw new ValidationError(`${name} is invalid.`);
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError(`${name} is invalid.`);
  }
  return id;
}

export function parseOptionalId(value: unknown, name = "id"): number | null {
  const raw = String(value ?? "").trim();
  return raw ? parsePositiveId(raw, name) : null;
}

export function parseIds(values: FormDataEntryValue[] | string[] | null, name: string): number[] {
  const source = values ?? [];
  const ids = source.map((value) => parsePositiveId(value, name));
  return [...new Set(ids)];
}

export function parseEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  name: string,
): T {
  const raw = String(value ?? "").trim();
  if (!allowed.includes(raw as T)) {
    throw new ValidationError(`${name} is invalid.`);
  }
  return raw as T;
}

export function parseDueDate(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new ValidationError("Due date must use YYYY-MM-DD.");
  }
  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) {
    throw new ValidationError("Due date is invalid.");
  }
  return raw;
}

export function parseEmail(value: unknown): string {
  const email = String(value ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new ValidationError("Email is invalid.");
  }
  return email;
}

export function parseYearOfJoining(value: unknown): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}$/.test(raw)) {
    throw new ValidationError("Year of joining must be a 4-digit year.");
  }
  const year = Number(raw);
  const maxYear = new Date().getUTCFullYear() + 1;
  if (!Number.isInteger(year) || year < 1950 || year > maxYear) {
    throw new ValidationError(`Year of joining must be between 1950 and ${maxYear}.`);
  }
  return year;
}
