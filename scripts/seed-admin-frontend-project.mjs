/**
 * Seeds a reusable Admin Frontend project baseline for local testing.
 * Idempotent: safe to run multiple times. No secrets are printed.
 *
 * Run: node scripts/seed-admin-frontend-project.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_CODE = "ADMIN-FE";
const PROJECT_NAME = "Admin Frontend";
const PROJECT_SOURCE = "E:\\office__project\\admin-frontend";

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.resolve(__dirname, "../.env.local");
  const contents = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  const match = contents.match(/^DATABASE_URL=(.*)$/m);
  if (!match) throw new Error("DATABASE_URL is missing.");
  return match[1].trim();
}

async function ensureProject(client, { organizationId, createdBy }) {
  const existing = await client.query(
    `SELECT id FROM projects WHERE code = $1 AND organization_id = $2 LIMIT 1`,
    [PROJECT_CODE, organizationId],
  );
  if (existing.rows[0]) {
    const id = Number(existing.rows[0].id);
    await client.query(
      `UPDATE projects
          SET name = $2,
              description = $3,
              source_type = 'LOCAL',
              source_location = $4,
              status = 'ACTIVE',
              is_active = TRUE,
              updated_at = now()
        WHERE id = $1`,
      [
        id,
        PROJECT_NAME,
        "Local admin-frontend project used as the reusable QA/testing baseline.",
        PROJECT_SOURCE,
      ],
    );
    return id;
  }
  const inserted = await client.query(
    `INSERT INTO projects (organization_id, name, code, description, created_by, source_type, source_location)
     VALUES ($1, $2, $3, $4, $5, 'LOCAL', $6)
     RETURNING id`,
    [
      organizationId,
      PROJECT_NAME,
      PROJECT_CODE,
      "Local admin-frontend project used as the reusable QA/testing baseline.",
      createdBy,
      PROJECT_SOURCE,
    ],
  );
  return Number(inserted.rows[0].id);
}

async function ensureModule(client, { projectId, name, code, description }) {
  const existing = await client.query(
    `SELECT id FROM modules WHERE project_id = $1 AND code = $2 LIMIT 1`,
    [projectId, code],
  );
  if (existing.rows[0]) {
    const id = Number(existing.rows[0].id);
    await client.query(
      `UPDATE modules SET name = $2, description = $3, is_active = TRUE, updated_at = now() WHERE id = $1`,
      [id, name, description],
    );
    return id;
  }
  const inserted = await client.query(
    `INSERT INTO modules (project_id, name, code, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [projectId, name, code, description],
  );
  return Number(inserted.rows[0].id);
}

async function ensureAuthTestCase(client, { projectId, moduleId, createdBy, title, description, preconditions, expected, priority, steps }) {
  const existing = await client.query(
    `SELECT id FROM test_cases WHERE project_id = $1 AND module_id = $2 AND title = $3 LIMIT 1`,
    [projectId, moduleId, title],
  );
  let testCaseId;
  if (existing.rows[0]) {
    testCaseId = Number(existing.rows[0].id);
    await client.query(
      `UPDATE test_cases
          SET description = $2, preconditions = $3, expected_result = $4, priority = $5,
              severity = $5, status = 'ACTIVE', test_type = 'MANUAL', is_active = TRUE, updated_at = now()
        WHERE id = $1`,
      [testCaseId, description, preconditions, expected, priority],
    );
  } else {
    const inserted = await client.query(
      `INSERT INTO test_cases
         (project_id, module_id, title, description, preconditions, expected_result, test_type, priority, severity, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'MANUAL',$7,$7,'ACTIVE',$8)
       RETURNING id`,
      [projectId, moduleId, title, description, preconditions, expected, priority, createdBy],
    );
    testCaseId = Number(inserted.rows[0].id);
  }

  await client.query(`DELETE FROM test_steps WHERE test_case_id = $1`, [testCaseId]);
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    await client.query(
      `INSERT INTO test_steps (test_case_id, step_order, action, expected_result)
       VALUES ($1, $2, $3, $4)`,
      [testCaseId, i + 1, step.action, step.expected],
    );
  }
  return testCaseId;
}

async function main() {
  const pool = new Pool({ connectionString: readDatabaseUrl() });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const org = await client.query(`SELECT id FROM organizations ORDER BY id ASC LIMIT 1`);
    const admin = await client.query(`SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE ORDER BY id ASC LIMIT 1`);
    if (!org.rows[0]) throw new Error("No organization found. Run npm run db:setup first.");
    if (!admin.rows[0]) throw new Error("No admin user found.");

    const organizationId = Number(org.rows[0].id);
    const createdBy = String(admin.rows[0].id);

    const projectId = await ensureProject(client, { organizationId, createdBy });
    const authModuleId = await ensureModule(client, {
      projectId,
      name: "Authentication",
      code: "AUTH",
      description: "Login, session/token handling, logout, and protected-route access.",
    });
    await ensureModule(client, {
      projectId,
      name: "Dashboard",
      code: "DASHBOARD",
      description: "Admin dashboard landing experience and navigation after login.",
    });
    await ensureModule(client, {
      projectId,
      name: "Spare Parts",
      code: "SPARE-PARTS",
      description: "Spare parts, inventory, and master-data related flows.",
    });
    await ensureModule(client, {
      projectId,
      name: "Orders",
      code: "ORDERS",
      description: "Order listing and order detail workflows.",
    });
    await ensureModule(client, {
      projectId,
      name: "Inventory",
      code: "INVENTORY",
      description: "Inventory and stock management workflows.",
    });

    const cases = [
      {
        title: "AUTH-001 Login page renders required controls",
        description: "Verify the admin login page renders the core authentication controls.",
        preconditions: "Admin frontend is running and user is logged out.",
        expected: "Email, Password, and Sign In controls are visible.",
        priority: "HIGH",
        steps: [
          { action: "Open the admin login page.", expected: "Login screen loads without error." },
          { action: "Inspect the form fields and primary action.", expected: "Email, Password, and Sign In are visible." },
        ],
      },
      {
        title: "AUTH-002 Empty login form shows validation",
        description: "Verify required-field validation for authentication.",
        preconditions: "Login page is open.",
        expected: "Required validation messages are shown and no sign-in request is sent.",
        priority: "HIGH",
        steps: [
          { action: "Leave Email and Password empty.", expected: "Fields remain empty." },
          { action: "Click Sign In.", expected: "Email and Password required validation messages are shown." },
        ],
      },
      {
        title: "AUTH-003 Invalid email format is rejected",
        description: "Verify email format validation on the login form.",
        preconditions: "Login page is open.",
        expected: "Invalid email format is rejected with a clear message.",
        priority: "MEDIUM",
        steps: [
          { action: "Enter an invalid email value such as admin@.", expected: "Invalid value is accepted as input." },
          { action: "Enter any password and click Sign In.", expected: "Email format validation message is shown." },
        ],
      },
      {
        title: "AUTH-004 Wrong credentials show safe error",
        description: "Verify invalid credentials do not authenticate the user.",
        preconditions: "Login page is open; use invalid test credentials.",
        expected: "User sees an error and remains unauthenticated.",
        priority: "CRITICAL",
        steps: [
          { action: "Enter a valid-format email and an incorrect password.", expected: "Credentials are entered." },
          { action: "Click Sign In.", expected: "Error is shown; user stays on login page; no session/token is stored." },
        ],
      },
      {
        title: "AUTH-005 Valid credentials sign in successfully",
        description: "Verify successful authentication flow.",
        preconditions: "A valid test account exists for the target environment.",
        expected: "User is authenticated and navigated to the admin dashboard.",
        priority: "CRITICAL",
        steps: [
          { action: "Enter valid test credentials.", expected: "Credentials are accepted." },
          { action: "Click Sign In.", expected: "Success feedback appears and user is redirected to dashboard (/)." },
          { action: "Check stored session/token.", expected: "Auth token and expiration are stored for subsequent requests." },
        ],
      },
      {
        title: "AUTH-006 Protected API requests include bearer token",
        description: "Verify authenticated requests include the auth token.",
        preconditions: "User has signed in successfully.",
        expected: "Protected requests include Authorization: Bearer <token>.",
        priority: "HIGH",
        steps: [
          { action: "Navigate to a protected page that loads profile/data.", expected: "Protected data request is triggered." },
          { action: "Inspect the request headers.", expected: "Authorization bearer token is present." },
        ],
      },
    ];

    for (const item of cases) {
      await ensureAuthTestCase(client, { projectId, moduleId: authModuleId, createdBy, ...item });
    }

    await client.query("COMMIT");
    console.log(`Seeded Admin Frontend baseline project (id=${projectId}) with auth module and ${cases.length} authentication test cases.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
});
