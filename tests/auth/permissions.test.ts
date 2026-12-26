import { describe, expect, it } from "vitest";
import {
  canAccessModule,
  canAccessProject,
  visibleProjectIds,
} from "../../lib/auth/permissions";

const admin = { id: "1", role: "admin" } as const;
const tester = { id: "2", role: "tester" } as const;
const other = { id: "3", role: "tester" } as const;

describe("project/module permissions", () => {
  it("allows admins to access any project and module", () => {
    expect(canAccessProject(admin, 99, [])).toBe(true);
    expect(
      canAccessModule(admin, { moduleId: 5, projectId: 99 }, [], []),
    ).toBe(true);
  });

  it("allows testers only when they have an active project grant", () => {
    const projectGrants = [{ projectId: 10, assigneeId: "2" }];
    expect(canAccessProject(tester, 10, projectGrants)).toBe(true);
    expect(canAccessProject(tester, 11, projectGrants)).toBe(false);
    expect(canAccessProject(other, 10, projectGrants)).toBe(false);
  });

  it("allows module access through project grant or module grant", () => {
    const projectGrants = [{ projectId: 10, assigneeId: "2" }];
    const moduleGrants = [{ moduleId: 7, projectId: 20, assigneeId: "2" }];

    expect(canAccessModule(tester, { moduleId: 1, projectId: 10 }, projectGrants, moduleGrants)).toBe(true);
    expect(canAccessModule(tester, { moduleId: 7, projectId: 20 }, projectGrants, moduleGrants)).toBe(true);
    expect(canAccessModule(tester, { moduleId: 8, projectId: 20 }, projectGrants, moduleGrants)).toBe(false);
    expect(canAccessModule(other, { moduleId: 7, projectId: 20 }, projectGrants, moduleGrants)).toBe(false);
  });

  it("returns visible project ids for testers and null for admins", () => {
    const projectGrants = [
      { projectId: 10, assigneeId: "2" },
      { projectId: 30, assigneeId: "3" },
    ];
    const moduleGrants = [{ moduleId: 7, projectId: 20, assigneeId: "2" }];

    expect(visibleProjectIds(admin, projectGrants, moduleGrants)).toBeNull();
    expect(visibleProjectIds(tester, projectGrants, moduleGrants)).toEqual([10, 20]);
    expect(visibleProjectIds(other, projectGrants, moduleGrants)).toEqual([30]);
    expect(visibleProjectIds({ id: "9", role: "tester" }, projectGrants, moduleGrants)).toEqual([]);
  });
});
