import { NavLink, type NavIcon } from "../ui/NavLink";

export type NavGroup = {
  heading: string;
  items: { href: string; label: string; icon: NavIcon }[];
};

export function SidebarNavGroups({ isAdmin }: { isAdmin: boolean }) {
  const groups: NavGroup[] = [
    {
      heading: "Workspace",
      items: [
        isAdmin
          ? { href: "/dashboard", label: "Dashboard", icon: "dashboard" }
          : { href: "/my-dashboard", label: "My Dashboard", icon: "dashboard" },
        { href: "/projects", label: "Projects", icon: "projects" },
        { href: "/work", label: "Team Work", icon: "team" },
        { href: "/test-cases", label: "Test Cases", icon: "testCases" },
        { href: "/runs", label: "Test Runs", icon: "runs" },
        { href: "/repo-runs", label: "Repo / Local Runs", icon: "repoRuns" },
        { href: "/run-reports", label: "Run Reports", icon: "runReports" },
        { href: "/reports", label: "QA Reports", icon: "reports" },
      ],
    },
    ...(isAdmin
      ? [
          {
            heading: "Tech Lead",
            items: [
              { href: "/team", label: "Team & Members", icon: "team" as NavIcon },
              { href: "/ai-drafts", label: "AI Drafts", icon: "aiDrafts" as NavIcon },
              { href: "/schedules", label: "Schedules", icon: "schedules" as NavIcon },
              { href: "/webhooks", label: "Webhooks", icon: "webhooks" as NavIcon },
            ],
          },
        ]
      : []),
    {
      heading: "Account & Help",
      items: [
        { href: "/profile", label: "My Profile", icon: "profile" },
        { href: "/guide", label: "How to Use", icon: "guide" },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.heading}>
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-muted/80">
            {group.heading}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
