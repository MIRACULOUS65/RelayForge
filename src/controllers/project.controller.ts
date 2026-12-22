import type { RequestHandler } from "express";

import * as projectService from "../services/project.service.js";

import {
  createProjectSchema,
  projectParamsSchema,
} from "../schemas/project.schema.js";

// POST /v1/projects
export const createProject: RequestHandler = async (req, res) => {
  const { name } = createProjectSchema.parse(req.body);

  const project = await projectService.createProject(name);

  res.status(201).json({
    data: project,
  });
};

// GET /v1/projects
export const getAllProjects: RequestHandler = async (_req, res) => {
  const projects = await projectService.getAllProjects();

  res.status(200).json({
    data: projects,
  });
};

// GET /v1/projects/:projectId
export const getProjectById: RequestHandler = async (req, res) => {
  const { projectId } = projectParamsSchema.parse(req.params);

  const project = await projectService.getProjectById(projectId);

  res.status(200).json({
    data: project,
  });
};