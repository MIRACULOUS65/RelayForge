
import type { QueryResultRow } from "pg";

import { pool } from "../config/database.js";


// =========================================
// TYPES
// =========================================

export interface ClaimedDeliveryRow extends QueryResultRow {
  id: string;
  event_id: string;
  endpoint_id: string;
  status: "processing";
  locked_at: Date;
  locked_by: string;
  lease_expires_at: Date;
}


export interface DeliveryContext extends QueryResultRow {
  id: string;
  event_id: string;
  endpoint_id: string;

  event_type: string;
  event_data: Record<string, unknown>;
  event_created_at: Date;

  endpoint_url: string;
  endpoint_is_active: boolean;
}


export interface DeliveryAttemptRow extends QueryResultRow {
  attempt_number: number;
}


export interface DeliveryOutcome {
  durationMs: number;
  httpStatusCode: number | null;
  responseBody: string | null;
  errorMessage: string | null;
}

export type DeliveryStatus = "succeeded" | "failed";


// =========================================
// CLAIM PENDING DELIVERIES
// =========================================

export const claimPendingDeliveries = async (
  batchSize: number,
  workerId: string,
  leaseSeconds: number
): Promise<ClaimedDeliveryRow[]> => {

  const result = await pool.query<ClaimedDeliveryRow>(
    `
      WITH candidate_deliveries AS (

        SELECT id

        FROM deliveries

        WHERE
          (
            status = 'pending'
            AND available_at <= NOW()
          )

          OR

          (
            status = 'processing'
            AND lease_expires_at <= NOW()
          )

        ORDER BY

          CASE
            WHEN status = 'pending'
              THEN available_at

            ELSE lease_expires_at
          END,

          created_at ASC,

          id ASC

        LIMIT $1

        FOR UPDATE SKIP LOCKED
      )


      UPDATE deliveries AS d

      SET
        status = 'processing',

        locked_at = NOW(),

        locked_by = $2,

        lease_expires_at =
          NOW() + ($3::INTEGER * INTERVAL '1 second'),

        updated_at = NOW()


      FROM candidate_deliveries AS candidates

      WHERE d.id = candidates.id


      RETURNING
        d.id,
        d.event_id,
        d.endpoint_id,
        d.status,
        d.locked_at,
        d.locked_by,
        d.lease_expires_at
    `,
    [batchSize, workerId, leaseSeconds]
  );

  return result.rows;
};


// =========================================
// GET CLAIMED DELIVERY CONTEXT
// =========================================

export const getClaimedDelivery = async (
  deliveryId: string,
  workerId: string
): Promise<DeliveryContext | null> => {

  const result = await pool.query<DeliveryContext>(
    `
      SELECT
        d.id,
        d.event_id,
        d.endpoint_id,

        e.event_type,
        e.payload AS event_data,
        e.created_at AS event_created_at,

        ep.url AS endpoint_url,
        ep.is_active AS endpoint_is_active

      FROM deliveries d

      INNER JOIN events e
        ON e.id = d.event_id

      INNER JOIN endpoints ep
        ON ep.id = d.endpoint_id

      WHERE d.id = $1

      AND d.status = 'processing'

      AND d.locked_by = $2

      AND d.lease_expires_at > NOW()

      LIMIT 1
    `,
    [deliveryId, workerId]
  );

  return result.rows[0] ?? null;
};


// =========================================
// START DELIVERY ATTEMPT
// =========================================

export const startDeliveryAttempt = async (
  deliveryId: string,
  workerId: string
): Promise<DeliveryAttemptRow | null> => {

  const result = await pool.query<DeliveryAttemptRow>(
    `
      WITH owned_delivery AS (

        UPDATE deliveries

        SET
          attempt_count = attempt_count + 1,

          last_attempt_at = NOW(),

          updated_at = NOW()

        WHERE id = $1

        AND status = 'processing'

        AND locked_by = $2

        AND lease_expires_at > NOW()

        RETURNING
          id,
          attempt_count
      )


      INSERT INTO delivery_attempts (
        delivery_id,
        attempt_number
      )

      SELECT
        id,
        attempt_count

      FROM owned_delivery


      RETURNING
        attempt_number
    `,
    [deliveryId, workerId]
  );

  return result.rows[0] ?? null;
};


// =========================================
// FINISH DELIVERY ATTEMPT
// =========================================

export const finishDeliveryAttempt = async (
  deliveryId: string,
  workerId: string,
  attemptNumber: number,
  status: DeliveryStatus,
  outcome: DeliveryOutcome
): Promise<boolean> => {

  const client = await pool.connect();

  try {

    await client.query("BEGIN");


    // 1. Record the HTTP attempt result.
    const attemptResult = await client.query(
      `
        UPDATE delivery_attempts

        SET
          response_received_at = NOW(),

          duration_ms = $3,

          http_status_code = $4,

          response_body = $5,

          error_message = $6

        WHERE delivery_id = $1

        AND attempt_number = $2

        AND response_received_at IS NULL

        RETURNING id
      `,
      [
        deliveryId,
        attemptNumber,
        outcome.durationMs,
        outcome.httpStatusCode,
        outcome.responseBody,
        outcome.errorMessage,
      ]
    );


    if (attemptResult.rowCount !== 1) {
      throw new Error(
        "Delivery attempt record could not be finalized"
      );
    }


    // 2. Update delivery state only if this worker
    // still owns a valid processing lease.
    const deliveryResult = await client.query(
      `
        UPDATE deliveries

        SET
          status = $3,

          completed_at = NOW(),

          locked_at = NULL,

          locked_by = NULL,

          lease_expires_at = NULL,

          updated_at = NOW()

        WHERE id = $1

        AND status = 'processing'

        AND locked_by = $2

        AND lease_expires_at > NOW()

        RETURNING id
      `,
      [
        deliveryId,
        workerId,
        status,
      ]
    );


    await client.query("COMMIT");


    // false means the worker lost ownership before finalization.
    return deliveryResult.rowCount === 1;

  } catch (error) {

    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error.
    }

    throw error;

  } finally {

    client.release();
  }
};


// =========================================
// CANCEL A CLAIMED DELIVERY
// =========================================

export const cancelClaimedDelivery = async (
  deliveryId: string,
  workerId: string
): Promise<boolean> => {

  const result = await pool.query(
    `
      UPDATE deliveries

      SET
        status = 'cancelled',

        completed_at = NOW(),

        locked_at = NULL,

        locked_by = NULL,

        lease_expires_at = NULL,

        updated_at = NOW()

      WHERE id = $1

      AND status = 'processing'

      AND locked_by = $2

      RETURNING id
    `,
    [deliveryId, workerId]
  );

  return result.rowCount === 1;
};
