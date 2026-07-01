import { DEFAULT_CONFIG, createId } from "./defaults.js";

export function addProject(projects, input) {
  const name = input.name?.trim();
  const cwd = input.cwd?.trim();
  const command = input.command?.trim() || DEFAULT_CONFIG.defaultCommand;

  if (!name) {
    throw new Error("Project name is required");
  }

  if (!cwd) {
    throw new Error("Project directory is required");
  }

  return [
    ...projects,
    {
      id: input.id || createId("project"),
      name,
      cwd,
      command
    }
  ];
}

export function removeProject(projects, projectId) {
  return projects.filter((project) => project.id !== projectId);
}
