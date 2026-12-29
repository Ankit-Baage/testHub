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
import { assignUserToTechLeadAction, removeTeamMemberAction, setUserActiveAction } from "./actions";
import { roleLabel } from "../../lib/auth/role-labels";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  designation: string;
  role: string;
  teamLeadId: string | null;
  teamLeadName: string | null;
  techLeads: { id: string; name: string }[];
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
  helper.accessor("teamLeadName", {
    header: "Tech Lead",
    cell: (info) => <span className="text-muted">{info.getValue() || "Unassigned"}</span>,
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
        <div className="flex flex-col items-start gap-2">
          {row.role !== "tech_lead" && row.techLeads.length > 0 && (
            <ActionForm action={assignUserToTechLeadAction} submitLabel="Save lead" size="sm" className="flex items-center gap-2">
              <input type="hidden" name="userId" value={row.id} />
              <select name="teamLeadId" defaultValue={row.teamLeadId ?? ""} aria-label={`Tech Lead for ${row.name}`} className="ui-input min-w-36 py-1 text-xs">
                <option value="">Unassigned</option>
                {row.techLeads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name}</option>)}
              </select>
            </ActionForm>
          )}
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
          <ActionForm
            action={removeTeamMemberAction}
            submitLabel="Remove"
            variant="danger"
            size="sm"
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
      searchPlaceholder="Search members by name, email, role, or Tech Lead..."
      emptyTitle="No team members yet"
      emptyDescription="Create a Tech Lead first, then add the members assigned to that team."
      caption="Team members"
      enableSearch={rows.length > 0}
    />
  );
}
