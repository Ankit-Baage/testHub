import { Pool } from "pg";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

function buildPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  const isRemote =
    Boolean(connectionString) &&
    !/localhost|127\.0\.0\.1|::1/i.test(connectionString ?? "");
  const maxConnections = Number(process.env.PG_POOL_MAX ?? "");

  return new Pool({
    connectionString,
    max: Number.isFinite(maxConnections) && maxConnections > 0 ? maxConnections : 5,
    ssl: isRemote ? { rejectUnauthorized: false } : undefined,
  });
}

export const pool = globalForPg.pgPool ?? buildPool();

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;
