import "server-only";

import { Queue } from "bullmq";
import IORedis from "ioredis";

export const RUN_QUEUE_NAME = "testhub-runs";

export type RunJobData = {
  runId: number;
};

let queue: Queue<RunJobData> | null = null;
let connection: IORedis | null = null;

function getRedisUrl(): string {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new Error("REDIS_URL is not configured. Start Redis and set REDIS_URL.");
  }
  return url;
}

function getQueue(): Queue<RunJobData> {
  if (queue) return queue;
  connection = new IORedis(getRedisUrl(), { maxRetriesPerRequest: null });
  queue = new Queue<RunJobData>(RUN_QUEUE_NAME, { connection });
  return queue;
}

export async function enqueueRun(runId: number): Promise<void> {
  const q = getQueue();
  await q.add("run", { runId }, {
    jobId: `run-${runId}`,
    removeOnComplete: 1000,
    removeOnFail: 1000,
  });
}

export type AllowedRunCommand = {
  label: string;
  command: string;
  workingDirectory?: string;
};

export function getAllowedRunCommands(): AllowedRunCommand[] {
  const raw = process.env.TESTHUB_ALLOWED_RUN_COMMANDS?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: AllowedRunCommand[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const label = String(obj.label ?? "").trim();
      const command = String(obj.command ?? "").trim();
      const workingDirectory = String(obj.workingDirectory ?? "").trim();
      if (!label || !command) continue;
      out.push({ label, command, workingDirectory: workingDirectory || undefined });
    }
    return out;
  } catch {
    return [];
  }
}
