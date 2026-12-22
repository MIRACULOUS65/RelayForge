import { Router } from "express";

import * as projectController from "../controllers/project.controller.js";
import * as endpointController from "../controllers/endpoint.controller.js";

const router = Router();

// Project routes
router.post("/", projectController.createProject);

router.get("/", projectController.getAllProjects);

router.get("/:projectId", projectController.getProjectById);

// Nested endpoint routes
router.post(
  "/:projectId/endpoints",
  endpointController.createEndpoint
);

router.get(
  "/:projectId/endpoints",
  endpointController.getProjectEndpoints
);

export default router;