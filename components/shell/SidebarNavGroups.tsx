import { NavLink, type NavIcon } from "../ui/NavLink";
import { adminNavigationGroups } from "../../modules/admin/navigation";

export type NavGroup = {
  heading: string;
  items: { href: string; label: string; icon: NavIcon }[];
};

export function SidebarNavGroups({ isAdmin, isTechLead, isTester }: { isAdmin: boolean; isTechLead: boolean; isTester: boolean }) {
  const groups: NavGroup[] = isAdmin
    ? adminNavigationGroups
    : isTechLead
      ? [
          {
            heading: "Team Delivery",
            items: [
              { href: "/work", label: "Lead Dashboard", icon: "dashboard" },
              { href: "/team", label: "My Team", icon: "team" },
              { href: "/projects", label: "Projects", icon: "projects" },
              { href: "/testing-assignments", label: "Testing Assignments", icon: "testingAssignments" },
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
        ]
      : [
          {
            heading: "My Work",
            items: [
              { href: "/my-dashboard", label: "My Dashboard", icon: "dashboard" },
              { href: "/projects", label: "Projects", icon: "projects" },
              { href: "/work", label: "Team Work", icon: "team" },
              ...(isTester ? [{ href: "/testing-assignments", label: "Testing Assignments", icon: "testingAssignments" as const }] : []),
              { href: "/runs", label: "Test Runs", icon: "runs" },
              { href: "/repo-runs", label: "Repo / Local Runs", icon: "repoRuns" },
              { href: "/run-reports", label: "Run Reports", icon: "runReports" },
              { href: "/reports", label: "QA Reports", icon: "reports" },
            ],
          },
        ];

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.heading}>
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-white/65">
            {group.heading}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
