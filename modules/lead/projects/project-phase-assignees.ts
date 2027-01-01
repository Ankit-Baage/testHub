export type ProjectAssigneeOption = {
  id: string;
  name: string;
  designation: string;
  role: string;
};

export function projectAssignees(members: ProjectAssigneeOption[]) {
  return members;
}
