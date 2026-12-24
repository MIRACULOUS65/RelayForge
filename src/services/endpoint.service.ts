import * as endpointRepository from "../repositories/endpoint.repository.js";
import * as projectRepository from "../repositories/project.repository.js";

import { AppError } from "../utils/app-error.js";

// Register an endpoint under a project.
export const createEndpoint = async (
  projectId: string,
  url: string,
  description?: string
) => {
  // First check whether the project exists.
  const project = await projectRepository.findProjectById(projectId);

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  // Register the endpoint.
  return endpointRepository.createEndpoint(
    projectId,
    url,
    description
  );
};

// Retrieve endpoints belonging to a project.
export const getEndpointsByProjectId = async (
  projectId: string
) => {
  // Verify the project exists first.
  const project = await projectRepository.findProjectById(projectId);

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  return endpointRepository.findEndpointsByProjectId(projectId);
};

// Delete an endpoint.

export const deactivateEndpoint = async (
  endpointId: string,
  projectId: string
) => {
  const endpoint =
    await endpointRepository.deactivateEndpointById(
      endpointId,
      projectId
    );

  if (!endpoint) {
    throw new AppError(
      404,
      "Endpoint not found or already inactive"
    );
  }

  return endpoint;
};
