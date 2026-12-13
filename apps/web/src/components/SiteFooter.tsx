import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { CIRCLE_FAUCET_URL, VAULT_ADDRESS, getExplorerAddressUrl } from "@/lib/arc";
import { RecoilLogo } from "./RecoilLogo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 py-12 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-sm)]"
          >
            <RecoilLogo className="h-7 w-7" />
            <span className="font-display text-base font-semibold text-ink">
              Recoil
            </span>
          </Link>
          <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-ink-muted">
            Metered USDC payment gate and MCP tool proxy on Circle’s Arc
            Testnet. Callers set hard spending caps; creators receive 95% on
            withdrawal and failed calls cost $0.00.
          </p>
          <div className="mt-4">
            <a
              href={getExplorerAddressUrl(VAULT_ADDRESS)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] font-mono text-xs text-ink-muted underline decoration-line underline-offset-4 hover:text-ink"
            >
              Vault contract {VAULT_ADDRESS.slice(0, 10)}...
              {VAULT_ADDRESS.slice(-8)}
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-2 lg:col-span-6 lg:justify-items-end">
          <div>
            <h2 className="text-sm font-semibold text-ink">Workspace</h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Overview
                </Link>
              </li>
              <li>
                <Link
                  href="/create"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Create a paid link
                </Link>
              </li>
              <li>
                <Link
                  href="/try"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Try and pay
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">Reference</h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/docs"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Developer docs
                </Link>
              </li>
              <li>
                <Link
                  href="/roadmap"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Protocol roadmap
                </Link>
              </li>
              <li>
                <Link
                  href="/pitch"
                  className="inline-flex min-h-[44px] items-center text-ink-muted hover:text-ink"
                >
                  Pitch deck
                </Link>
              </li>
              <li>
                <a
                  href={CIRCLE_FAUCET_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-ink-muted hover:text-ink"
                >
                  Circle Faucet
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
