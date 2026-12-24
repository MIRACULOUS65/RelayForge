import * as eventRepository from "../repositories/event.repository.js";

import { AppError } from "../utils/app-error.js";

// Create an event under an authenticated project.

export const createEvent = async (
  projectId: string,
  eventType: string,
  data: Record<string, unknown>,
  idempotencyKey: string | null
) => {

  const result = await eventRepository.createEvent(
    projectId,
    eventType,
    data,
    idempotencyKey
  );


  // Same idempotency key with different event data.
  if (result.replayed && !result.requestMatches) {
    throw new AppError(
      409,
      "Idempotency key has already been used with a different event payload"
    );
  }


  return {
    event: result.event,
    replayed: result.replayed,
    deliveryCount: result.deliveryCount,
  };
};


// Retrieve an event belonging to a project.
export const getEventById = async (
  eventId: string,
  projectId: string
) => {

  const event = await eventRepository.findEventById(
    eventId,
    projectId
  );

  if (!event) {
    throw new AppError(404, "Event not found");
  }

  return event;
};