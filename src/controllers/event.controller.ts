import type { RequestHandler } from "express";

import * as eventService from "../services/event.service.js";

import {
  createEventSchema,
  eventParamsSchema,
  idempotencyKeySchema,
} from "../schemas/event.schema.js";

import { AppError } from "../utils/app-error.js";


// =========================================
// POST /v1/events
// =========================================


export const createEvent: RequestHandler = async (
  req,
  res
) => {

  const projectId = req.auth?.projectId;

  if (!projectId) {
    throw new AppError(401, "Authentication required");
  }


  // Validate event body.
  const { type, data } = createEventSchema.parse(req.body);


  // Validate optional idempotency header.
  const rawIdempotencyKey = req.get("Idempotency-Key");

  const idempotencyKey =
    rawIdempotencyKey === undefined
      ? null
      : idempotencyKeySchema.parse(rawIdempotencyKey);


  // Create event and associated deliveries.
  const result = await eventService.createEvent(
    projectId,
    type,
    data,
    idempotencyKey
  );


  // Mark replayed requests in the response.
  if (result.replayed) {
    res.setHeader("Idempotency-Replayed", "true");
  }


  res.status(result.replayed ? 200 : 201).json({
    data: result.event,

    meta: {
      replayed: result.replayed,
      deliveryCount: result.deliveryCount,
    },
  });
};


// =========================================
// GET /v1/events/:eventId
// =========================================

export const getEventById: RequestHandler = async (
  req,
  res
) => {

  const projectId = req.auth?.projectId;

  if (!projectId) {
    throw new AppError(401, "Authentication required");
  }


  // Validate the event UUID.
  const { eventId } = eventParamsSchema.parse(req.params);


  // Retrieve only events belonging to this project.
  const event = await eventService.getEventById(
    eventId,
    projectId
  );


  res.status(200).json({
    data: event,
  });
};