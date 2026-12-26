/**
 * Creates temporary LOCAL-ONLY credentials for both roles.
 * Only bcrypt hashes are written to .env.local; the plaintext values are
 * printed once here so they can be used immediately and then replaced.
 *
 * Run: npm run auth:setup
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

const variables = {
  tester: "TESTHUB_SHARED_PASSWORD_HASH",
  admin: "TESTHUB_ADMIN_PASSWORD_HASH",
};

function setEnvValue(contents, name, value) {
  // Next.js env files interpolate `$VAR`; bcrypt hashes must escape `$`.
  const line = `${name}=${value.replace(/\$/g, "\\$")}`;
  const pattern = new RegExp(`^${name}=.*$`, "m");
  return pattern.test(contents)
    ? contents.replace(pattern, line)
    : `${contents.trimEnd()}\n${line}\n`;
}

function main() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local is missing; copy .env.example first");
  }

  let contents = fs.readFileSync(envPath, "utf8");
  const generated = {};

  for (const [role, variable] of Object.entries(variables)) {
    const existing = contents.match(new RegExp(`^${variable}=(.*)$`, "m"))?.[1];
    if (existing) {
      generated[role] = "(already configured)";
      continue;
    }
    const password = crypto.randomBytes(18).toString("base64url");
    contents = setEnvValue(contents, variable, bcrypt.hashSync(password, 12));
    generated[role] = password;
  }

  fs.writeFileSync(envPath, contents, "utf8");

  console.log("Temporary local credentials (shown once):");
  console.log(`  tester: ${generated.tester}`);
  console.log(`  admin:  ${generated.admin}`);
  console.log("Only bcrypt hashes were saved in .env.local. Replace them with your own using npm run hash-password.");
}

try {
  main();
} catch (error) {
  console.error(`Auth setup failed: ${error.message}`);
  process.exitCode = 1;
}
