const trimSlashes = (value: string) => value.replace(/^\/+|\/+$/g, "");

const buildPath = (...segments: Array<string | number | undefined>) =>
  `/${segments
    .filter((s): s is string | number => s !== undefined && s !== "")
    .map((s) => trimSlashes(String(s)))
    .filter(Boolean)
    .join("/")}`;

// Empty = same origin (the backend is this app). Only set it if you ever
// split the backend out or call Task Management Center from another site.
export const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export const apiPrefix = {
  root: "api",
} as const;

const p = (...segments: Array<string | number | undefined>) =>
  buildPath(apiPrefix.root, ...segments);

export const apiPaths = {
  // handled by Auth.js, do not create routes here
  auth: {
    session: p("auth", "session"),
    signOut: p("auth", "signout"),
    callback: p("auth", "callback", "credentials"),
  },

  health: p("db-check"),

  // Reserved for Phase 6+ dashboard aggregates. No fake data is served.
  dashboard: {
    summary: p("dashboard", "summary"),
    trends: p("dashboard", "trends"),
  },

  projects: {
    list: p("projects"),
    detail: (id: number | string) => p("projects", id),
    environments: (id: number | string) => p("projects", id, "environments"),
    modules: (id: number | string) => p("projects", id, "modules"),
    assignments: (id: number | string) => p("projects", id, "assignments"),
    runs: (id: number | string) => p("projects", id, "runs"),
  },

  modules: {
    detail: (id: number | string) => p("modules", id),
  },

  testCases: {
    list: p("test-cases"),
    detail: (id: number | string) => p("test-cases", id),
    executions: (id: number | string) => p("test-cases", id, "executions"),
  },

  executions: {
    manual: (id: number | string) => p("executions", "manual", id),
  },

  artifacts: {
    detail: (id: number | string) => p("artifacts", id),
  },

  assignments: {
    project: (id: number | string) => p("assignments", "project", id),
    module: (id: number | string) => p("assignments", "module", id),
  },

  runs: {
    detail: (id: number | string) => p("runs", id),
    stages: (id: number | string) => p("runs", id, "stages"),
    results: (id: number | string) => p("runs", id, "results"),
    logs: (id: number | string) => p("runs", id, "logs"),
    cancel: (id: number | string) => p("runs", id, "cancel"),
    comments: (id: number | string) => p("runs", id, "comments"),
  },

  results: {
    detail: (id: number | string) => p("results", id),
    comments: (id: number | string) => p("results", id, "comments"),
  },

  team: {
    list: p("team"),
    detail: (id: number | string) => p("team", id),
  },

  activity: p("activity"),

  webhooks: {
    github: p("webhooks", "github"),
  },
} as const;

// Query-string names used across list endpoints
export const apiQuery = {
  page: "page",
  pageSize: "pageSize",
  status: "status",
  testType: "type",
  module: "module",
  projectId: "projectId",
} as const;

// Page (browser) routes, so links are not typed by hand either
export const pagePaths = {
  home: "/",
  login: "/login",
  dashboard: "/dashboard",
  myDashboard: "/my-dashboard",
  projects: "/projects",
  project: (id: number | string) => buildPath("projects", id),
  testCases: "/test-cases",
  testCase: (id: number | string) => buildPath("test-cases", id),
  run: (id: number | string) => buildPath("runs", id),
  team: "/team",
  teamMember: (id: number | string) => buildPath("team", id),
} as const;

// Full URL helper: url(apiPaths.projects.detail(3), { status: "failed" })
export const url = (
  path: string,
  query?: Record<string, string | number | undefined>,
) => {
  const qs = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  });
  const s = qs.toString();
  return `${apiBaseUrl}${path}${s ? `?${s}` : ""}`;
};

