export type AllowedLocalRoot = string;

export type LocalProject = {
  path: string;
  displayPath: string;
  name: string;
  root: string;
};

export function getAllowedLocalRoots(env?: Record<string, string | undefined>): string[];
export function isPathInsideRoot(candidate: string, root: string): boolean;
export function resolveAllowedLocalPath(input: string, roots?: string[]): LocalProject;
export function listAllowedLocalProjects(roots?: string[], max?: number): LocalProject[];
