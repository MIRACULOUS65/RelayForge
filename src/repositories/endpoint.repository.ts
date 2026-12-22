import type { QueryResultRow } from "pg";

import { pool } from "../config/database.js";

// TypeScript representation of an endpoint row.
export interface EndpointRow extends QueryResultRow {
  id: string;
  project_id: string;
  url: string;
  description: string | null;
  is_active: boolean;
  created_at: Date;
}

// Register a new endpoint for a project.
export const createEndpoint = async (
  projectId: string,
  url: string,
  description?: string
): Promise<EndpointRow> => {
  const result = await pool.query<EndpointRow>(
    `
      INSERT INTO endpoints (
        project_id,
        url,
        description
      )
      VALUES ($1, $2, $3)
      RETURNING
        id,
        project_id,
        url,
        description,
        is_active,
        created_at
    `,
    [projectId, url, description ?? null]
  );

  return result.rows[0];
};

// Retrieve all endpoints belonging to a project.
export const findEndpointsByProjectId = async (
  projectId: string
): Promise<EndpointRow[]> => {
  const result = await pool.query<EndpointRow>(
    `
      SELECT
        id,
        project_id,
        url,
        description,
        is_active,
        created_at
      FROM endpoints
      WHERE project_id = $1
      ORDER BY created_at DESC
    `,
    [projectId]
  );

  return result.rows;
};

// Delete an endpoint using its UUID.
export const deleteEndpointById = async (
  endpointId: string
): Promise<EndpointRow | null> => {
  const result = await pool.query<EndpointRow>(
    `
      DELETE FROM endpoints
      WHERE id = $1
      RETURNING
        id,
        project_id,
        url,
        description,
        is_active,
        created_at
    `,
    [endpointId]
  );

  return result.rows[0] ?? null;
};