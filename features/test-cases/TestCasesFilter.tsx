"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SelectField } from "../../components/ui/SelectField";
import { testCasesFilterHref } from "../../lib/test-cases/filter";

type Props = {
  currentProjectId?: number;
  projects: { id: number; name: string; code: string }[];
};

export function TestCasesFilter({ currentProjectId, projects }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState(currentProjectId ? String(currentProjectId) : "");

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const href = testCasesFilterHref(selected, currentProjectId);
    if (href) router.push(href);
  };

  return (
    <form onSubmit={onSubmit} className="ui-card flex flex-wrap items-end gap-3 p-4 text-sm">
      <div className="min-w-[260px] flex-1 sm:max-w-sm">
        <SelectField
          name="projectId"
          label="Project"
          value={selected}
          onValueChange={setSelected}
          placeholder="All visible projects"
          options={[
            { value: "", label: "All visible projects" },
            ...projects.map((p) => ({
              value: String(p.id),
              label: `${p.name} (${p.code})`,
            })),
          ]}
        />
      </div>
      <button type="submit" className="ui-btn-secondary self-end">Filter</button>
    </form>
  );
}
