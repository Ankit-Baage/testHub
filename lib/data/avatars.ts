import "server-only";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  deleteStorageObject,
  isSupabaseStorageEnabled,
  uploadStorageObject,
} from "../storage/supabase";
import {
  avatarExtensionForMime,
  AVATAR_MIME_TYPES,
  detectImageMimeFromBytes,
  MAX_AVATAR_BYTES,
  resolveAvatarAbsolutePath,
} from "./avatar-paths";

export const AVATARS_DIR = path.join(process.cwd(), "data", "uploads", "avatars");

export class AvatarUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AvatarUploadError";
  }
}

export async function saveAvatarFile(input: {
  bytes: Buffer;
  declaredMimeType: string;
}): Promise<string> {
  if (input.bytes.length === 0) {
    throw new AvatarUploadError("Selected image file is empty.");
  }
  if (input.bytes.length > MAX_AVATAR_BYTES) {
    throw new AvatarUploadError("Profile image must be 2 MB or smaller.");
  }

  const detectedMime = detectImageMimeFromBytes(input.bytes);
  if (!detectedMime || !AVATAR_MIME_TYPES.has(detectedMime)) {
    throw new AvatarUploadError("Profile image must be a valid PNG, JPEG, WebP, or GIF file.");
  }

  if (
    input.declaredMimeType &&
    AVATAR_MIME_TYPES.has(input.declaredMimeType.toLowerCase()) &&
    input.declaredMimeType.toLowerCase() !== detectedMime
  ) {
    // Allow JPEG/JPG alias differences, reject genuine mismatches.
    throw new AvatarUploadError("Image content does not match the declared file type.");
  }

  const ext = avatarExtensionForMime(detectedMime);
  if (!ext) {
    throw new AvatarUploadError("Unsupported profile image format.");
  }

  const fileName = `${crypto.randomUUID()}${ext}`;
  const storagePath = `data/uploads/avatars/${fileName}`;
  if (isSupabaseStorageEnabled()) {
    await uploadStorageObject(storagePath, input.bytes, detectedMime);
  } else {
    await fs.mkdir(AVATARS_DIR, { recursive: true });
    const absolute = path.join(AVATARS_DIR, fileName);
    await fs.writeFile(absolute, input.bytes, { flag: "wx" });
  }
  return storagePath;
}

export async function deleteAvatarFile(storagePath: string | null | undefined): Promise<void> {
  if (!storagePath) return;
  if (isSupabaseStorageEnabled()) {
    await deleteStorageObject(storagePath);
    return;
  }
  const absolute = resolveAvatarAbsolutePath(storagePath);
  if (!absolute) return;
  try {
    await fs.unlink(absolute);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== "ENOENT") {
      // Non-fatal cleanup error; don't fail the profile save.
      console.warn("Could not remove old avatar file:", code);
    }
  }
}
