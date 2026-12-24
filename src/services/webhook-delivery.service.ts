
import type { Response } from "undici";

import { workerConfig } from "../config/worker.js";

import {
  sendWebhookRequest,
} from "./outbound-http.service.js";

import type {
  DeliveryOutcome,
} from "../repositories/delivery.repository.js";


// Maximum destination response body we retain.
const MAX_RESPONSE_BYTES = 4096;


// Read only a bounded amount of response data.
const readLimitedResponseBody = async (
  response: Response
): Promise<string | null> => {

  const reader = response.body?.getReader();

  if (!reader) {
    return null;
  }

  const chunks: Buffer[] = [];

  let totalBytes = 0;

  try {

    while (totalBytes < MAX_RESPONSE_BYTES) {

      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const remaining =
        MAX_RESPONSE_BYTES - totalBytes;

      const selectedChunk =
        value.byteLength > remaining
          ? value.subarray(0, remaining)
          : value;

      chunks.push(Buffer.from(selectedChunk));

      totalBytes += selectedChunk.byteLength;

      // Stop reading if the destination sends more
      // data than we intend to store.
      if (value.byteLength > remaining) {

        await reader.cancel();

        break;
      }
    }

  } finally {

    reader.releaseLock();
  }

  if (totalBytes === 0) {
    return null;
  }

  return Buffer.concat(chunks).toString("utf8");
};


// Convert an unknown exception to a bounded message.
const getErrorMessage = (error: unknown): string => {

  if (error instanceof Error) {
    return `${error.name}: ${error.message}`.slice(0, 1000);
  }

  return "Unknown outbound HTTP error";
};


// =========================================
// SEND ACTUAL WEBHOOK REQUEST
// =========================================

export const deliverWebhook = async (
  endpointUrl: string,
  deliveryId: string,
  eventId: string,
  eventType: string,
  eventData: Record<string, unknown>,
  eventCreatedAt: Date
): Promise<DeliveryOutcome> => {

  const startedAt = Date.now();

  let httpStatusCode: number | null = null;

  let responseBody: string | null = null;

  try {

    // Build the webhook event envelope.
    const payload = {
      id: eventId,

      type: eventType,

      createdAt: eventCreatedAt,

      data: eventData,
    };


    // Add useful delivery metadata headers.
    const headers = {
      "X-RelayForge-Event-Id": eventId,

      "X-RelayForge-Delivery-Id": deliveryId,

      "X-RelayForge-Event-Type": eventType,
    };


    // Perform the actual HTTP POST request.
    const response = await sendWebhookRequest(
      endpointUrl,
      payload,
      headers,
      workerConfig.requestTimeoutMs
    );


    httpStatusCode = response.status;


    // Capture a bounded response body.
    responseBody = await readLimitedResponseBody(response);


    // A delivery is successful only for a 2xx response.
    const succeeded =
      httpStatusCode >= 200 &&
      httpStatusCode < 300;


    return {
      durationMs: Date.now() - startedAt,

      httpStatusCode,

      responseBody,

      errorMessage: succeeded
        ? null
        : `Destination returned HTTP ${httpStatusCode}`,
    };

  } catch (error) {

    return {
      durationMs: Date.now() - startedAt,

      httpStatusCode,

      responseBody,

      errorMessage: getErrorMessage(error),
    };
  }
};
