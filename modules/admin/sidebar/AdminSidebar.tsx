import { SidebarNavGroups } from "../../../components/shell/SidebarNavGroups";
import { adminNavigationGroups } from "../navigation";

export function AdminSidebar() {
  return <SidebarNavGroups groups={adminNavigationGroups} />;
}
