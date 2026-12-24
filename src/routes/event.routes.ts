import { Router } from "express";

import * as eventController from "../controllers/event.controller.js";

const router = Router();

// Create an event.
router.post("/", eventController.createEvent);

// Retrieve a specific event.
router.get("/:eventId", eventController.getEventById);

export default router;