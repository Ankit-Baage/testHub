import type { WorkspaceNavigationGroup } from "../shared/navigation/types";

export const testerNavigationGroups: WorkspaceNavigationGroup[] = [
  {
    heading: "My Work",
    items: [
      { href: "/my-dashboard", label: "My Dashboard", icon: "dashboard" },
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/work", label: "Team Work", icon: "team" },
      { href: "/assignments", label: "Assignments", icon: "assignments" },
      { href: "/runs", label: "Test Runs", icon: "runs" },
      { href: "/repo-runs", label: "Repo / Local Runs", icon: "repoRuns" },
      { href: "/run-reports", label: "Run Reports", icon: "runReports" },
      { href: "/reports", label: "QA Reports", icon: "reports" },
    ],
  },
];
