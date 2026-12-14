"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Terminal,
  Unlock,
} from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { TopNav } from "@/components/TopNav";
import { GATEWAY_URL, VAULT_ADDRESS, getExplorerAddressUrl } from "@/lib/arc";

type FrameworkTab = "nextjs" | "vercel" | "express" | "fastapi";

const SNIPPETS: Record<
  FrameworkTab,
  { label: string; filename: string; lang: string; code: string }
> = {
  nextjs: {
    label: "Next.js",
    filename: "app/api/your-route/route.ts",
    lang: "TypeScript",
    code: `import { NextResponse } from "next/server";

export async function GET(req: Request) {
  // --- RECOIL GATE (Delete these 4 lines to go back to free/public) ---
  if (req.headers.get("x-recoil-secret") !== process.env.RECOIL_SECRET) {
    return NextResponse.json(
      { error: "Locked: requires paid Recoil access" },
      { status: 401 }
    );
  }
  // ---------------------------------------------------------------------

  // Your existing API logic runs only for paid requests
  return NextResponse.json({ status: "ok", data: "Your live payload" });
}`,
  },
  vercel: {
    label: "Vercel JS",
    filename: "api/your-route.js",
    lang: "JavaScript",
    code: `export default async function handler(req, res) {
  // --- RECOIL GATE (Delete these 4 lines to go back to free/public) ---
  if (req.headers["x-recoil-secret"] !== process.env.RECOIL_SECRET) {
    return res.status(401).json({ error: "Locked: requires paid Recoil access" });
  }
  // ---------------------------------------------------------------------

  // Your existing API logic runs only for paid requests
  res.status(200).json({ status: "ok", data: "Your live payload" });
}`,
  },
  express: {
    label: "Express",
    filename: "server.js",
    lang: "JavaScript",
    code: `function requireRecoil(req, res, next) {
  if (req.headers["x-recoil-secret"] !== process.env.RECOIL_SECRET) {
    return res.status(401).json({ error: "Locked: requires paid Recoil access" });
  }
  next();
}

// Attach to any route you want to monetize:
app.get("/api/rates", requireRecoil, (req, res) => {
  res.json({ pair: "USDC-NGN", rate: 1635.5 });
});`,
  },
  fastapi: {
    label: "FastAPI",
    filename: "main.py",
    lang: "Python",
    code: `import os
from fastapi import FastAPI, Header, HTTPException

app = FastAPI()

@app.get("/api/rates")
def get_rates(x_recoil_secret: str | None = Header(default=None)):
    # --- RECOIL GATE (Delete these 2 lines to go back to free/public) ---
    if x_recoil_secret != os.environ.get("RECOIL_SECRET"):
        raise HTTPException(status_code=401, detail="Locked: requires paid Recoil access")
    # ---------------------------------------------------------------------

    return {"pair": "USDC-NGN", "rate": 1635.5}`,
  },
};

const DIRECT_SNIPPET = `import { verifyRecoilJwt } from "@recoil/shared";

export async function handleRequest(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  const check = await verifyRecoilJwt(token ?? "", process.env.RECOIL_JWT_SECRET!);

  if (!check.valid) {
    return Response.json({ error: "Payment Required" }, { status: 402 });
  }

  // Zero proxy hop — serve directly from your origin in 0ms
  return Response.json({ ok: true, sessionId: check.payload?.sid });
}`;

const CURL_SNIPPET = `curl -i "${GATEWAY_URL}/p/your-slug" \\
  -H "Authorization: Bearer <YOUR_SCOPED_RECOIL_KEY>"`;

const MCP_SNIPPET = `{
  "mcpServers": {
    "recoil": {
      "url": "${GATEWAY_URL}/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_SCOPED_RECOIL_KEY>"
      }
    }
  }
}`;

function CodeWindow({
  filename,
  lang,
  code,
}: {
  filename: string;
  lang: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  function copyCode() {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-code-line bg-code-bg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-code-line bg-code-surface px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold text-code-text">
            {filename}
          </span>
          <span className="rounded-[var(--radius-sm)] border border-code-line bg-code-bg px-2 py-0.5 font-mono text-xs text-code-muted">
            {lang}
          </span>
        </div>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-code-line bg-code-bg px-3 text-xs font-semibold text-code-text transition-colors duration-150 hover:border-code-accent"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-code-success" strokeWidth={1.75} />
          ) : (
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-code-text">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const TOC = [
  { id: "paths", label: "Choose your path" },
  { id: "zero-code", label: "Zero-code wrap" },
  { id: "four-lines", label: "The 4-line route gate" },
  { id: "direct-mode", label: "Direct mode (0ms)" },
  { id: "calling-mcp", label: "Calling and MCP agents" },
  { id: "discontinue", label: "Returning to free access" },
];

export default function DocsPage() {
  const [framework, setFramework] = useState<FrameworkTab>("nextjs");
  const activeSnippet = SNIPPETS[framework];

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-10 sm:px-8 sm:py-14">
        {/* Header */}
        <div className="animate-settle mb-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[65ch]">
            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl">
              Developer integration guide
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-muted">
              Lock your API origin, accept USDC per 2xx call on Arc Testnet, and
              expose every endpoint as an HTTP x402 route and MCP tool.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/create" className="btn-primary text-sm">
              Create a paid link
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
            <a
              href={getExplorerAddressUrl(VAULT_ADDRESS)}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary font-mono text-xs"
            >
              RecoilVault contract
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
            </a>
          </div>
        </div>

        {/* 12-Col Layout */}
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Sticky Sidebar TOC */}
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block">
            <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
              <h2 className="text-sm font-semibold text-ink">Contents</h2>
              <nav aria-label="On this page" className="mt-3 space-y-1">
                {TOC.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-3 text-sm text-ink-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-ink"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="mt-5 rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4 text-sm">
                <div className="font-semibold text-ink">Live sandbox</div>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Test a locked API, $0.01 settlement, and instant refund
                  against the live Recoil gateway.
                </p>
                <Link
                  href="/try"
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-accent underline underline-offset-4 hover:text-accent-hover"
                >
                  Open try and pay
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </Link>
              </div>
            </div>
          </aside>

          {/* Main Documentation Content */}
          <div className="space-y-8 lg:col-span-9">
            {/* Section 1: Path Selector */}
            <section id="paths" className="scroll-mt-24">
              <div className="grid gap-4 md:grid-cols-3">
                <a
                  href="#zero-code"
                  className="flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 transition-colors duration-150 hover:border-line-control hover:bg-surface-subtle"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <KeyRound
                        className="h-5 w-5 text-ink"
                        strokeWidth={1.75}
                      />
                      <span className="rounded-[var(--radius-sm)] bg-success-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-success">
                        0 lines
                      </span>
                    </div>
                    <h2 className="mt-4 font-display text-lg font-semibold text-ink">
                      Zero-code wrap
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      Wrap an API that already uses a header key or URL key
                      without editing your server.
                    </p>
                  </div>
                </a>

                <a
                  href="#four-lines"
                  className="flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 transition-colors duration-150 hover:border-line-control hover:bg-surface-subtle"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Code2 className="h-5 w-5 text-ink" strokeWidth={1.75} />
                      <span className="rounded-[var(--radius-sm)] bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-hover">
                        4 lines
                      </span>
                    </div>
                    <h2 className="mt-4 font-display text-lg font-semibold text-ink">
                      The 4-line gate
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      Add four lines at the top of any public route so only
                      verified Recoil proxy calls enter.
                    </p>
                  </div>
                </a>

                <a
                  href="#direct-mode"
                  className="flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 transition-colors duration-150 hover:border-line-control hover:bg-surface-subtle"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Layers className="h-5 w-5 text-ink" strokeWidth={1.75} />
                      <span className="rounded-[var(--radius-sm)] bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
                        0ms hop
                      </span>
                    </div>
                    <h2 className="mt-4 font-display text-lg font-semibold text-ink">
                      Direct mode
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      Verify scoped Recoil JWTs offline inside your backend with
                      zero proxy latency.
                    </p>
                  </div>
                </a>
              </div>
            </section>

            {/* Section 2: Zero-Code Wrap */}
            <section
              id="zero-code"
              className="scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-ink" strokeWidth={1.75} />
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Zero-code wrap (existing API keys)
                </h2>
              </div>
              <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">
                If your endpoint already requires a header such as{" "}
                <code className="rounded-[var(--radius-sm)] bg-surface-subtle px-1.5 py-0.5 font-mono text-sm text-ink">
                  x-api-key
                </code>{" "}
                or embeds a key in the URL (such as an Alchemy RPC URL), publish
                it without writing code.
              </p>

              <ol className="mt-6 grid gap-4 sm:grid-cols-3">
                <li className="rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4">
                  <div className="font-mono text-xs font-semibold text-ink-muted">
                    1. Configure origin
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-ink">
                    Paste your URL on /create
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Enable “My API already uses an API key” and choose header or
                    URL placement.
                  </p>
                </li>
                <li className="rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4">
                  <div className="font-mono text-xs font-semibold text-ink-muted">
                    2. Inspect schema
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-ink">
                    Run auto-detect input
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Recoil detects HTTP method and sample payloads so buyers can
                    test immediately.
                  </p>
                </li>
                <li className="rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4">
                  <div className="font-mono text-xs font-semibold text-ink-muted">
                    3. Share proxy URL
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-ink">
                    Publish your paid link
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Your private origin secret remains on the gateway while
                    callers pay per 2xx response.
                  </p>
                </li>
              </ol>
            </section>

            {/* Section 3: 4-Line Route Gate */}
            <section
              id="four-lines"
              className="scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-5 w-5 text-ink" strokeWidth={1.75} />
                    <h2 className="font-display text-2xl font-semibold text-ink">
                      The 4-line route gate
                    </h2>
                  </div>
                  <p className="mt-2 max-w-[60ch] text-sm text-ink-muted">
                    Place this guard at the top of your handler before database
                    queries or upstream logic execute.
                  </p>
                </div>

                {/* Framework Switcher */}
                <div
                  role="tablist"
                  aria-label="Backend framework"
                  className="inline-flex flex-wrap rounded-[var(--radius-md)] border border-line-control bg-surface-subtle p-1"
                >
                  {(Object.keys(SNIPPETS) as FrameworkTab[]).map((key) => (
                    <button
                      key={key}
                      role="tab"
                      type="button"
                      aria-selected={framework === key}
                      onClick={() => setFramework(key)}
                      className={`min-h-[40px] rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors duration-150 ${
                        framework === key
                          ? "bg-surface text-ink"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {SNIPPETS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid gap-3 rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4 text-xs sm:grid-cols-3">
                <div className="flex items-start gap-2 text-ink">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                    strokeWidth={1.75}
                  />
                  <span>
                    Direct calls without the secret header return HTTP 401.
                  </span>
                </div>
                <div className="flex items-start gap-2 text-ink">
                  <KeyRound
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                    strokeWidth={1.75}
                  />
                  <span>
                    Paid gateway calls attach your secret header upstream.
                  </span>
                </div>
                <div className="flex items-start gap-2 text-ink">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    strokeWidth={1.75}
                  />
                  <span>
                    HTTP 2xx bills the caller; 4xx and 5xx cost $0.00.
                  </span>
                </div>
              </div>

              <div className="mt-5">
                <CodeWindow
                  filename={activeSnippet.filename}
                  lang={activeSnippet.lang}
                  code={activeSnippet.code}
                />
              </div>

              <p className="mt-4 rounded-[var(--radius-md)] border border-line bg-surface-subtle px-4 py-3 text-sm text-ink-muted">
                Set{" "}
                <code className="rounded-[var(--radius-sm)] bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
                  RECOIL_SECRET=your_secret
                </code>{" "}
                in your environment variables, redeploy, and register the URL on{" "}
                <Link
                  href="/create"
                  className="font-semibold text-accent underline underline-offset-4"
                >
                  /create
                </Link>
                .
              </p>
            </section>

            {/* Section 4: Direct Mode */}
            <section
              id="direct-mode"
              className="scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
            >
              <div className="flex items-center gap-2.5">
                <Layers className="h-5 w-5 text-ink" strokeWidth={1.75} />
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Direct mode (0ms offline verification)
                </h2>
              </div>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-muted">
                High-throughput services can verify scoped Recoil session JWTs
                directly inside their own middleware with zero proxy hop.
              </p>
              <div className="mt-5">
                <CodeWindow
                  filename="middleware/recoil-direct.ts"
                  lang="TypeScript"
                  code={DIRECT_SNIPPET}
                />
              </div>
            </section>

            {/* Section 5: Calling & MCP */}
            <section
              id="calling-mcp"
              className="scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
            >
              <div className="flex items-center gap-2.5">
                <Bot className="h-5 w-5 text-ink" strokeWidth={1.75} />
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Calling paid links and connecting MCP clients
                </h2>
              </div>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-muted">
                Published endpoints accept standard HTTP requests with an x402
                session sub-key and Streamable HTTP JSON-RPC 2.0 calls over MCP.
              </p>

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                    <Terminal
                      className="h-4 w-4 text-ink-muted"
                      strokeWidth={1.75}
                    />
                    HTTP request
                  </div>
                  <CodeWindow
                    filename="terminal"
                    lang="bash"
                    code={CURL_SNIPPET}
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                    <Bot
                      className="h-4 w-4 text-ink-muted"
                      strokeWidth={1.75}
                    />
                    Claude Desktop or Cursor
                  </div>
                  <CodeWindow
                    filename="mcp.json"
                    lang="JSON"
                    code={MCP_SNIPPET}
                  />
                </div>
              </div>
            </section>

            {/* Section 6: Zero Lock-In */}
            <section
              id="discontinue"
              className="scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-line bg-notice-soft text-notice">
                    <Unlock className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <div className="max-w-[60ch]">
                    <h2 className="font-display text-xl font-semibold text-ink">
                      Returning to free public access
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      To remove Recoil at any time, delete the 4-line check from
                      your route handler and redeploy. Your API immediately
                      accepts public traffic again, and any settled USDC in{" "}
                      <code className="font-mono text-xs text-ink">
                        RecoilVault
                      </code>{" "}
                      remains withdrawable from your wallet.
                    </p>
                  </div>
                </div>
                <Link href="/create" className="btn-primary text-sm">
                  Create a paid link
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
