import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  GitBranch,
  KeyRound,
  Laptop,
  ShieldCheck,
  Terminal,
  Webhook,
} from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { isAdmin } from "../../../config/auth";
import { requireUser } from "../../../lib/auth/session";

export const metadata = { title: "How to Use â€” DevCrew" };

type StepItem = {
  step: string;
  title: string;
  detail: string;
};

function StepList({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="mt-4 space-y-3">
      {steps.map((item) => (
        <li
          key={item.step}
          className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2/70 p-3.5"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
            {item.step}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{item.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

async function GuideContent() {
  const user = await requireUser();
  const admin = isAdmin(user.role);

  return (
    <main className="space-y-7">
      <PageHeader
        title="How to use Task Management Center"
        description="Step-by-step playbook for Tech Leads and QA Testers covering every workflowâ€”projects, manual testing, QA reports, local runs, and GitHub CI."
        icon={BookOpen}
      />

      {/* Role overview */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted">
              Your Current Role
            </p>
            <h2 className="mt-1 text-lg font-bold text-ink">
              {admin ? "Tech Lead (Admin)" : "QA Tester"}
            </h2>
          </div>
          <span className="ui-badge ui-badge-brand">
            {admin ? "Full workspace & review access" : "Assigned projects, execution & reports"}
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              Tech Lead Responsibilities
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
              <li>â€¢ Add/manage testers in <strong>Team &amp; Members</strong> and control active access.</li>
              <li>â€¢ Create <strong>Projects</strong>, modules, environments, and <strong>Quality Gates</strong>.</li>
              <li>â€¢ Review submitted <strong>QA Reports</strong> (Approve or Request Changes).</li>
              <li>â€¢ Configure <strong>CI Webhooks</strong> for GitHub Actions and local push runs.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ClipboardCheck className="h-4 w-4 text-warning" aria-hidden="true" />
              QA Tester Responsibilities
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
              <li>â€¢ Check <strong>My Dashboard</strong> for assigned projects, modules, and pending work.</li>
              <li>â€¢ Author and execute <strong>Test Cases</strong> with real evidence (screenshots/logs).</li>
              <li>â€¢ Submit <strong>QA Reports</strong> summarizing release readiness for Tech Lead review.</li>
              <li>â€¢ Run local project tests via CLI and push pass/fail results without uploading folders.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Scenario 1: Tech Lead Setup */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-brand">
              <FolderKanban className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                1. Tech Lead: Onboard Team &amp; Set Up a Project
              </h2>
              <p className="text-xs text-muted">
                Do this first whenever starting a new product or sprint.
              </p>
            </div>
          </div>
          {admin && (
            <div className="flex gap-2">
              <Link href="/team" className="ui-btn-secondary px-3 py-1.5 text-xs">
                Team &amp; Members
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link href="/projects" className="ui-btn-secondary px-3 py-1.5 text-xs">
                Projects
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        <StepList
          steps={[
            {
              step: "1",
              title: "Add your testers in Team & Members",
              detail:
                "Open Team & Members (/team), enter each tester's name, email, and designation. Note: 'Active' in the team card means their account is enabled in the organizationâ€”check 'Last login' to see when they actually signed in.",
            },
            {
              step: "2",
              title: "Create a Project & define Modules",
              detail:
                "Go to Projects (/projects) and create a project (e.g., 'MobiGarage Web'). Inside the project, add Modules (e.g., 'Auth', 'Checkout', 'Inventory') and Environments (e.g., 'Staging', 'Production').",
            },
            {
              step: "3",
              title: "Assign Testers to the Project or specific Modules",
              detail:
                "Use the Assignments tab inside the project so testers see only the projects/modules they are responsible for on their My Dashboard.",
            },
            {
              step: "4",
              title: "Enable Quality Gates",
              detail:
                "Configure Quality Gate rules (e.g., minimum pass rate or zero failing automated runs) so the Tech Lead Dashboard automatically flags release blockers.",
            },
          ]}
        />
      </section>

      {/* Scenario 2: Manual Test Cases & Evidence */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-brand">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                2. Testers &amp; Lead: Create &amp; Execute Manual Test Cases
              </h2>
              <p className="text-xs text-muted">
                Daily QA workflow with real execution logs and cloud-stored evidence.
              </p>
            </div>
          </div>
          <Link href="/test-cases" className="ui-btn-secondary px-3 py-1.5 text-xs">
            Open Test Cases
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <StepList
          steps={[
            {
              step: "1",
              title: "Create or filter Test Cases",
              detail:
                "Open Test Cases (/test-cases), pick a Project and Module, and add clear Preconditions, Steps, and Expected Result.",
            },
            {
              step: "2",
              title: "Record a Manual Execution",
              detail:
                "Click into a Test Case, choose the result status (PASS, FAIL, BLOCKED, or SKIPPED), write the Actual Result, and add any tester comments.",
            },
            {
              step: "3",
              title: "Attach Screenshots or Logs as Evidence",
              detail:
                "Upload PNG, JPEG, WebP, GIF, TXT, CSV, JSON, or PDF evidence directly on the execution. Files are stored securely in private cloud storageâ€”never public.",
            },
            {
              step: "4",
              title: "Save as Draft or Finalize",
              detail:
                "Use Draft while still testing; mark Finalize once the result is ready to count toward project analytics and quality gates.",
            },
          ]}
        />
      </section>

      {/* Scenario 3: QA Reports & Review */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-brand">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                3. QA Reports: Submit &amp; Tech Lead Review
              </h2>
              <p className="text-xs text-muted">
                Formal sign-off loop between testers and the Tech Lead.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/reports/new" className="ui-btn-secondary px-3 py-1.5 text-xs">
              New Report
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href="/reports" className="ui-btn-secondary px-3 py-1.5 text-xs">
              All Reports
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <StepList
          steps={[
            {
              step: "1",
              title: "Tester drafts and submits a QA Report",
              detail:
                "Go to New Report (/reports/new), select the Project, summarize tested scope, known bugs, and overall recommendation, then submit it for review.",
            },
            {
              step: "2",
              title: "Tech Lead reviews & comments",
              detail:
                "The report appears in 'Next actions' on the Tech Lead Dashboard and in QA Reports (/reports). The Tech Lead can leave review comments and either Approve or Request Changes.",
            },
            {
              step: "3",
              title: "Revision history is preserved",
              detail:
                "If changes are requested, the tester updates the report and resubmitsâ€”previous versions and comments stay tracked for auditability.",
            },
          ]}
        />
      </section>

      {/* Scenario 4 & 5: Local Projects + GitHub CI */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-brand">
              <GitBranch className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                4. Automated Runs: Local Projects &amp; GitHub Repositories
              </h2>
              <p className="text-xs text-muted">
                Test both local laptop codebases and GitHub repos without ever storing source folders in Task Management Center.
              </p>
            </div>
          </div>
          {admin && (
            <Link href="/webhooks" className="ui-btn-secondary px-3 py-1.5 text-xs">
              Configure Webhooks
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Laptop className="h-4 w-4 text-brand" aria-hidden="true" />
              Option A: Testing a Local Project (No Folder Upload)
            </p>
            <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-muted">
              <li>1. Tech Lead enables a webhook source (e.g. <code>local-cli</code>) for the project under <strong>Webhooks</strong>.</li>
              <li>2. Tester runs tests locally on their laptop using the push-runner command:</li>
            </ol>
            <div className="mt-2.5 rounded-xl border border-line bg-surface p-3 font-mono text-[11px] text-ink overflow-x-auto">
              <div className="flex items-center gap-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">
                <Terminal className="h-3 w-3" aria-hidden="true" />
                Run from any local project folder
              </div>
              <code>
                node scripts/push-local-run.mjs --url https://your-app.vercel.app --project 1 --secret &lt;WEBHOOK_SECRET&gt; --cmd &quot;npm test&quot;
              </code>
            </div>
            <p className="mt-2 text-xs text-muted">
              Only the pass/fail result and run name are sent to Task Management Centerâ€”your project folder stays on your laptop.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Webhook className="h-4 w-4 text-warning" aria-hidden="true" />
              Option B: Testing via GitHub Repository
            </p>
            <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-muted">
              <li>1. Tech Lead enables a webhook source (e.g. <code>github-actions</code>) for the project under <strong>Webhooks</strong>.</li>
              <li>2. Tester clicks the repo link on the project or dashboard to clone/pull locally, writes tests in <code>tasks/</code>, and pushes to a branch like <code>qa/tests/auth</code>.</li>
              <li>3. In your GitHub repo&apos;s workflow, after tests finish, send a <code>POST</code> request to <code>/api/webhooks/ci</code> with header <code>x-testhub-webhook-secret</code>:</li>
            </ol>
            <pre className="mt-2.5 rounded-xl border border-line bg-surface p-3 font-mono text-[11px] text-ink overflow-x-auto">
{`{
  "projectId": 1,
  "moduleId": 2,
  "assignmentId": 5,
  "source": "github-actions",
  "event": "RUN_COMPLETED",
  "externalId": "gh-run-12345",
  "runName": "CI: qa/tests/auth",
  "branch": "qa/tests/auth",
  "testsTotal": 12,
  "testsPassed": 12,
  "testsFailed": 0,
  "testsSkipped": 0
}`}
            </pre>
            <p className="mt-2 text-xs text-muted">
              Use <code>RUN_COMPLETED</code> on pass, <code>RUN_FAILED</code> on failure, or <code>RUN_CANCELLED</code> if aborted.
            </p>
          </div>
        </div>
      </section>

      {/* Scenario 5: Account & Security */}
      <section className="ui-card animate-enter p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-soft text-brand">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                5. Account, Profile &amp; Password Management
              </h2>
              <p className="text-xs text-muted">
                Keep your profile and credentials up to date.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/profile" className="ui-btn-secondary px-3 py-1.5 text-xs">
              My Profile
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {admin && (
              <Link href="/team" className="ui-btn-secondary px-3 py-1.5 text-xs">
                Manage Team
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        <StepList
          steps={[
            {
              step: "1",
              title: "Update your avatar & password on first sign-in",
              detail:
                "Open My Profile (/profile) to upload a profile photo (stored in private Supabase Storage), set your designation/joining year, and change your temporary password.",
            },
            {
              step: "2",
              title: "Adding or deactivating team members",
              detail:
                "Only the Tech Lead can add new testers or deactivate an account in Team & Members (/team). Deactivated users cannot sign in, while their past test history remains intact.",
            },
          ]}
        />
      </section>
    </main>
  );
}

export default function GuidePage() {
  return (
    <Suspense fallback={<ConnectivityFallback variant="page" rows={4} />}>
      <GuideContent />
    </Suspense>
  );
}

