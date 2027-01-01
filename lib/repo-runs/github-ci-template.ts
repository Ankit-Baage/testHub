export const TESTHUB_CI_WORKFLOW_PATH = ".github/workflows/testhub-ci.yml";
export const TESTHUB_CI_SCRIPT_PATH = ".github/scripts/report-to-testhub.mjs";

export const testHubCiWorkflow = `# Managed by TestHub. Local changes to this file may be replaced during setup.
name: TestHub minimum gate

on:
  push:
  pull_request:
  workflow_dispatch:

jobs:
  testhub-gate:
    runs-on: ubuntu-latest
    steps:
      - name: Check out repository
        uses: actions/checkout@v4
      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Install dependencies
        run: |
          if [ -f package-lock.json ]; then npm ci; else npm install; fi
      - name: Check that a test command exists
        run: node -e "const p=require('./package.json'); if (!p.scripts?.test) { console.error('Add a test script to package.json before running the TestHub gate.'); process.exit(1); }"
      - name: Run repository tests
        id: tests
        continue-on-error: true
        run: npm test
      - name: Check production build
        id: build
        continue-on-error: true
        run: npm run build --if-present
      - name: Lint
        id: lint
        continue-on-error: true
        run: npm run lint --if-present
      - name: Send result to TestHub
        id: testhub-report
        if: always() && github.event_name == 'push'
        env:
          TESTHUB_URL: \${{ vars.TESTHUB_URL }}
          TESTHUB_PROJECT_ID: \${{ vars.TESTHUB_PROJECT_ID }}
          TESTHUB_WEBHOOK_SECRET: \${{ secrets.TESTHUB_WEBHOOK_SECRET }}
          TESTS_OUTCOME: \${{ steps.tests.outcome }}
          BUILD_OUTCOME: \${{ steps.build.outcome }}
          LINT_OUTCOME: \${{ steps.lint.outcome }}
          GITHUB_RUN_URL: \${{ github.server_url }}/\${{ github.repository }}/actions/runs/\${{ github.run_id }}
        run: node .github/scripts/report-to-testhub.mjs
      - name: Fail if a quality gate failed
        if: always()
        env:
          TESTS_OUTCOME: \${{ steps.tests.outcome }}
          BUILD_OUTCOME: \${{ steps.build.outcome }}
          LINT_OUTCOME: \${{ steps.lint.outcome }}
        run: |
          if [[ "$TESTS_OUTCOME" != "success" || "$BUILD_OUTCOME" != "success" || "$LINT_OUTCOME" != "success" ]]; then
            exit 1
          fi
`;

export const testHubCiScript = `// Managed by TestHub. Local changes to this file may be replaced during setup.
const required = ["TESTHUB_URL", "TESTHUB_PROJECT_ID", "TESTHUB_WEBHOOK_SECRET"];
for (const name of required) {
  if (!process.env[name]?.trim()) throw new Error('TestHub repo setup is incomplete: missing ' + name + '.');
}

const outcomes = [process.env.TESTS_OUTCOME, process.env.BUILD_OUTCOME, process.env.LINT_OUTCOME];
const passed = outcomes.every((outcome) => outcome === "success");
const baseUrl = process.env.TESTHUB_URL.replace(/\\/+$/, "");
const branch = process.env.GITHUB_REF_NAME ?? "";
const assignment = /^qa\\/assignment-(\\d+)$/.exec(branch);
const workModuleAssignment = /^qa\\/work-module-(\\d+)$/.exec(branch);
const workProjectAssignment = /^qa\\/work-project-(\\d+)$/.exec(branch);
const reportUrl = process.env.GITHUB_RUN_URL;

const payload = {
  projectId: Number(process.env.TESTHUB_PROJECT_ID),
  testingAssignmentId: assignment ? Number(assignment[1]) : null,
  assignmentId: workModuleAssignment || workProjectAssignment ? Number((workModuleAssignment || workProjectAssignment)[1]) : null,
  assignmentKind: workProjectAssignment ? "PROJECT" : "MODULE",
  source: "github-actions",
  event: passed ? "RUN_COMPLETED" : "RUN_FAILED",
  externalId: 'run-' + process.env.GITHUB_RUN_ID + '-' + process.env.GITHUB_RUN_ATTEMPT,
  runName: process.env.GITHUB_WORKFLOW + ' #' + process.env.GITHUB_RUN_NUMBER,
  actor: process.env.GITHUB_ACTOR ?? "github-actions",
  branch,
  commitSha: process.env.GITHUB_SHA ?? "",
  pullRequestUrl: "",
  reportUrl,
  minimumGateStatus: passed ? "PASSED" : "FAILED",
  testSuiteStatus: process.env.TESTS_OUTCOME === "success" ? "PASSED" : "FAILED",
};

const response = await fetch(baseUrl + '/api/webhooks/ci', {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-testhub-webhook-secret": process.env.TESTHUB_WEBHOOK_SECRET,
  },
  body: JSON.stringify(payload),
});
const responseBody = await response.text();
if (!response.ok) throw new Error('TestHub webhook returned ' + response.status + ': ' + responseBody);
console.log('TestHub recorded run ' + responseBody);
`;
