import * as projectRepository from "../repositories/project.repository.js"
import { AppError } from "../utils/app-error.js";

//create a repository
export const createProject= async (name:string)=>{
    return projectRepository.createProject(name);
}

//retirve all projects

export const getAllProjects = async ()=>{
    return projectRepository.findAllProjects();
};

// Retrieve one project.
export const getProjectById = async (projectId: string) => {
  const project = await projectRepository.findProjectById(projectId);

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  return project;
};
