import { NavLink } from "../ui/NavLink";
import type { WorkspaceNavigationGroup } from "../../modules/shared/navigation/types";

export function SidebarNavGroups({ groups }: { groups: WorkspaceNavigationGroup[] }) {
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
