import type { QueryResultRow } from "pg";

import { pool } from "../config/database.js";

// TypeScript representation of a project row.
export interface ProjectRow extends QueryResultRow {
  id: string;
  name: string;
  created_at: Date;
}

// Create a new project.
export const createProject = async (
  name: string
): Promise<ProjectRow> => {
  const result = await pool.query<ProjectRow>(
    `
      INSERT INTO projects (name)
      VALUES ($1)
      RETURNING id, name, created_at
    `,
    [name]
  );

  return result.rows[0];
};

// Retrieve all projects.
export const findAllProjects = async (): Promise<ProjectRow[]> => {
  const result = await pool.query<ProjectRow>(
    `
      SELECT id, name, created_at
      FROM projects
      ORDER BY created_at DESC
    `
  );

  return result.rows;
};

// Retrieve one project using its UUID.
export const findProjectById = async (
  projectId: string
): Promise<ProjectRow | null> => {
  const result = await pool.query<ProjectRow>(
    `
      SELECT id, name, created_at
      FROM projects
      WHERE id = $1
    `,
    [projectId]
  );

  return result.rows[0] ?? null;
};