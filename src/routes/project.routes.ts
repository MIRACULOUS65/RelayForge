import { Router } from "express";

import * as projectController from "../controllers/project.controller.js";

import * as endpointController from "../controllers/endpoint.controller.js";

import { authorizeProject } from "../middleware/authorize-project.js";

const router = Router();

// Retrieve one project.
// API key can only access its own project.
router.get(
  "/:projectId",
  authorizeProject,
  projectController.getProjectById
);

// Register an endpoint under a project.
router.post(
  "/:projectId/endpoints",
  authorizeProject,
  endpointController.createEndpoint
);

// Retrieve endpoints belonging to a project.
router.get(
  "/:projectId/endpoints",
  authorizeProject,
  endpointController.getProjectEndpoints
);

export default router;