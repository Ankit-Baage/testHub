import { Suspense } from "react";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { requireTechLead, requireUser } from "../../../lib/auth/session";
import { roles } from "../../../config/auth";
import { listProjectAssignmentsForProject, listModuleAssignmentsForProject } from "../../../lib/data/assignments";
import { listAssignableTeamMembers } from "../../../lib/data/team";
import { listModulesForUser, listProjectsForUser } from "../../../lib/data/projects";
import { listTestingAssignmentsForUser } from "../../../lib/data/testing-assignments";
import { roleLabel } from "../../../lib/auth/role-labels";
import { AssignmentsWorkspace } from "../../../modules/tech-lead/assignments/AssignmentsWorkspace";
import type { AssignmentCategory, AssignmentListItem } from "../../../modules/tech-lead/assignments/AssignmentsTable";
import { TesterAssignmentsList } from "../../../modules/tester/assignments/TesterAssignmentsList";
import { assignmentDetailHref } from "../../../lib/data/assignment-route";

export const metadata = { title: "Assignments — DevCrew" };

async function AssignmentsContent() {
  const currentUser = await requireUser();
  if (currentUser.role === roles.tester) return <TesterAssignmentsList user={currentUser} />;
  const user = await requireTechLead();
  const [projects, testingAssignments, teamMembers] = await Promise.all([
    listProjectsForUser(user),
    listTestingAssignmentsForUser(user),
    listAssignableTeamMembers(user),
  ]);
  const assignmentSets = await Promise.all(projects.map(async (project) => {
    const [projectAssignments, moduleAssignments, modules] = await Promise.all([
      listProjectAssignmentsForProject(project.id),
      listModuleAssignmentsForProject(project.id),
      listModulesForUser(user, project.id),
    ]);
    return { projectAssignments, moduleAssignments, modules };
  }));
  const modulesByProject = Object.fromEntries(assignmentSets.map((set, index) => [
    String(projects[index].id),
    set.modules.map((module) => ({ id: module.id, name: module.name, code: module.code })),
  ]));
  const testingAssignmentTargets = new Set(testingAssignments.map((assignment) =>
    assignment.scope === "MODULE"
      ? `MODULE:${assignment.projectId}:${assignment.moduleId}:${assignment.testerId}`
      : `PROJECT:${assignment.projectId}:${assignment.testerId}`,
  ));

  const rows: AssignmentListItem[] = assignmentSets.flatMap(({ projectAssignments, moduleAssignments }) => [
    ...projectAssignments.filter((assignment) => assignment.isActive && !(assignment.phase === "TESTING" && testingAssignmentTargets.has(`PROJECT:${assignment.projectId}:${assignment.assigneeId}`))).flatMap((assignment) => {
      let category: AssignmentCategory | null = null;
      if (assignment.phase === "DESIGN") category = "DESIGN";
      else if (assignment.phase === "FRONTEND") category = "FRONTEND";
      else if (assignment.phase === "BACKEND") category = "BACKEND";
      else if (assignment.phase === "TESTING") category = "TESTING";
      if (!category) return [];
      return [{
        key: `project-${assignment.id}`,
        assignmentId: assignment.id,
        publicId: assignment.publicId,
        kind: "PROJECT" as const,
        category,
        phase: assignment.phase,
        projectId: assignment.projectId,
        projectName: assignment.projectName,
        projectCode: assignment.projectCode,
        moduleId: null,
        moduleName: null,
        moduleCode: null,
        assigneeId: assignment.assigneeId,
        assigneeName: assignment.assigneeName,
        assigneeDesignation: roleLabel(assignment.assigneeRole),
        executionMode: assignment.executionMode,
        branchName: assignment.branchName,
        status: assignment.status,
        dueDate: assignment.dueDate,
        href: assignmentDetailHref(assignment.publicId),
      }];
    }),
    ...moduleAssignments.filter((assignment) => assignment.isActive && !(assignment.phase === "TESTING" && testingAssignmentTargets.has(`MODULE:${assignment.projectId}:${assignment.moduleId}:${assignment.assigneeId}`))).map((assignment) => ({
      key: `module-${assignment.id}`,
      assignmentId: assignment.id,
      publicId: assignment.publicId,
      kind: "MODULE" as const,
      category: assignment.phase as AssignmentCategory,
      phase: assignment.phase,
      projectId: assignment.projectId,
      projectName: assignment.projectName,
      projectCode: assignment.projectCode,
      moduleId: assignment.moduleId,
      moduleName: assignment.moduleName,
      moduleCode: assignment.moduleCode,
      assigneeId: assignment.assigneeId,
      assigneeName: assignment.assigneeName,
      assigneeDesignation: roleLabel(assignment.assigneeRole),
      executionMode: assignment.executionMode,
      branchName: assignment.branchName,
      status: assignment.status,
      dueDate: assignment.dueDate,
      href: assignmentDetailHref(assignment.publicId),
    })),
  ]);

  for (const assignment of testingAssignments) {
    rows.push({
      key: `testing-${assignment.id}`,
      assignmentId: assignment.id,
      publicId: assignment.publicId,
      kind: "TESTING",
      category: "TESTING",
      phase: "TESTING",
      projectId: assignment.projectId,
      projectName: assignment.projectName,
      projectCode: assignment.projectCode,
      moduleId: assignment.scope === "MODULE" ? assignment.moduleId : null,
      moduleName: assignment.scope === "MODULE" ? assignment.moduleName : null,
      moduleCode: assignment.scope === "MODULE" ? assignment.moduleCode : null,
      assigneeId: assignment.testerId,
      assigneeName: assignment.testerName,
      assigneeDesignation: roleLabel(assignment.testerRole),
      executionMode: assignment.executionMode,
      branchName: assignment.branchName,
      status: assignment.status,
      dueDate: assignment.dueDate,
      href: assignmentDetailHref(assignment.publicId),
    });
  }

  rows.sort((a, b) => b.publicId - a.publicId);
  const members = [
    ...teamMembers.map((member) => ({ id: member.id, name: member.name, designation: member.designation, role: member.role })),
    { id: user.id, name: user.name ?? "Tech Lead", designation: "Tech Lead", role: "tech_lead" },
  ];

  return <AssignmentsWorkspace
    rows={rows}
    projects={projects.map((project) => ({ id: project.id, name: project.name, code: project.code }))}
    modulesByProject={modulesByProject}
    members={members}
  />;
}

export default function AssignmentsPage() {
  return <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={6} />}><AssignmentsContent /></Suspense>;
}
