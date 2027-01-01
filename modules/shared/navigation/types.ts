import type { NavIcon } from "../../../components/ui/NavLink";

export type WorkspaceNavigationGroup = {
  heading: string;
  items: { href: string; label: string; icon: NavIcon }[];
};
