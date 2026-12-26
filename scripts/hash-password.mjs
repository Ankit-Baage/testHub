/**
 * Local-only helper to produce a bcrypt hash for .env.local.
 * The plaintext password is never written to a file by this script.
 *
 * Run: npm run hash-password
 * Or:  TESTHUB_NEW_PASSWORD=... npm run hash-password
 */
import { createInterface } from "node:readline/promises";
import bcrypt from "bcryptjs";

async function main() {
  let password = process.env.TESTHUB_NEW_PASSWORD ?? "";
  if (!password) {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    password = await prompt.question("Password to hash (local use only): ");
    prompt.close();
  }

  if (!password) {
    throw new Error("No password supplied");
  }

  // Escaped for direct use in a Next.js .env file (where `$VAR` expands).
  console.log(bcrypt.hashSync(password, 12).replace(/\$/g, "\\$"));
}

main().catch((error) => {
  console.error(`Could not hash password: ${error.message}`);
  process.exitCode = 1;
});
