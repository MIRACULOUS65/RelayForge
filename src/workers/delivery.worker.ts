
import { randomUUID } from "node:crypto";

import { hostname } from "node:os";

import { pool } from "../config/database.js";

import { workerConfig } from "../config/worker.js";

import {
  claimPendingDeliveries,
  getClaimedDelivery,
  startDeliveryAttempt,
  finishDeliveryAttempt,
  cancelClaimedDelivery,
} from "../repositories/delivery.repository.js";

import {
  deliverWebhook,
} from "../services/webhook-delivery.service.js";

import {
  closeOutboundHttpClient,
} from "../services/outbound-http.service.js";


// =========================================
// WORKER IDENTITY
// =========================================

const workerId =
  `relayforge-${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`;


// =========================================
// SHUTDOWN MANAGEMENT
// =========================================

let isShuttingDown = false;

const requestShutdown = (): void => {

  if (isShuttingDown) {
    return;
  }

  console.log(
    "\nShutdown requested. Finishing active deliveries..."
  );

  isShuttingDown = true;
};

process.once("SIGINT", requestShutdown);

process.once("SIGTERM", requestShutdown);


// =========================================
// SLEEP HELPER
// =========================================

const sleep = (
  milliseconds: number
): Promise<void> => {

  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
};


// =========================================
// PROCESS ONE DELIVERY
// =========================================

const processDelivery = async (
  deliveryId: string
): Promise<void> => {

  try {

    console.log(
      `\n[${workerId}] Processing delivery: ${deliveryId}`
    );


    // 1. Retrieve the claimed delivery context.
    const delivery = await getClaimedDelivery(
      deliveryId,
      workerId
    );


    if (!delivery) {

      console.log(
        `[${deliveryId}] Worker ownership lost or lease expired. Skipping.`
      );

      return;
    }


    // 2. Check whether the endpoint is still active.
    if (!delivery.endpoint_is_active) {

      const cancelled = await cancelClaimedDelivery(
        deliveryId,
        workerId
      );

      console.log(
        `[${deliveryId}] Endpoint inactive. ${
          cancelled ? "Delivery cancelled." : "Ownership lost."
        }`
      );

      return;
    }


    // 3. Create a delivery-attempt record before
    // sending the outbound HTTP request.
    const attempt = await startDeliveryAttempt(
      deliveryId,
      workerId
    );


    if (!attempt) {

      console.log(
        `[${deliveryId}] Unable to start attempt. Ownership may have expired.`
      );

      return;
    }


    console.log(
      `[${deliveryId}] Starting HTTP attempt #${attempt.attempt_number}`
    );


    // 4. Send the actual webhook.
    const outcome = await deliverWebhook(
      delivery.endpoint_url,

      delivery.id,

      delivery.event_id,

      delivery.event_type,

      delivery.event_data,

      delivery.event_created_at
    );


    // 5. Determine whether the destination acknowledged
    // the delivery successfully.
    const succeeded =
      outcome.errorMessage === null &&
      outcome.httpStatusCode !== null &&
      outcome.httpStatusCode >= 200 &&
      outcome.httpStatusCode < 300;


    const finalStatus = succeeded
      ? "succeeded"
      : "failed";


    // 6. Persist the HTTP result and transition the delivery.
    const ownershipRetained = await finishDeliveryAttempt(
      deliveryId,

      workerId,

      attempt.attempt_number,

      finalStatus,

      outcome
    );


    if (!ownershipRetained) {

      console.warn(
        `[${deliveryId}] HTTP request finished, but worker ownership was lost before finalization.`
      );

      return;
    }


    // 7. Log the result without logging payloads or secrets.
    if (succeeded) {

      console.log(
        `[${deliveryId}] DELIVERY SUCCEEDED | HTTP ${outcome.httpStatusCode} | ${outcome.durationMs}ms`
      );

    } else {

      console.error(
        `[${deliveryId}] DELIVERY FAILED | HTTP ${
          outcome.httpStatusCode ?? "NETWORK ERROR"
        } | ${outcome.errorMessage}`
      );
    }

  } catch (error) {

    // Unexpected infrastructure errors are logged.
    // The processing lease will allow recovery if the
    // delivery remains unfinished.
    console.error(
      `[${deliveryId}] Unexpected processing error:`,
      error
    );
  }
};


// =========================================
// WORKER LOOP
// =========================================

const startWorker = async (): Promise<void> => {

  console.log("\n====================================");
  console.log("RELAYFORGE DELIVERY WORKER");
  console.log("====================================\n");

  console.log("Worker ID:", workerId);

  console.log(
    "Batch size:",
    workerConfig.batchSize
  );

  console.log(
    "HTTP timeout:",
    `${workerConfig.requestTimeoutMs}ms`
  );

  console.log(
    "Queue polling interval:",
    `${workerConfig.pollIntervalMs}ms`
  );


  // Verify database connection.
  await pool.query("SELECT 1");

  console.log("\nConnected to Neon PostgreSQL.");


  // Continuously poll the queue.
  while (!isShuttingDown) {

    try {

      // 1. Claim available jobs.
      const deliveries = await claimPendingDeliveries(
        workerConfig.batchSize,

        workerId,

        workerConfig.leaseSeconds
      );


      // 2. If no jobs exist, wait and poll again.
      if (deliveries.length === 0) {

        await sleep(workerConfig.pollIntervalMs);

        continue;
      }


      console.log(
        `\n[${workerId}] Claimed ${deliveries.length} delivery job(s).`
      );


      // 3. Process the batch concurrently.
      await Promise.allSettled(
        deliveries.map((delivery) =>
          processDelivery(delivery.id)
        )
      );


      console.log(
        `\n[${workerId}] Batch processing completed.`
      );

    } catch (error) {

      console.error(
        `[${workerId}] Worker loop error:`,
        error
      );

      // Avoid aggressively polling after database errors.
      await sleep(workerConfig.pollIntervalMs);
    }
  }


  console.log(
    `\n[${workerId}] Worker loop stopped.`
  );
};


// =========================================
// START AND CLEAN UP
// =========================================

const main = async (): Promise<void> => {

  try {

    await startWorker();

  } finally {

    console.log("\nClosing outbound HTTP connections...");

    await closeOutboundHttpClient();

    console.log("Closing PostgreSQL connection pool...");

    await pool.end();

    console.log("RelayForge worker stopped.");
  }
};


void main().catch((error: unknown) => {

  console.error("Fatal worker error:", error);

  process.exitCode = 1;
});
