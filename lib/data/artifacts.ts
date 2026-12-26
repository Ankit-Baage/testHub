import "server-only";

import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { pool } from "../db";
import { isSupabaseStorageEnabled, uploadStorageObject } from "../storage/supabase";
import { resolveArtifactAbsolutePath, safeArtifactExtension, sanitizeOriginalName } from "./artifact-paths";

export { resolveArtifactAbsolutePath, sanitizeOriginalName };

export const ARTIFACTS_DIR = path.join(process.cwd(), "data", "uploads");
export const MAX_ARTIFACT_BYTES = 5 * 1024 * 1024; // 5 MB local-first limit
export const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/csv",
  "application/json",
  "application/pdf",
]);

export type ArtifactRow = {
  id: number;
  storagePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: Date;
};

function mapArtifact(row: Record<string, unknown>): ArtifactRow {
  return {
    id: Number(row.id),
    storagePath: String(row.storage_path),
    originalName: String(row.original_name),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    uploadedBy: String(row.uploaded_by),
    createdAt: row.created_at as Date,
  };
}

export async function saveArtifactFile(input: {
  originalName: string;
  mimeType: string;
  bytes: Buffer;
  uploadedBy: string;
}): Promise<ArtifactRow> {
  if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
    throw new Error("Unsupported file type.");
  }
  if (input.bytes.length > MAX_ARTIFACT_BYTES) {
    throw new Error("File is too large.");
  }
  const storedName = `${crypto.randomUUID()}${safeArtifactExtension(input.originalName, input.mimeType)}`;
  const storagePath = `data/uploads/${storedName}`;
  if (isSupabaseStorageEnabled()) {
    await uploadStorageObject(storagePath, input.bytes, input.mimeType);
  } else {
    await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
    const absolute = path.join(ARTIFACTS_DIR, storedName);
    await fs.writeFile(absolute, input.bytes, { flag: "wx" });
  }

  const result = await pool.query(
    `INSERT INTO artifacts (storage_path, original_name, mime_type, size_bytes, uploaded_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, storage_path, original_name, mime_type, size_bytes, uploaded_by, created_at`,
    [storagePath, sanitizeOriginalName(input.originalName), input.mimeType, input.bytes.length, input.uploadedBy],
  );
  return mapArtifact(result.rows[0]);
}

export async function getArtifactById(id: number): Promise<ArtifactRow | null> {
  const result = await pool.query(
    `SELECT id, storage_path, original_name, mime_type, size_bytes, uploaded_by, created_at
       FROM artifacts WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? mapArtifact(row) : null;
}
