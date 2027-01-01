import type { WorkspaceNavigationGroup } from "../shared/navigation/types";

export const adminNavigationGroups: WorkspaceNavigationGroup[] = [
  {
    heading: "Organization",
    items: [
      { href: "/dashboard", label: "Overview", icon: "dashboard" },
      { href: "/team", label: "People & Teams", icon: "team" },
    ],
  },
  {
    heading: "Oversight",
    items: [
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/work", label: "Team Work", icon: "team" },
      { href: "/testing-assignments", label: "Testing Assignments", icon: "testingAssignments" },
      { href: "/reports", label: "QA Reports", icon: "reports" },
    ],
  },
];
