"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
} from "lucide-react";
import { MirrorCard } from "@/components/MirrorCard";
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
    <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0B1120] shadow-xl shadow-slate-900/15">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <span className="font-mono text-xs text-slate-300">{filename}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            {lang}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/15"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-sky-100/95">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const TOC = [
  { id: "paths", label: "Choose Your Path" },
  { id: "zero-code", label: "Path 1 · Zero-Code Wrap" },
  { id: "four-lines", label: "Path 2 · The 4-Line Gate" },
  { id: "direct-mode", label: "Path 3 · Direct Mode (0ms)" },
  { id: "calling-mcp", label: "Calling & MCP Agents" },
  { id: "discontinue", label: "Going Back to Free" },
];

export default function DocsPage() {
  const [framework, setFramework] = useState<FrameworkTab>("nextjs");
  const activeSnippet = SNIPPETS[framework];

  return (
    <div className="arc-daylight-bg relative min-h-screen overflow-hidden text-slate-900">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-24 top-16 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-reverse pointer-events-none fixed -right-24 bottom-12 h-96 w-96 rounded-full bg-indigo-300/25 blur-3xl"
      />
      <div aria-hidden="true" className="arc-light-grid pointer-events-none fixed inset-0 z-0" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] px-5 py-10 sm:px-8">
        {/* Hero Header */}
        <div className="animate-pop mb-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/85 px-3.5 py-1 text-xs font-semibold text-blue-700 shadow-2xs">
              <BookOpen className="h-3.5 w-3.5" />
              Developer Integration Guide
            </div>
            <h1 className="prism-text mt-4 font-display text-4xl font-bold tracking-tight sm:text-5xl">
              Monetize any API in 2 minutes.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Everything you need to lock your backend, verify your link, accept instant
              USDC micro-payments on Arc, and connect AI agents over MCP.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/create"
              className="btn-prism inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              Create a Paid Link
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={getExplorerAddressUrl(VAULT_ADDRESS)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 font-mono text-xs font-semibold text-slate-700 transition hover:border-blue-300"
            >
              RecoilVault ↗
            </a>
          </div>
        </div>

        {/* Full-Width 12-Col Documentation Layout */}
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Sticky Sidebar TOC (3 cols) */}
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block">
            <MirrorCard className="p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                On This Page
              </div>
              <nav className="mt-3 space-y-1">
                {TOC.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs">
                <div className="font-semibold text-blue-950">Need a live sandbox?</div>
                <p className="mt-1 text-blue-800/80">
                  Test a locked API, `$0.01` call, and instant refund right now.
                </p>
                <Link
                  href="/try"
                  className="mt-2.5 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  Open Try &amp; Pay <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </MirrorCard>
          </aside>

          {/* Main Content (9 cols) */}
          <div className="space-y-8 lg:col-span-9">
            {/* Section 1: Choose Your Path */}
            <section id="paths" className="scroll-mt-24">
              <div className="grid gap-4 md:grid-cols-3">
                <a href="#zero-code" className="group block">
                  <MirrorCard tilt className="h-full p-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                      <KeyRound className="h-5 w-5" />
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        Path 1 · Zero-Code
                      </h2>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        0 lines
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      Wrap an API that already uses a header key or URL key (like Alchemy
                      RPC) without touching your server.
                    </p>
                  </MirrorCard>
                </a>

                <a href="#four-lines" className="group block">
                  <MirrorCard tilt className="h-full p-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
                      <Code2 className="h-5 w-5" />
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        Path 2 · 4-Line Gate
                      </h2>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                        2 mins
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      Drop 4 lines at the top of any public route so only paid Recoil
                      requests can enter.
                    </p>
                  </MirrorCard>
                </a>

                <a href="#direct-mode" className="group block">
                  <MirrorCard tilt className="h-full p-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        Path 3 · Direct Mode
                      </h2>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                        0ms hop
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      Verify scoped Recoil JWTs locally inside your backend with zero
                      proxy latency.
                    </p>
                  </MirrorCard>
                </a>
              </div>
            </section>

            {/* Section 2: Path 1 — Zero-Code Wrap */}
            <section id="zero-code" className="scroll-mt-24">
              <MirrorCard className="p-7 sm:p-8">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Path 1: Zero-Code Wrap (60 Seconds)
                  </h2>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Already have an API authenticated by a header (like{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                    x-api-key
                  </code>
                  ) or a private URL key (like an Alchemy RPC endpoint)? You don’t need to
                  write a single line of code.
                </p>

                <ol className="mt-5 grid gap-3 sm:grid-cols-3">
                  <li className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
                    <div className="font-mono text-xs font-bold text-blue-600">Step 1</div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      Paste your URL on /create
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Check <strong>“My API already uses an API key”</strong> and pick{" "}
                      <em>Key in Header</em> or <em>Key in URL</em>.
                    </p>
                  </li>
                  <li className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
                    <div className="font-mono text-xs font-bold text-blue-600">Step 2</div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      Click Auto-Detect Input
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Recoil probes your API, detects its method &amp; sample payload,
                      and pre-fills it for buyers.
                    </p>
                  </li>
                  <li className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
                    <div className="font-mono text-xs font-bold text-blue-600">Step 3</div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      Share your paid link
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Your private key stays hidden on Recoil while callers pay per
                      successful 2xx call.
                    </p>
                  </li>
                </ol>
              </MirrorCard>
            </section>

            {/* Section 3: Path 2 — The 4-Line Gate */}
            <section id="four-lines" className="scroll-mt-24">
              <MirrorCard className="p-7 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700">
                      <Lock className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900">
                        Path 2: The 4-Line Gate
                      </h2>
                      <p className="text-xs text-slate-500">
                        Place at the <strong>very top</strong> of your route handler —
                        before database queries or business logic.
                      </p>
                    </div>
                  </div>

                  {/* Interactive Framework Tabs */}
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
                    {(Object.keys(SNIPPETS) as FrameworkTab[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFramework(key)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          framework === key
                            ? "bg-white text-blue-700 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {SNIPPETS[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visual Request Pipeline Callout */}
                <div className="mt-5 grid gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs sm:grid-cols-3">
                  <div className="flex items-center gap-2 text-slate-700">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>
                      <strong>1. Gate check runs first</strong> (rejects direct calls with
                      401)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Sparkles className="h-4 w-4 shrink-0 text-cyan-600" />
                    <span>
                      <strong>2. Paid Recoil request enters</strong> with your secret
                      header
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong>3. HTTP 2xx settles USDC</strong> (5xx errors cost $0.00)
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

                <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 text-xs text-slate-600">
                  <strong>Next step:</strong> Set{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900">
                    RECOIL_SECRET=your_secret
                  </code>{" "}
                  in your environment variables (Vercel / Render / Railway), redeploy,
                  then paste your URL into{" "}
                  <Link href="/create" className="font-semibold text-blue-600 underline">
                    /create
                  </Link>
                  .
                </div>
              </MirrorCard>
            </section>

            {/* Section 4: Path 3 — Direct Mode (0ms) */}
            <section id="direct-mode" className="scroll-mt-24">
              <MirrorCard className="p-7 sm:p-8">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">
                      Path 3: Direct Mode (0ms Zero-Hop Verification)
                    </h2>
                    <p className="text-xs text-slate-500">
                      For high-scale APIs that want zero proxy hop and offline signature
                      verification.
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <CodeWindow
                    filename="middleware/recoil-direct.ts"
                    lang="TypeScript"
                    code={DIRECT_SNIPPET}
                  />
                </div>
              </MirrorCard>
            </section>

            {/* Section 5: Calling & Connecting AI Agents (MCP + curl) */}
            <section id="calling-mcp" className="scroll-mt-24">
              <MirrorCard className="p-7 sm:p-8">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">
                      Calling Paid Links &amp; Connecting AI Agents
                    </h2>
                    <p className="text-xs text-slate-500">
                      Every published link works over standard HTTP (with x402 headers)
                      and Streamable HTTP MCP.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Terminal className="h-3.5 w-3.5 text-blue-600" />
                      Call from Terminal / Backend
                    </div>
                    <CodeWindow
                      filename="terminal"
                      lang="bash"
                      code={CURL_SNIPPET}
                    />
                  </div>
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Bot className="h-3.5 w-3.5 text-blue-600" />
                      Connect Claude Desktop or Cursor (MCP)
                    </div>
                    <CodeWindow
                      filename="mcp.json"
                      lang="JSON"
                      code={MCP_SNIPPET}
                    />
                  </div>
                </div>
              </MirrorCard>
            </section>

            {/* Section 6: Discontinuing / Going Free */}
            <section id="discontinue" className="scroll-mt-24">
              <MirrorCard className="p-7">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                      <Unlock className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        Zero Lock-In: Going Back to Free &amp; Public
                      </h2>
                      <p className="mt-1 max-w-2xl text-sm text-slate-600">
                        Want to discontinue Recoil at any time? Simply{" "}
                        <strong>delete the 4-line gate</strong> from your route handler
                        and redeploy. Your API immediately becomes free and public again,
                        and you can still <strong>Cash Out</strong> any remaining USDC
                        earnings from your wallet anytime.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/create"
                    className="btn-prism inline-flex shrink-0 items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold"
                  >
                    Try It Now <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </MirrorCard>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
