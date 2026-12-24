import { z } from "zod";

// Event type naming convention:
// payment.completed
// user.created
// subscription.cancelled
const eventTypeSchema = z
  .string()
  .trim()
  .min(1, "Event type is required")
  .max(200, "Event type cannot exceed 200 characters")
  .regex(
    /^[a-z][a-z0-9._-]*$/,
    "Event type must start with a lowercase letter and contain only lowercase letters, numbers, dots, underscores or hyphens"
  );

// The event data must be a JSON object.
const eventDataSchema = z.record(
  z.string(),
  z.unknown()
);

// POST /v1/events
export const createEventSchema = z.object({
  type: eventTypeSchema,
  data: eventDataSchema,
});

// GET /v1/events/:eventId
export const eventParamsSchema = z.object({
  eventId: z.string().uuid("Invalid event ID"),
});

// Idempotency-Key request header.
export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(1, "Idempotency key cannot be empty")
  .max(255, "Idempotency key cannot exceed 255 characters")
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    "Invalid idempotency key format"
  );