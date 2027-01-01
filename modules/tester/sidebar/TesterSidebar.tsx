import { SidebarNavGroups } from "../../../components/shell/SidebarNavGroups";
import { testerNavigationGroups } from "../navigation";

export function TesterSidebar() {
  return <SidebarNavGroups groups={testerNavigationGroups} />;
}
