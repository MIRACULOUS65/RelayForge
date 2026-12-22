import { z } from "zod";

//validate for creating a project
export const createProjectSchema = z.object({
    name: z.string().trim().min(1,"Project name can't be empty").max(100,"project name can't exceed 100 chars"),
});


//validation for project id in url parameters

export const projectParamsSchema = z.object({
    projectId: z.string().uuid("invalid project id"),
});