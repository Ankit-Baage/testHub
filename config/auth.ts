// Route groups like (app) and (auth) do not appear in URLs,
// so app/(auth)/login/page.tsx is served at /login.
export const authPaths = {
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  changePassword: "/change-password",
  profile: "/profile",
  home: "/dashboard",
  leadHome: "/work",
  testerHome: "/my-dashboard",
} as const;

// Auth.js manages this cookie itself. Listed here only for reference
// (e.g. if you ever need to check it manually in a proxy/middleware).
export const authCookies = {
  session: "authjs.session-token",
  sessionSecure: "__Secure-authjs.session-token",
} as const;

// Runs are executed by the server worker and saved in the database,
// so an expired session never stops a running test.
export const authSession = {
  strategy: "jwt",
  maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days of inactivity
  updateAgeSeconds: 60 * 60 * 24, // refresh the expiry at most once a day while active
} as const;

export const roles = {
  admin: "admin",
  techLead: "tech_lead",
  frontendEngineer: "frontend_engineer",
  backendEngineer: "backend_engineer",
  tester: "tester",
  designer: "designer",
} as const;

export type Role = (typeof roles)[keyof typeof roles];
export const isRole = (role: string): role is Role =>
  Object.values(roles).some((knownRole) => knownRole === role);

// Pages and routes that work without logging in
export const publicPaths = [
  authPaths.login,
  authPaths.forgotPassword,
  authPaths.resetPassword,
  authPaths.changePassword,
  "/api/auth", // Auth.js endpoints (prefix match)
  "/api/webhooks", // GitHub webhooks, verified by their own signature
] as const;

export const isPublicPath = (pathname: string) =>
  publicPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const isAdmin = (role?: string) => role === roles.admin;
export const isTechLead = (role?: string) => role === roles.techLead;
export const canManageTeamWork = (role?: string) => isAdmin(role) || isTechLead(role);
