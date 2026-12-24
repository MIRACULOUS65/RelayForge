import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

import { projectParamsSchema } from "../schemas/project.schema.js";

export const authorizeProject: RequestHandler = (
  req,
  _res,
  next
) => {
  // Validate the project ID first.
  const parsed = projectParamsSchema.safeParse(req.params);

  if (!parsed.success) {
    next(parsed.error);
    return;
  }

  // Authentication must have populated req.auth.
  if (!req.auth) {
    next(new AppError(401, "Authentication required"));
    return;
  }

  const requestedProjectId = parsed.data.projectId;

  // Ensure the API key belongs to the requested project.
  if (req.auth.projectId !== requestedProjectId) {
    next(
      new AppError(
        403,
        "You do not have access to this project"
      )
    );

    return;
  }

  next();
};