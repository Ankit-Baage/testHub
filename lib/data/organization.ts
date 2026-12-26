import "server-only";

import { pool } from "../db";

export async function getDefaultOrganizationId(): Promise<number> {
  const result = await pool.query(
    `SELECT id FROM organizations WHERE is_active = TRUE ORDER BY id ASC LIMIT 1`,
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("No active organization found. Run db:setup.");
  }
  return Number(row.id);
}
