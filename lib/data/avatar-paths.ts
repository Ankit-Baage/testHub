import path from "node:path";

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export const AVATAR_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export function avatarExtensionForMime(mimeType: string): string | null {
  return EXT_BY_MIME[mimeType.toLowerCase()] ?? null;
}

export function avatarMimeForPath(storagePath: string): string {
  const ext = path.extname(storagePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

/**
 * Verifies the uploaded image's leading magic bytes match an allowed raster
 * image format so spoofed Content-Type headers are rejected.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function resolveAvatarAbsolutePath(storagePath: string): string | null {
  const normalized = storagePath.replace(/\\/g, "/");
  const prefix = "data/uploads/avatars/";
  if (!normalized.startsWith(prefix)) return null;
  const fileName = normalized.slice(prefix.length);
  if (!fileName || fileName.includes("/") || fileName === "." || fileName === "..") return null;
  if (!/^[A-Za-z0-9._-]+$/.test(fileName)) return null;
  const root = path.join(process.cwd(), "data", "uploads", "avatars");
  const absolute = path.join(root, fileName);
  if (!absolute.startsWith(root + path.sep)) return null;
  return absolute;
}

export function avatarUrlForUser(
  userId: string | number,
  avatarPath: string | null | undefined,
  updatedAt?: Date | string | null,
): string | null {
  if (!avatarPath) return null;
  const version = updatedAt ? new Date(updatedAt).getTime() : 0;
  return `/api/profile/avatar/${userId}${version ? `?v=${version}` : ""}`;
}
