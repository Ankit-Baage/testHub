import type { WorkspaceNavigationGroup } from "../shared/navigation/types";

export const techLeadNavigationGroups: WorkspaceNavigationGroup[] = [
  {
    heading: "Team Delivery",
    items: [
      { href: "/work", label: "Lead Dashboard", icon: "dashboard" },
      { href: "/team", label: "My Team", icon: "team" },
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/assignments", label: "Assignments", icon: "assignments" },
      { href: "/runs", label: "Test Runs", icon: "runs" },
      { href: "/repo-runs", label: "Repo / Local Runs", icon: "repoRuns" },
      { href: "/run-reports", label: "Run Reports", icon: "runReports" },
      { href: "/reports", label: "QA Reports", icon: "reports" },
      { href: "/ai-drafts", label: "AI Drafts", icon: "aiDrafts" },
    ],
  },
  {
    heading: "Automation",
    items: [
      { href: "/schedules", label: "Schedules", icon: "schedules" },
      { href: "/webhooks", label: "Webhooks", icon: "webhooks" },
    ],
  },
];
