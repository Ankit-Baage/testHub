function getStorageConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "testhub-uploads";
  if (!url || !key) return null;
  return { url, key, bucket };
}

export function isSupabaseStorageEnabled(): boolean {
  return getStorageConfig() !== null;
}

function toObjectKey(storagePath: string): string {
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const stripped = normalized.startsWith("data/uploads/")
    ? normalized.slice("data/uploads/".length)
    : normalized;
  return stripped
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export async function uploadStorageObject(
  storagePath: string,
  bytes: Buffer | Uint8Array,
  contentType: string,
): Promise<void> {
  const cfg = getStorageConfig();
  if (!cfg) {
    throw new Error("Supabase Storage is not configured.");
  }
  const objectKey = toObjectKey(storagePath);
  const res = await fetch(
    `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectKey}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        apikey: cfg.key,
        "Content-Type": contentType || "application/octet-stream",
        "x-upsert": "true",
      },
      body: new Uint8Array(bytes),
    },
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase Storage upload failed (${res.status}): ${detail.slice(0, 200)}`);
  }
}

export async function downloadStorageObject(storagePath: string): Promise<Uint8Array | null> {
  const cfg = getStorageConfig();
  if (!cfg) return null;
  const objectKey = toObjectKey(storagePath);
  const res = await fetch(
    `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectKey}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        apikey: cfg.key,
      },
      cache: "no-store",
    },
  );
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) {
    throw new Error(`Supabase Storage download failed (${res.status})`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

export async function deleteStorageObject(storagePath: string): Promise<void> {
  const cfg = getStorageConfig();
  if (!cfg) return;
  const objectKey = toObjectKey(storagePath);
  try {
    await fetch(
      `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectKey}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${cfg.key}`,
          apikey: cfg.key,
        },
      },
    );
  } catch (error) {
    console.warn("Supabase Storage delete warning:", error);
  }
}
