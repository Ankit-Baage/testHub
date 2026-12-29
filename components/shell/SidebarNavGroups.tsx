import { NavLink, type NavIcon } from "../ui/NavLink";

export type NavGroup = {
  heading: string;
  items: { href: string; label: string; icon: NavIcon }[];
};

export function SidebarNavGroups({ isAdmin, isTechLead }: { isAdmin: boolean; isTechLead: boolean }) {
  const groups: NavGroup[] = isAdmin
    ? [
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
            { href: "/run-reports", label: "Run Reports", icon: "runReports" },
            { href: "/reports", label: "QA Reports", icon: "reports" },
            { href: "/analytics", label: "Analytics", icon: "analytics" },
            { href: "/trends", label: "Trends", icon: "trends" },
            { href: "/quality", label: "Quality Signals", icon: "quality" },
          ],
        },
      ]
    : isTechLead
      ? [
          {
            heading: "Team Delivery",
            items: [
              { href: "/work", label: "Team Overview", icon: "dashboard" },
              { href: "/team", label: "My Team", icon: "team" },
              { href: "/projects", label: "Projects", icon: "projects" },
              { href: "/test-cases", label: "Test Cases", icon: "testCases" },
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
              { href: "/test-cases", label: "Test Cases", icon: "testCases" },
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
