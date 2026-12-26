export type RepoPackageScripts = Record<string, string>;

export type PlannedCommand = {
  label: string;
  command: string;
  env?: Record<string, string>;
  required?: boolean;
};

export type MinimumGatePlan = {
  commands: PlannedCommand[];
  skipReason?: string;
};

export type RepoTestPlan = {
  command: PlannedCommand | null;
  skipReason?: string;
};

export function hasPackageJson(files: string[]): boolean {
  return files.includes("package.json");
}

export function hasLockfile(files: string[]): boolean {
  return files.includes("package-lock.json") || files.includes("npm-shrinkwrap.json");
}

export function planInstallCommand(files: string[]): PlannedCommand | null {
  if (!hasPackageJson(files)) return null;
  if (hasLockfile(files)) {
    return { label: "Install dependencies (npm ci)", command: "npm ci --no-audit --no-fund" };
  }
  return { label: "Install dependencies (npm install)", command: "npm install --no-audit --no-fund" };
}

export function planMinimumGateCommands(
  files: string[],
  scripts: RepoPackageScripts,
): MinimumGatePlan {
  if (!hasPackageJson(files)) {
    return { commands: [], skipReason: "No package.json found; Node minimum gate not applicable." };
  }

  // Prefer explicit repo-defined gate scripts.
  if (typeof scripts["gate:minimum"] === "string" && scripts["gate:minimum"].trim()) {
    return { commands: [{ label: "Repo gate:minimum", command: "npm run gate:minimum" }] };
  }
  if (typeof scripts["gate:static"] === "string" && scripts["gate:static"].trim()) {
    return { commands: [{ label: "Repo gate:static", command: "npm run gate:static" }] };
  }

  const commands: PlannedCommand[] = [];
  if (typeof scripts.lint === "string" && scripts.lint.trim()) {
    commands.push({ label: "Lint", command: "npm run lint" });
  }
  if (typeof scripts.typecheck === "string" && scripts.typecheck.trim()) {
    commands.push({ label: "Typecheck", command: "npm run typecheck" });
  }
  if (typeof scripts.build === "string" && scripts.build.trim()) {
    commands.push({ label: "Build", command: "npm run build" });
  }

  // Always include production audit for Node projects when package.json exists.
  commands.push({
    label: "Production dependency audit",
    command: "npm audit --omit=dev --audit-level=high",
  });

  if (commands.length === 1) {
    // only audit was added; still meaningful, but label clearly.
    return { commands };
  }
  return { commands };
}

export function planRepoTestCommand(scripts: RepoPackageScripts): RepoTestPlan {
  const test = scripts.test;
  if (typeof test === "string" && test.trim()) {
    // Avoid the default npm placeholder that exits 1.
    const normalized = test.trim().toLowerCase();
    if (normalized.includes("no test specified") && normalized.includes("exit 1")) {
      return { command: null, skipReason: "No test found" };
    }
    const isCreateReactApp = normalized.includes("react-scripts test");
    return {
      command: {
        label: isCreateReactApp ? "npm test (CI, no watch)" : "npm test",
        command: isCreateReactApp ? "npm run test -- --watchAll=false" : "npm run test",
        env: { CI: "true" },
      },
    };
  }
  return { command: null, skipReason: "No test found" };
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes <= 0) return `${seconds}s`;
  return `${minutes}m ${seconds}s`;
}
