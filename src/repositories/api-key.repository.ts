import type { QueryResultRow } from "pg";

import { pool } from "../config/database.js";

export interface ApiKeyRow extends QueryResultRow {
  id: string;
  project_id: string;
  key_id: string;
  key_hash: string;
}

// Find an API key that has not been revoked or expired.
export const findUsableApiKeyByKeyId = async (
  keyId: string
): Promise<ApiKeyRow | null> => {
  const result = await pool.query<ApiKeyRow>(
    `
      SELECT
        id,
        project_id,
        key_id,
        key_hash

      FROM api_keys

      WHERE key_id = $1

      AND revoked_at IS NULL

      AND (
        expires_at IS NULL
        OR expires_at > NOW()
      )

      LIMIT 1
    `,
    [keyId]
  );

  return result.rows[0] ?? null;
};