"use client";

import { useState } from "react";
import { CheckCircle2, Play, RotateCcw, ShieldAlert } from "lucide-react";

interface LedgerEvent {
  id: number;
  outcome: string;
  http: string;
  charge: string;
  billable: boolean;
}

export function HeroSettlementPrism() {
  const [budget, setBudget] = useState(1.0);
  const [earned, setEarned] = useState(0);
  const [calls, setCalls] = useState(0);
  const [lastTone, setLastTone] = useState<"neutral" | "success" | "notice">(
    "neutral"
  );
  const [statusLine, setStatusLine] = useState(
    "Run a call below to watch the spending cap and creator ledger update."
  );
  const [events, setEvents] = useState<LedgerEvent[]>([]);

  function handlePaidCall() {
    if (budget < 0.01) {
      setLastTone("notice");
      setStatusLine(
        "Spending cap reached ($0.00 left). Refund to reset the demo mandate."
      );
      return;
    }
    const nextBudget = Math.max(0, Number((budget - 0.01).toFixed(2)));
    const nextEarned = Number((earned + 0.01).toFixed(2));
    setBudget(nextBudget);
    setEarned(nextEarned);
    setCalls((c) => c + 1);
    setLastTone("success");
    setStatusLine("HTTP 200 delivered. $0.01 settled from caller cap.");
    setEvents((prev) => [
      {
        id: Date.now(),
        outcome: "Settled",
        http: "200",
        charge: "$0.01",
        billable: true,
      },
      ...prev.slice(0, 2),
    ]);
  }

  function handleFailedCall() {
    setLastTone("notice");
    setStatusLine("Upstream returned HTTP 500. Caller charged $0.00.");
    setEvents((prev) => [
      {
        id: Date.now(),
        outcome: "Free on error",
        http: "500",
        charge: "$0.00",
        billable: false,
      },
      ...prev.slice(0, 2),
    ]);
  }

  function handleRefund() {
    setBudget(1.0);
    setEarned(0);
    setCalls(0);
    setLastTone("neutral");
    setStatusLine("Unused mandate balance returned. Cap reset to $1.00.");
    setEvents([]);
  }

  const pctLeft = Math.round((budget / 1.0) * 100);

  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <h2 className="text-base font-semibold text-ink">
          Live settlement ledger
        </h2>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          Arc Testnet simulation
        </span>
      </div>

      {/* 3-Row Ledger Readout */}
      <dl className="mt-5 divide-y divide-line border-y border-line">
        <div className="flex items-baseline justify-between gap-4 py-3.5">
          <dt className="text-sm text-ink-muted">Caller spending cap</dt>
          <dd className="text-right">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              ${budget.toFixed(2)}
            </span>
            <span className="ml-2 font-mono text-xs tabular-nums text-ink-muted">
              ({pctLeft}% left)
            </span>
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4 py-3.5">
          <dt className="text-sm text-ink-muted">Recoil gate rule</dt>
          <dd className="font-mono text-sm font-semibold tabular-nums text-ink">
            $0.01 per 2xx, $0.00 on error
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4 py-3.5">
          <dt className="text-sm text-ink-muted">Creator balance</dt>
          <dd className="text-right">
            <span className="font-mono text-2xl font-semibold tabular-nums text-success">
              ${earned.toFixed(2)}
            </span>
            <span className="ml-2 font-mono text-xs tabular-nums text-ink-muted">
              ({calls} {calls === 1 ? "call" : "calls"})
            </span>
          </dd>
        </div>
      </dl>

      {/* Cap Meter */}
      <div className="mt-4">
        <div
          role="progressbar"
          aria-label="Remaining caller cap percentage"
          aria-valuenow={pctLeft}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full overflow-hidden rounded-[var(--radius-sm)] bg-surface-subtle"
        >
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${pctLeft}%` }}
          />
        </div>
      </div>

      {/* Controls */}
      <div className="mt-6 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handlePaidCall}
          className="btn-primary text-sm"
        >
          <Play className="h-4 w-4" strokeWidth={1.75} />
          Run $0.01 call
        </button>
        <button
          type="button"
          onClick={handleFailedCall}
          className="btn-secondary text-sm"
        >
          Simulate 500 error ($0.00)
        </button>
        <button
          type="button"
          onClick={handleRefund}
          className="btn-quiet text-sm"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          Refund
        </button>
      </div>

      {/* Status Line */}
      <div
        aria-live="polite"
        className={`mt-5 flex items-start gap-2.5 rounded-[var(--radius-md)] border px-3.5 py-3 text-sm ${
          lastTone === "success"
            ? "border-success/25 bg-success-soft text-success"
            : lastTone === "notice"
            ? "border-line bg-notice-soft text-notice"
            : "border-line bg-surface-subtle text-ink-muted"
        }`}
      >
        {lastTone === "success" ? (
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={1.75}
          />
        ) : (
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={1.75}
          />
        )}
        <span>{statusLine}</span>
      </div>

      {/* Compact Recent Events Table */}
      {events.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-ink-muted">
                <th className="py-2 pr-3 font-semibold">Outcome</th>
                <th className="py-2 pr-3 font-semibold">HTTP</th>
                <th className="py-2 text-right font-semibold">Charge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-mono tabular-nums">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2 pr-3 font-sans font-semibold text-ink">
                    {ev.outcome}
                  </td>
                  <td
                    className={`py-2 pr-3 ${
                      ev.billable ? "text-success" : "text-notice"
                    }`}
                  >
                    {ev.http}
                  </td>
                  <td className="py-2 text-right text-ink">{ev.charge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
