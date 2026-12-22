import { Router } from "express";

import * as endpointController from "../controllers/endpoint.controller.js";

const router = Router();

router.delete("/:endpointId", endpointController.deleteEndpoint);

export default router;