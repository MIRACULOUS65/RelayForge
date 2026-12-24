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




export const deactivateEndpointById = async (
  endpointId: string,
  projectId: string
): Promise<EndpointRow | null> => {

  const client = await pool.connect();

  try {

    await client.query("BEGIN");

    // 1. Deactivate the endpoint.
    const endpointResult = await client.query<EndpointRow>(
      `
        UPDATE endpoints

        SET is_active = FALSE

        WHERE id = $1
        AND project_id = $2
        AND is_active = TRUE

        RETURNING
          id,
          project_id,
          url,
          description,
          is_active,
          created_at
      `,
      [endpointId, projectId]
    );

    const endpoint = endpointResult.rows[0];

    if (!endpoint) {
      await client.query("ROLLBACK");

      return null;
    }

    // 2. Cancel its pending deliveries.
    await client.query(
      `
        UPDATE deliveries

        SET
          status = 'cancelled',
          completed_at = NOW(),
          updated_at = NOW()

        WHERE endpoint_id = $1
        AND status = 'pending'
      `,
      [endpointId]
    );

    await client.query("COMMIT");

    return endpoint;

  } catch (error) {

    await client.query("ROLLBACK");

    throw error;

  } finally {

    client.release();
  }
};

