"use client";

import { ProjectFormModal, type ProjectFormRecord } from "./ProjectFormModal";

export function ProjectEditModal({ project }: { project: ProjectFormRecord }) {
  return <ProjectFormModal project={project} />;
}
