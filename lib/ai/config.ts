export type AiProvider = "ollama" | "openai-compatible";

export type AiConfig = {
  provider: AiProvider;
  baseUrl: string;
  model: string;
  timeoutMs: number;
};

const DEFAULT_TIMEOUT_MS = 30000;
const MIN_TIMEOUT_MS = 1000;
const MAX_TIMEOUT_MS = 120000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "::ffff:127.0.0.1"]);

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
}

function parseProvider(raw: string | undefined): AiProvider | null {
  const value = (raw ?? "ollama").trim().toLowerCase();
  if (value === "ollama" || value === "openai-compatible") return value;
  return null;
}

/**
 * Local-only AI configuration. Remote hosts are rejected so a typo or copied
 * example cannot silently send project context to an external service.
 */
export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig | null {
  const provider = parseProvider(env.TESTHUB_AI_PROVIDER);
  const rawBase = (env.TESTHUB_AI_BASE_URL ?? "").trim();
  const model = (env.TESTHUB_AI_MODEL ?? "").trim();
  if (!provider || !rawBase || !model) return null;

  let url: URL;
  try {
    url = new URL(rawBase);
  } catch {
    return null;
  }
  const allowRemote = env.TESTHUB_AI_ALLOW_REMOTE === "true";
  if (allowRemote) {
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) {
      return null;
    }
  } else {
    if (url.protocol !== "http:" || url.username || url.password || url.pathname !== "/") return null;
    if (!LOOPBACK_HOSTS.has(normalizeHost(url.hostname))) return null;
  }

  const timeoutRaw = Number(env.TESTHUB_AI_TIMEOUT_MS ?? "");
  const timeoutMs = Number.isFinite(timeoutRaw) && timeoutRaw > 0
    ? Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.floor(timeoutRaw)))
    : DEFAULT_TIMEOUT_MS;

  return {
    provider,
    baseUrl: rawBase.replace(/\/+$/, ""),
    model,
    timeoutMs,
  };
}
