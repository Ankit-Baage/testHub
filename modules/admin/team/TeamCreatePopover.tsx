"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import type { TeamUser, TeamRecord } from "../../../lib/data/team";
import { ActionForm } from "../../../components/ui/ActionForm";
import { SelectField } from "../../../components/ui/SelectField";
import { MultiSelectField } from "../../../components/ui/MultiSelectField";
import { createTeamAction } from "../../../features/team/actions";
import { roles } from "../../../config/auth";

type TeamPerson = Pick<TeamUser, "id" | "name" | "email" | "role" | "isActive" | "teamLeadName">;

const roleBranches = [
  { role: roles.frontendEngineer, label: "Frontend engineers", field: "frontendMemberIds" },
  { role: roles.backendEngineer, label: "Backend engineers", field: "backendMemberIds" },
  { role: roles.designer, label: "Designers", field: "designerMemberIds" },
  { role: roles.tester, label: "Testers", field: "testerMemberIds" },
] as const;

export function TeamCreatePopover({
  techLeads,
  members,
  teams,
}: {
  techLeads: TeamPerson[];
  members: TeamPerson[];
  teams: TeamRecord[];
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const namedTeamLeadIds = new Set(teams.map((team) => team.techLeadId));
  const availableLeads = techLeads.filter((lead) => lead.isActive && !namedTeamLeadIds.has(lead.id));

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      (previouslyFocused ?? trigger)?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="create-team-panel"
        onClick={() => setOpen(true)}
        className="ui-btn-secondary flex min-h-11 items-center gap-2"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Create team
      </button>

      {open && createPortal((
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]"
        >
          <section
            id="create-team-panel"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-team-title"
            tabIndex={-1}
            className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-y-auto rounded-3xl border border-line bg-surface p-4 shadow-2xl shadow-slate-950/30 outline-none sm:max-h-[calc(100dvh-2.5rem)] sm:p-6"
          >
            <header className="mb-4 border-b border-line pb-3">
              <h3 id="create-team-title" className="text-lg font-bold text-ink">Create a team</h3>
              <p className="mt-1 text-sm leading-5 text-muted">Choose a Tech Lead and assign members by role. Selected members move from their current team.</p>
            </header>

            <ActionForm
              action={createTeamAction}
              submitLabel="Create team"
              pendingLabel="Creating team..."
              hideSubmitButton
              onSuccess={() => setOpen(false)}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="ui-label">Team name</span>
                  <input name="teamName" required maxLength={120} placeholder="e.g. Platform Engineering" className="ui-input mt-1 min-h-11" />
                </label>
                <SelectField
                  name="techLeadId"
                  label="Team Lead"
                  required
                  placeholder="Choose a Tech Lead"
                  options={availableLeads.map((lead) => ({ value: lead.id, label: lead.name, description: lead.email }))}
                  containerClassName="min-w-0"
                />
              </div>

              <section>
                <div className="grid gap-3 sm:grid-cols-2">
                  {roleBranches.map((branch) => {
                    const candidates = members.filter((member) => member.role === branch.role && member.isActive);
                    return (
                      <MultiSelectField
                        key={branch.field}
                        name={branch.field}
                        label={branch.label}
                        placeholder={candidates.length ? "Select team members" : "No active members"}
                        options={candidates.map((member) => ({
                          value: member.id,
                          label: member.name,
                          description: member.teamLeadName ? `Currently with ${member.teamLeadName}` : member.email,
                        }))}
                      />
                    );
                  })}
                </div>
              </section>

              {availableLeads.length === 0 && (
                <p className="rounded-xl border border-warning/20 bg-warning-soft/50 px-4 py-3 text-sm text-warning">
                  Every active Tech Lead already has a named team. Add a Tech Lead or rename an existing team before creating another.
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-line pt-3">
                <button type="button" onClick={() => setOpen(false)} className="ui-btn-secondary min-w-24">Close</button>
                <button type="submit" disabled={availableLeads.length === 0} className="ui-btn min-w-32 disabled:cursor-not-allowed disabled:opacity-50">Create team</button>
              </div>
            </ActionForm>
          </section>
        </div>
      ), document.body)}
    </>
  );
}
