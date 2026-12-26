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
import { setUserActiveAction } from "./actions";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  designation: string;
  yearOfJoining: number | null;
  isActive: boolean;
  lastLoginAt: string;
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
  helper.accessor("designation", {
    header: "Designation",
    cell: (info) => <span className="text-muted">{info.getValue() || "—"}</span>,
  }),
  helper.accessor("yearOfJoining", {
    header: "Joined",
    cell: (info) => <span className="tabular-nums text-muted">{info.getValue() ?? "—"}</span>,
  }),
  helper.accessor("isActive", {
    header: "Status",
    cell: (info) => <StatusBadge value={info.getValue() ? "ACTIVE" : "INACTIVE"} />,
  }),
  helper.accessor("lastLoginAt", {
    header: "Last login",
    cell: (info) => <span className="tabular-nums text-muted">{info.getValue()}</span>,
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
        <ActionForm
          action={setUserActiveAction}
          submitLabel={row.isActive ? "Deactivate" : "Activate"}
          variant={row.isActive ? "danger" : "secondary"}
          size="sm"
          className="inline-flex items-center gap-2"
        >
          <input type="hidden" name="userId" value={row.id} />
          <input type="hidden" name="active" value={row.isActive ? "false" : "true"} />
        </ActionForm>
      );
    },
  }),
];

export function TeamTable({ rows }: { rows: TeamRow[] }) {
  return (
    <DataTable
      data={rows}
      columns={columns}
      searchPlaceholder="Search testers by name, email, or designation..."
      emptyTitle="No testers yet"
      emptyDescription="Add a tester above to give them access to assigned projects."
      caption="Team members"
      enableSearch={rows.length > 0}
    />
  );
}
