"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ActionStateToast } from "../../../components/ui/ToastProvider";
import { SelectField } from "../../../components/ui/SelectField";
import { idleActionState } from "../../../lib/action-state";
import { updateModuleAction } from "../../../features/projects/actions";

type Member = { id: string; name: string; designation: string; role: string };
type Module = {
  id: number;
  projectId: number;
  name: string;
  code: string;
  description: string;
  phase: string;
  isActive: boolean;
  assignedMemberId?: string;
};

const roleLabels: Record<string, string> = {
  tech_lead: "Tech Lead",
  frontend_engineer: "Frontend Engineer",
  backend_engineer: "Backend Engineer",
  tester: "Tester",
  designer: "Designer",
};

export function ModuleAssigneeSelect({ module, members }: { module: Module; members: Member[] }) {
  const initialValue = module.assignedMemberId ?? "";
  const [assigneeId, setAssigneeId] = useState(initialValue);
  const [state, formAction, pending] = useActionState(updateModuleAction, idleActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const previousValue = useRef(initialValue);

  useEffect(() => {
    if (assigneeId === previousValue.current) return;
    previousValue.current = assigneeId;
    formRef.current?.requestSubmit();
  }, [assigneeId]);

  const options = [
    { value: "", label: "Not assigned" },
    ...members.map((member) => ({
      value: member.id,
      label: `${member.name} · ${member.role === "tech_lead" ? "Tech Lead (you)" : roleLabels[member.role] ?? member.designation ?? "Member"}`,
    })),
  ];

  return <div className="min-w-44" onClick={(event) => event.stopPropagation()}>
    <ActionStateToast state={state} />
    <form ref={formRef} action={formAction}>
      <input type="hidden" name="projectId" value={module.projectId} />
      <input type="hidden" name="moduleId" value={module.id} />
      <input type="hidden" name="name" value={module.name} />
      <input type="hidden" name="code" value={module.code} />
      <input type="hidden" name="description" value={module.description} />
      <input type="hidden" name="phase" value={module.phase} />
      <SelectField
        name="assigneeId"
        label="Assigned to"
        hideLabel
        portalMenu
        value={assigneeId}
        onValueChange={setAssigneeId}
        options={options}
        disabled={pending || !module.isActive}
        className="min-h-9 px-2.5 py-2 text-xs"
        containerClassName="relative"
      />
    </form>
  </div>;
}
