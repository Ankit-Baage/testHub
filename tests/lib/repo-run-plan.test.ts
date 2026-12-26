import { describe, expect, it } from "vitest";
import { planInstallCommand, planMinimumGateCommands, planRepoTestCommand } from "../../lib/repo-runs/plan";

describe("repo-run plan", () => {
  it("plans npm ci when lockfile exists", () => {
    expect(planInstallCommand(["package.json", "package-lock.json"])?.command).toContain("npm ci");
  });

  it("plans npm install when no lockfile exists", () => {
    expect(planInstallCommand(["package.json"])?.command).toContain("npm install");
  });

  it("skips install when there is no package.json", () => {
    expect(planInstallCommand(["README.md"])).toBeNull();
  });

  it("prefers repo gate:minimum script for minimum gate", () => {
    const plan = planMinimumGateCommands(["package.json"], { "gate:minimum": "npm run lint && npm run test" });
    expect(plan.commands).toHaveLength(1);
    expect(plan.commands[0].command).toBe("npm run gate:minimum");
  });

  it("builds baseline minimum gate from available scripts", () => {
    const plan = planMinimumGateCommands(["package.json"], { lint: "eslint .", typecheck: "tsc --noEmit", build: "next build" });
    expect(plan.commands.map((c) => c.command)).toEqual([
      "npm run lint",
      "npm run typecheck",
      "npm run build",
      "npm audit --omit=dev --audit-level=high",
    ]);
  });

  it("returns no-test-found when test script is missing", () => {
    expect(planRepoTestCommand({})).toEqual({ command: null, skipReason: "No test found" });
  });

  it("treats npm placeholder test script as no test found", () => {
    expect(planRepoTestCommand({ test: "echo \"Error: no test specified\" && exit 1" }).skipReason).toBe("No test found");
  });

  it("plans npm run test when a real test script exists", () => {
    expect(planRepoTestCommand({ test: "vitest run" }).command?.command).toBe("npm run test");
  });

  it("disables watch mode for Create React App test scripts", () => {
    const plan = planRepoTestCommand({ test: "react-scripts test" });
    expect(plan.command?.command).toBe("npm run test -- --watchAll=false");
    expect(plan.command?.env).toEqual({ CI: "true" });
  });
});
