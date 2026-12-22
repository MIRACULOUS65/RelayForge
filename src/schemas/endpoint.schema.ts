import { z } from "zod";

// Only accept valid HTTP or HTTPS URLs.
const webhookUrlSchema = z
  .string()
  .trim()
  .url("Invalid webhook URL")
  .max(2048, "Webhook URL is too long")
  .refine((value) => {
    const protocol = new URL(value).protocol;

    return protocol === "http:" || protocol === "https:";
  }, "Webhook URL must use HTTP or HTTPS");

// Validation for creating a webhook endpoint.
export const createEndpointSchema = z.object({
  url: webhookUrlSchema,

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional(),
});

// Validation for endpoint ID.
export const endpointParamsSchema = z.object({
  endpointId: z.string().uuid("Invalid endpoint ID"),
});