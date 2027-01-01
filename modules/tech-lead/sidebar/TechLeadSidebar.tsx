import { SidebarNavGroups } from "../../../components/shell/SidebarNavGroups";
import { techLeadNavigationGroups } from "../navigation";

export function TechLeadSidebar() {
  return <SidebarNavGroups groups={techLeadNavigationGroups} />;
}
