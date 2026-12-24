
import type { QueryResultRow } from "pg";

import { pool } from "../config/database.js";


// Represents an event retrieved from PostgreSQL.
export interface EventRow extends QueryResultRow {
  id: string;
  project_id: string;
  type: string;
  data: Record<string, unknown>;
  created_at: Date;
}


// Result of event creation.
export interface CreateEventResult {
  event: EventRow;
  replayed: boolean;
  requestMatches: boolean;
  deliveryCount: number;
}


interface ExistingEventRow extends EventRow {
  request_matches: boolean;
}


// =========================================
// CREATE EVENT + DELIVERY JOBS ATOMICALLY
// =========================================

export const createEvent = async (
  projectId: string,
  eventType: string,
  data: Record<string, unknown>,
  idempotencyKey: string | null
): Promise<CreateEventResult> => {

  // Acquire one PostgreSQL client.
  const client = await pool.connect();

  const serializedData = JSON.stringify(data);

  try {

    // BEGIN TRANSACTION
    await client.query("BEGIN");


    // -------------------------------------
    // 1. INSERT EVENT
    // -------------------------------------

    const insertResult = await client.query<EventRow>(
      `
        INSERT INTO events (
          project_id,
          event_type,
          payload,
          idempotency_key
        )

        VALUES ($1, $2, $3::jsonb, $4)

        ON CONFLICT (project_id, idempotency_key)
        DO NOTHING

        RETURNING
          id,
          project_id,
          event_type AS type,
          payload AS data,
          created_at
      `,
      [
        projectId,
        eventType,
        serializedData,
        idempotencyKey,
      ]
    );


    const insertedEvent = insertResult.rows[0];


    // -------------------------------------
    // 2. NEW EVENT CREATED
    // -------------------------------------

    if (insertedEvent) {

      // Find all active endpoints belonging to
      // this project and create delivery jobs.
      const deliveryResult = await client.query<{ id: string }>(
        `
          INSERT INTO deliveries (
            event_id,
            endpoint_id
          )

          SELECT
            $1,
            endpoints.id

          FROM endpoints

          WHERE endpoints.project_id = $2
          AND endpoints.is_active = TRUE

          ON CONFLICT (event_id, endpoint_id)
          DO NOTHING

          RETURNING id
        `,
        [
          insertedEvent.id,
          projectId,
        ]
      );


      const deliveryCount =
        deliveryResult.rowCount ?? deliveryResult.rows.length;


      // Commit event and delivery records together.
      await client.query("COMMIT");


      return {
        event: insertedEvent,
        replayed: false,
        requestMatches: true,
        deliveryCount,
      };
    }


    // -------------------------------------
    // 3. HANDLE IDEMPOTENCY REPLAY
    // -------------------------------------

    if (idempotencyKey === null) {
      throw new Error(
        "Unexpected event insertion conflict without an idempotency key"
      );
    }


    // Retrieve the existing event.
    const existingResult =
      await client.query<ExistingEventRow>(
        `
          SELECT
            id,
            project_id,
            event_type AS type,
            payload AS data,
            created_at,

            (
              event_type = $3
              AND payload = $4::jsonb
            ) AS request_matches

          FROM events

          WHERE project_id = $1
          AND idempotency_key = $2

          FOR UPDATE
        `,
        [
          projectId,
          idempotencyKey,
          eventType,
          serializedData,
        ]
      );


    const existingEvent = existingResult.rows[0];

    if (!existingEvent) {
      throw new Error(
        "Existing event could not be retrieved"
      );
    }


    // Find how many delivery records already exist.
    const countResult = await client.query<{
      delivery_count: number;
    }>(
      `
        SELECT COUNT(*)::int AS delivery_count

        FROM deliveries

        WHERE event_id = $1
      `,
      [existingEvent.id]
    );


    const deliveryCount =
      countResult.rows[0].delivery_count;


    // Finish the transaction.
    await client.query("COMMIT");


    // Remove internal comparison field.
    const {
      request_matches: requestMatches,
      ...event
    } = existingEvent;


    return {
      event,
      replayed: true,
      requestMatches,
      deliveryCount,
    };

  } catch (error) {

    // Roll back all unsuccessful operations.
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error.
    }

    throw error;

  } finally {

    // Return the connection to the pool.
    client.release();
  }
};


// =========================================
// RETRIEVE EVENT BY ID AND PROJECT
// =========================================

export const findEventById = async (
  eventId: string,
  projectId: string
): Promise<EventRow | null> => {

  const result = await pool.query<EventRow>(
    `
      SELECT
        id,
        project_id,
        event_type AS type,
        payload AS data,
        created_at

      FROM events

      WHERE id = $1
      AND project_id = $2

      LIMIT 1
    `,
    [
      eventId,
      projectId,
    ]
  );

  return result.rows[0] ?? null;
};
