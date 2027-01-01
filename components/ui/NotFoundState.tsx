import Link from "next/link";
import { ArrowRight, FileQuestion, FolderKanban } from "lucide-react";

export function NotFoundState({
  context = "app",
}: {
  context?: "app" | "public";
}) {
  return <main className="flex min-h-[min(72vh,760px)] items-center justify-center px-4 py-10 sm:px-6">
    <section className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-line bg-surface shadow-xl shadow-brand-navy-deep/5">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-navy via-brand to-accent" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-brand-soft/70 blur-3xl" />
      <div className="relative px-6 py-10 text-center sm:px-12 sm:py-14">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-brand/15 bg-brand-soft text-brand shadow-sm">
          <FileQuestion className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.22em] text-brand">404 · Page not found</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">We couldn&apos;t find that page</h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted sm:text-base">
          The project, module, or page may have been removed, or the address may be incomplete. Check the URL or return to a page that is available.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/projects" className="ui-btn min-h-11 justify-center px-5 text-sm no-underline">
            <FolderKanban className="h-4 w-4" aria-hidden="true" /> Go to projects
          </Link>
          <Link href={context === "app" ? "/" : "/login"} className="ui-btn-secondary min-h-11 justify-center px-5 text-sm no-underline">
            {context === "app" ? "Go to your dashboard" : "Sign in"}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <p className="mt-7 text-xs text-muted">If you followed a link, it may be out of date.</p>
      </div>
    </section>
  </main>;
}
