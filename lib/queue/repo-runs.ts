import "server-only";

import { Queue } from "bullmq";
import IORedis from "ioredis";

export const REPO_RUN_QUEUE_NAME = "testhub-repo-runs";

export type RepoRunJobData = {
  repoRunId: number;
};

let queue: Queue<RepoRunJobData> | null = null;
let connection: IORedis | null = null;

function getRedisUrl(): string {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    throw new Error("REDIS_URL is not configured. Start Redis and set REDIS_URL.");
  }
  return url;
}

function getQueue(): Queue<RepoRunJobData> {
  if (queue) return queue;
  connection = new IORedis(getRedisUrl(), { maxRetriesPerRequest: null });
  queue = new Queue<RepoRunJobData>(REPO_RUN_QUEUE_NAME, { connection });
  return queue;
}

export async function enqueueRepoRun(repoRunId: number): Promise<void> {
  const q = getQueue();
  await q.add(
    "repo-run",
    { repoRunId },
    {
      jobId: `repo-run-${repoRunId}`,
      removeOnComplete: 1000,
      removeOnFail: 1000,
    },
  );
}
