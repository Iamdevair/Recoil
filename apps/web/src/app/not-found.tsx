import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { TopNav } from "@/components/TopNav";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 items-center px-4 py-16 sm:px-8 sm:py-24">
        <div className="max-w-[65ch] rounded-[var(--radius-lg)] border border-line bg-surface p-8 sm:p-12">
          <div className="font-mono text-sm font-semibold tabular-nums text-ink-muted">
            HTTP 404
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Page not found
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            That route does not exist on Recoil. If you were trying to call a
            paid API link directly, verify that the URL targets your gateway
            host and begins with{" "}
            <code className="rounded-[var(--radius-sm)] bg-surface-subtle px-1.5 py-0.5 font-mono text-sm text-ink">
              /p/
            </code>
            .
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn-primary text-sm">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Back to overview
            </Link>
            <Link href="/create" className="btn-secondary text-sm">
              Create a paid link
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
            <Link href="/try" className="btn-quiet text-sm">
              Try and pay
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
