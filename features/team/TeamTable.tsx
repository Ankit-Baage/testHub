"use client";

import Link from "next/link";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "../../components/ui/DataTable";
import { Avatar } from "../../components/ui/Avatar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ActionForm } from "../../components/ui/ActionForm";
import { removeTeamMemberAction, setUserActiveAction } from "./actions";
import { roleLabel } from "../../lib/auth/role-labels";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  designation: string;
  role: string;
  isActive: boolean;
};

const helper = createUiColumnHelper<TeamRow>();

const columns: UiColumnDef<TeamRow>[] = [
  helper.accessor("name", {
    header: "Member",
    cell: (info) => {
      const row = info.row.original;
      return (
        <Link href={`/team/${row.id}`} className="group flex items-center gap-3 no-underline">
          <Avatar
            src={row.avatarUrl}
            name={row.name}
            designation={row.designation || roleLabel(row.role)}
            size={32}
            status={row.isActive ? "active" : "inactive"}
            ringClassName="ring-surface"
          />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink transition-colors group-hover:text-brand">{row.name}</span>
            <span className="block truncate text-xs text-muted">{row.email}</span>
          </span>
        </Link>
      );
    },
  }),
  helper.accessor("role", {
    header: "Role",
    cell: (info) => <span className="text-muted">{roleLabel(info.getValue())}</span>,
  }),
  helper.accessor("isActive", {
    header: "Status",
    cell: (info) => <StatusBadge value={info.getValue() ? "ACTIVE" : "INACTIVE"} />,
  }),
  helper.display({
    id: "reports",
    header: "Reports",
    enableSorting: false,
    cell: (info) => (
      <Link href={`/reports?authorId=${info.row.original.id}`} className="ui-link text-xs">
        View →
      </Link>
    ),
  }),
  helper.display({
    id: "actions",
    header: "Action",
    enableSorting: false,
    cell: (info) => {
      const row = info.row.original;
      return (
        <div className="flex items-center justify-center gap-2">
          <ActionForm
            action={setUserActiveAction}
            submitLabel={row.isActive ? "Deactivate" : "Activate"}
            variant={row.isActive ? "danger" : "secondary"}
            size="sm"
            className="shrink-0"
          >
            <input type="hidden" name="userId" value={row.id} />
            <input type="hidden" name="active" value={row.isActive ? "false" : "true"} />
          </ActionForm>
          <ActionForm
            action={removeTeamMemberAction}
            submitLabel="Remove"
            variant="danger"
            size="sm"
            className="shrink-0"
            confirmMessage={`Remove ${row.name} from the team? Their work history will be preserved.`}
          >
            <input type="hidden" name="userId" value={row.id} />
          </ActionForm>
        </div>
      );
    },
  }),
];

export function TeamTable({ rows }: { rows: TeamRow[] }) {
  return (
    <DataTable
      data={rows}
      columns={columns}
      searchPlaceholder="Search team members by name, email, or role..."
      emptyTitle="No team members yet"
      emptyDescription="Create a Tech Lead first, then add the members assigned to that team."
      caption="Team members"
      enableSearch={rows.length > 0}
      className="[&_th:first-child]:!text-left [&_td:first-child]:!text-left"
    />
  );
}
