import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

import * as endpointService from "../services/endpoint.service.js";

import {
  createEndpointSchema,
  endpointParamsSchema,
} from "../schemas/endpoint.schema.js";

import { projectParamsSchema } from "../schemas/project.schema.js";

// POST /v1/projects/:projectId/endpoints
export const createEndpoint: RequestHandler = async (req, res) => {
  const { projectId } = projectParamsSchema.parse(req.params);

  const { url, description } = createEndpointSchema.parse(req.body);

  const endpoint = await endpointService.createEndpoint(
    projectId,
    url,
    description
  );

  res.status(201).json({
    data: endpoint,
  });
};

// GET /v1/projects/:projectId/endpoints
export const getProjectEndpoints: RequestHandler = async (req, res) => {
  const { projectId } = projectParamsSchema.parse(req.params);

  const endpoints = await endpointService.getEndpointsByProjectId(projectId);

  res.status(200).json({
    data: endpoints,
  });
};

// DELETE /v1/endpoints/:endpointId

export const deleteEndpoint: RequestHandler = async (req, res) => {
  const { endpointId } = endpointParamsSchema.parse(req.params);

  const auth = req.auth;

  if (!auth) {
    throw new AppError(401, "Authentication required");
  }

  const endpoint = await endpointService.deactivateEndpoint(
    endpointId,
    auth.projectId
  );

  res.status(200).json({
    message: "Endpoint deactivated successfully",
    data: endpoint,
  });
};
