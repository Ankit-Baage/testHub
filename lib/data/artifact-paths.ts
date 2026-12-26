import path from "node:path";

export function sanitizeOriginalName(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-() ]+/g, "_").trim();
  return base.slice(0, 180) || "evidence";
}

export function resolveArtifactAbsolutePath(storagePath: string): string | null {
  const normalized = storagePath.replace(/\\/g, "/");
  if (!normalized.startsWith("data/uploads/")) return null;
  const fileName = path.basename(normalized);
  if (!fileName || fileName === "." || fileName === "..") return null;
  const absolute = path.join(process.cwd(), "data", "uploads", fileName);
  const root = path.join(process.cwd(), "data", "uploads");
  if (!absolute.startsWith(root + path.sep)) return null;
  return absolute;
}

export function safeArtifactExtension(originalName: string, mimeType: string): string {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const allowed = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".txt", ".csv", ".json", ".pdf", ".log"]);
  if (ext && allowed.has(ext)) return ext;
  const byMime: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "text/plain": ".txt",
    "text/csv": ".csv",
    "application/json": ".json",
    "application/pdf": ".pdf",
  };
  return byMime[mimeType] ?? ".bin";
}
