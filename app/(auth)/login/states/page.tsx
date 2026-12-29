import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

export const metadata = { title: "Sign In UI State Sheet â€” DevCrew" };

type InputStateCardProps = {
  label: string;
  emailClass: string;
  passwordClass: string;
  emailValue?: string;
  passwordValue?: string;
  passwordType?: "password" | "text";
  disabled?: boolean;
  readOnly?: boolean;
  emailError?: string;
  passwordError?: string;
  valid?: boolean;
};

function InputStateCard({
  label,
  emailClass,
  passwordClass,
  emailValue = "",
  passwordValue = "",
  passwordType = "password",
  disabled = false,
  readOnly = false,
  emailError,
  passwordError,
  valid = false,
}: InputStateCardProps) {
  return (
    <div className="space-y-4 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-2xs">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">{label}</span>
      </div>

      {/* Email sample */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-[#0F172A]">Email</span>
        <div className="relative">
          <Mail
            className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
              emailError ? "text-[#DC2626]" : valid ? "text-[#16A34A]" : "text-[#64748B]"
            }`}
            aria-hidden="true"
          />
          <input
            type="email"
            readOnly
            disabled={disabled}
            aria-readonly={readOnly}
            value={emailValue}
            placeholder="you@example.com"
            tabIndex={-1}
            className={`min-h-[44px] w-full rounded-[8px] border pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none ${emailClass}`}
          />
          {emailError && (
            <AlertCircle className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#DC2626]" aria-hidden="true" />
          )}
          {valid && (
            <CheckCircle2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#16A34A]" aria-hidden="true" />
          )}
        </div>
        {emailError && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{emailError}</span>
          </p>
        )}
      </div>

      {/* Password sample */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-[#0F172A]">Password</span>
        <div className="relative">
          <Lock
            className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
              passwordError ? "text-[#DC2626]" : valid ? "text-[#16A34A]" : "text-[#64748B]"
            }`}
            aria-hidden="true"
          />
          <input
            type={passwordType}
            readOnly
            disabled={disabled}
            aria-readonly={readOnly}
            value={passwordValue}
            placeholder="Enter your password"
            tabIndex={-1}
            className={`min-h-[44px] w-full rounded-[8px] border pl-10 pr-12 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none ${passwordClass}`}
          />
          <span className="absolute right-0 top-1/2 grid min-h-[44px] min-w-[44px] -translate-y-1/2 place-items-center text-[#475569]">
            {passwordType === "text" ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </div>
        {passwordError && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{passwordError}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export default function LoginStatesPage() {
  return (
    <div className="w-full max-w-[1200px] space-y-8 py-4">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">Task Management Center Design System</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            Sign In â€” UI State Sheet
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Side-by-side reference for every Email, Password, Button, and Error Banner state.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0F172A] no-underline transition hover:border-[#4F46E5] hover:text-[#4F46E5]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Sign In
        </Link>
      </header>

      {/* 1. Input states (both fields) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">1. Input States (Email &amp; Password)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InputStateCard
            label="Default"
            emailClass="border-[#CBD5E1] bg-[#FFFFFF]"
            passwordClass="border-[#CBD5E1] bg-[#FFFFFF]"
          />
          <InputStateCard
            label="Hover"
            emailClass="border-[#94A3B8] bg-[#FFFFFF]"
            passwordClass="border-[#94A3B8] bg-[#FFFFFF]"
          />
          <InputStateCard
            label="Focused"
            emailClass="border-[#4F46E5] bg-[#FFFFFF] ring-2 ring-[#4F46E5]/20"
            passwordClass="border-[#4F46E5] bg-[#FFFFFF] ring-2 ring-[#4F46E5]/20"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
          />
          <InputStateCard
            label="Filled"
            emailClass="border-[#CBD5E1] bg-[#FFFFFF]"
            passwordClass="border-[#CBD5E1] bg-[#FFFFFF]"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
          />
          <InputStateCard
            label="Error"
            emailClass="border-[#DC2626] bg-[#FFFFFF]"
            passwordClass="border-[#DC2626] bg-[#FFFFFF]"
            emailValue="alex@"
            emailError="Enter a valid email, like name@example.com"
            passwordError="Enter your password"
          />
          <InputStateCard
            label="Valid"
            emailClass="border-[#16A34A] bg-[#FFFFFF]"
            passwordClass="border-[#16A34A] bg-[#FFFFFF]"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
            valid
          />
          <InputStateCard
            label="Disabled"
            emailClass="border-[#CBD5E1] bg-[#F1F5F9] text-[#64748B] cursor-not-allowed"
            passwordClass="border-[#CBD5E1] bg-[#F1F5F9] text-[#64748B] cursor-not-allowed"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
            disabled
          />
          <InputStateCard
            label="Read-only"
            emailClass="border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
            passwordClass="border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
            readOnly
          />
          <InputStateCard
            label="Browser Autofill"
            emailClass="border-[#CBD5E1] bg-[#EEF2FF]"
            passwordClass="border-[#CBD5E1] bg-[#EEF2FF]"
            emailValue="alex@testhub.dev"
            passwordValue="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
          />
        </div>
      </section>

      {/* 2. Password-specific states */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">2. Password States</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Hidden (Dots + Eye)</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
              <input type="password" readOnly value="SecretPass#1" tabIndex={-1} className="min-h-[44px] w-full rounded-[8px] border border-[#CBD5E1] pl-10 pr-12 text-sm" />
              <span className="absolute right-0 top-1/2 grid min-h-[44px] min-w-[44px] -translate-y-1/2 place-items-center text-[#475569]">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Visible (Text + Eye-Off)</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
              <input type="text" readOnly value="SecretPass#1" tabIndex={-1} className="min-h-[44px] w-full rounded-[8px] border border-[#CBD5E1] pl-10 pr-12 text-sm" />
              <span className="absolute right-0 top-1/2 grid min-h-[44px] min-w-[44px] -translate-y-1/2 place-items-center text-[#0F172A]">
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Focused Toggle</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
              <input type="password" readOnly value="SecretPass#1" tabIndex={-1} className="min-h-[44px] w-full rounded-[8px] border border-[#CBD5E1] pl-10 pr-12 text-sm" />
              <span className="absolute right-0 top-1/2 grid min-h-[44px] min-w-[44px] -translate-y-1/2 place-items-center rounded-[8px] text-[#0F172A] outline-2 outline-offset-[-2px] outline-[#4F46E5]">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Caps Lock Warning</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4F46E5]" aria-hidden="true" />
              <input type="password" readOnly value="SECRETPASS" tabIndex={-1} className="min-h-[44px] w-full rounded-[8px] border border-[#4F46E5] pl-10 pr-12 text-sm ring-2 ring-[#4F46E5]/20" />
              <span className="absolute right-0 top-1/2 grid min-h-[44px] min-w-[44px] -translate-y-1/2 place-items-center text-[#475569]">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Caps Lock is on</span>
            </p>
          </div>
        </div>
      </section>

      {/* 3. Button states */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">3. Button States</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Default</span>
            <button type="button" tabIndex={-1} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-[#4F46E5] px-4 text-sm font-semibold text-white">
              Sign In
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Hover</span>
            <button type="button" tabIndex={-1} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-[#4338CA] px-4 text-sm font-semibold text-white shadow-sm">
              Sign In
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Pressed</span>
            <button type="button" tabIndex={-1} className="inline-flex min-h-[44px] w-full scale-[0.99] items-center justify-center rounded-[8px] bg-[#3730A3] px-4 text-sm font-semibold text-white">
              Sign In
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Keyboard Focus</span>
            <button type="button" tabIndex={-1} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-[#4F46E5] px-4 text-sm font-semibold text-white outline-2 outline-offset-2 outline-[#4F46E5]">
              Sign In
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Disabled</span>
            <button type="button" disabled tabIndex={-1} className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center rounded-[8px] bg-[#4F46E5] px-4 text-sm font-semibold text-white opacity-60">
              Sign In
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Loading</span>
            <button type="button" disabled tabIndex={-1} className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-[8px] bg-[#4F46E5] px-4 text-sm font-semibold text-white opacity-80">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing inâ€¦</span>
            </button>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Success</span>
            <button type="button" tabIndex={-1} className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#16A34A] px-4 text-sm font-semibold text-white">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Signed in</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. Banner error states */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">4. Form Error Banners</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Wrong Credentials</span>
            <div className="flex items-center gap-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Incorrect email or password</span>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Too Many Attempts</span>
            <div className="flex items-center gap-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Too many attempts. Try again in 5 minutes.</span>
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-[#475569]">Network Error</span>
            <div className="flex items-center gap-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Couldn&apos;t connect. Check your internet and try again.</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

