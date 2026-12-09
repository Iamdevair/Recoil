# Recoil

**Pay-per-call USDC monetization and MCP tool gateway for authenticated APIs and exclusive regional/AI data—featuring bounded agent spending mandates, zero-hop direct verification, Origin-Lock protection, and sub-second settlement on Circle’s Arc blockchain.**

Built in partnership with **Arc Studio CLI** (`@circle-fin/arc-studio-cli`, `--skills circle-agent-wallet`).

---

## Live Arc Testnet Deployment (Chain ID `5042002`)

| Component | Value |
|---|---|
| **Contract** | `RecoilVault.sol` |
| **Address** | [`0xbfb61cf89c1d1c707d8bd565997b3c1ab2d881fc`](https://explorer.testnet.arc.io/address/0xbfb61cf89c1d1c707d8bd565997b3c1ab2d881fc) |
| **Deploy Tx** | `0x7d48fbb05f669361cd60391295ab9a74a86a4616fd1f074acad7941de7c25d73` |
| **USDC Token** | `0x3600000000000000000000000000000000000000` (6 decimals) |
| **Treasury & Settler** | `0x0419a58643Cb9bFA1667FAbf2456E3f36c2fcA62` |
| **Protocol Split** | **95% Creator / 5% Treasury** (atomic in Solidity) |
| **Arc Studio Workspace** | [View in Arc Studio](https://studio.arc.io/app/868cb91d-71d8-475d-8bd3-8493d829495b) |

---

## Architecture

- **`onchain/`** — `RecoilVault.sol` + 92 Foundry tests (unit, fuzz, vault-solvency invariant, EIP-712, ERC-1271) built, reviewed, and deployed via **Arc Studio**.
- **`packages/shared/`** — Typed `RecoilVault` ABI, Arc Testnet chain config, domain types, and **Mode A (Direct Mode)** 0ms offline JWT verifier + EIP-712 `SpendVoucher` builder.
- **`apps/gateway/`** — **Hono** Edge Proxy (`/p/:slug`), automated **Origin-Lock Preflight** (`POST /api/preflight`), `x402`-compatible `402 Payment Required` challenges, `2xx`-only metering (`5xx` = `$0.00`), signed call receipts, live regional FX origin (`/mock-origin/fx-rates`), auto-generated OpenAPI/MCP manifests, and **MCP JSON-RPC 2.0 Tool Gateway** (`/mcp`).
- **`apps/web/`** — **Next.js 15 + Tailwind v4 + viem** interactive **Creator Studio** & **Buyer / AI Agent Playground** wired to Arc Testnet via Alchemy RPC.

---

## Quickstart

```bash
# 1. Configure environment
cp .env.example .env
# Add your Alchemy Arc Testnet RPC URL (and optional SETTLER_PRIVATE_KEY)

# 2. Run automated tests & full build
npm test
npm run build

# 3. Start the Gateway (port 4020) and Web UI (port 3000) in two terminals
npm run dev:gateway
npm run dev:web
```

Open **http://localhost:3000** in your browser.

---

## Connect Any MCP Agent (Claude / Cursor / Custom)

```json
{
  "mcpServers": {
    "recoil": {
      "url": "http://localhost:4020/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_SCOPED_RECOIL_SUBKEY>"
      }
    }
  }
}
```

---

## Dec 5 Live Demo Runbook

1. **Origin-Lock Preflight (Creator Studio):**
   - Click **Preset: Unprotected (200)** -> **Run Origin-Lock Check** -> Activation is **BLOCKED** (`HTTP 200` without `x-recoil-secret`).
   - Click **Preset: Locked FX (401)** -> **Run Origin-Lock Check** -> **PASSED** (`HTTP 401`) -> Activate endpoint & inspect its auto-generated **MCP Manifest** and **OpenAPI Spec**.
2. **Mint a Bounded Agent Spending Mandate (Buyer Playground):**
   - Connect your Arc Testnet wallet (or click **Mint Demo Mandate**), set a `$1.00` cap on `ngn-fx-rates`, and mint a scoped Session Sub-Key.
3. **Test `x402` Challenge:**
   - Click **Test x402 (402)** -> Gateway returns `HTTP 402` with `X-402-Vault` and `X-402-Amount` headers pointing to `RecoilVault`.
4. **Live API & MCP Tool Calls + `2xx`-Only Billing:**
   - Select `USDC-NGN` and click **Call Edge Proxy** and **Call via MCP Agent** -> Watch the `$1.00` cap bar drop by `$0.01` per `2xx` call and signed receipts appear in real time.
   - Test **Preset: 500 Error Route** -> Upstream `500` produces a signed **`$0.00`** non-billable receipt.
5. **Instant Refund & Atomic 95/5 Creator Payout:**
   - Click **Instant Refund** to return unspent USDC to the buyer in ~0.5s.
   - Switch to **Creator Studio** and click **Withdraw 95/5 Split** to trigger the atomic 95% Creator / 5% Treasury USDC payout on Arc Testnet.
