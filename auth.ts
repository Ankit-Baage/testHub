import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authSession } from "./config/auth";
import { findActiveUserByEmail, touchLastLogin } from "./lib/auth/users";
import { getRoleCredentialHash, verifyPassword } from "./lib/auth/password";
import {
  clearFailures,
  isBlocked,
  recordFailure,
} from "./lib/auth/rate-limit";

function rateLimitKey(email: string, request?: Request) {
  const forwarded = request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request?.headers.get("x-real-ip") || "local";
  return `${ip}:${email}`;
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: {
    strategy: authSession.strategy,
    maxAge: authSession.maxAgeSeconds,
    updateAge: authSession.updateAgeSeconds,
  },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;

        const key = rateLimitKey(email, request);
        if (isBlocked(key)) return null;

        const user = await findActiveUserByEmail(email);
        if (!user) {
          recordFailure(key);
          return null;
        }

        let expectedHash: string;
        if (user.passwordHash) {
          expectedHash = user.passwordHash;
        } else {
          try {
            expectedHash = getRoleCredentialHash(user.role);
          } catch {
            // Misconfigured credential store: deny rather than fall back.
            recordFailure(key);
            return null;
          }
        }

        if (!(await verifyPassword(password, expectedHash))) {
          recordFailure(key);
          return null;
        }

        clearFailures(key);
        await touchLastLogin(user.id);
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = (user as { role?: string }).role;
      }
      return token;
    },
    session({ session, token }) {
      const s = session as typeof session & {
        user: { id?: string; role?: string };
      };
      s.user.id = token.uid as string;
      s.user.role = token.role as string;
      return s;
    },
  },
});
