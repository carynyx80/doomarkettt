# DOOMARKET

A private token launchpad for Elysium (Kinetiq's Hyperliquid L2, chain id `99901`).

Launching and trading happen **off-chain** in an internal program backed by one **company wallet**. Users deposit HYPE (or USDC) to the company wallet. They then launch and trade bonding-curve tokens privately against an internal double-entry ledger. When a token graduates, the company wallet deploys a real ERC-20 and seeds a DEX pool. Holders can then withdraw real tokens or HYPE to any wallet.

Nobody else can see who bought what, how much, or what anyone holds. Public endpoints show only aggregates such as price, market cap, holder count, volume and an anonymous trade feed.

---

## Architecture

```
 user wallet ──(plain HYPE / USDC transfer)──▶ COMPANY WALLET ◀── DepositWatcher (N confirmations, reorg-safe)
                                                    │                          │ credits
                                                    │                          ▼
 web (Next.js) ──SIWE session / REST / WS──▶  api (Fastify) ──▶ Postgres double-entry ledger
                                                    │               (balances, curves, fees, holds)
                                                    │
                     graduation / withdrawals ◀─────┘ TxSender (single nonce stream, gas bumps)
                     deploy ERC-20 · addLiquidityETH · burn LP · burn unsold · transfer to user
```

- **Off-chain program.** Launches, buys, sells, fees and holdings are ledger entries in Postgres. Each trade is one serializable journal entry whose postings for every asset sum to zero. Non-source accounts can never go negative.
- **Company wallet.** One EOA (`COMPANY_WALLET_ADDRESS`) holds all user funds. It receives deposits, pays withdrawals and performs graduations. In live mode its key (`COMPANY_WALLET_PRIVATE_KEY`) is loaded only from the environment. It is used only in `apps/api/src/chain/clients.ts` and never logged.
- **Privacy model.** Users authenticate with SIWE. The api never returns another user's address, balance, trade size or PnL. Creators show as an anonymous `Shade #1234` handle unless they opt in to showing their X handle. The public trade feed shows only `{tokenId, ticker, side, at}`. Websocket `account:*` channels are restricted to their owner. The paper-mode end-to-end test checks every response and websocket message for leaks.
- **Ledger.** Account kinds are `USER`, `CURVE`, `RESERVE`, `PLATFORM_FEES` and `WITHDRAW_HOLD`, plus the source accounts `EXTERNAL`, `MINT` and `FAUCET`, which may go negative. Each asset (`HYPE`, `USDC`, `TOKEN:<id>`) must sum to zero across all accounts. Liabilities are everything held by non-source accounts, and they must never exceed the company wallet's on-chain balance.
- **Bonding curve.** The curve is a pump.fun-style virtual constant product.
  - Starting reserves are **100 virtual HYPE × 1.073B virtual tokens**.
  - Supply is 1B per token: **800M are sold on the curve and 200M are reserved** for DEX liquidity.
  - Selling all 800M raises **~293 HYPE** net of fees.
  - Fees: `TRADE_FEE_BPS` (default 1%), of which `CREATOR_FEE_BPS` goes to the creator.
- **Graduation.** A token graduates when its curve market cap reaches `GRADUATION_MCAP_USD` (at the HYPE/USD price) **or** when the curve sells out. The curve then closes and the graduation worker runs these steps, each idempotent and persisted:
  1. Deploy the ERC-20 (1B supply minted to the company wallet).
  2. Approve the router.
  3. Call `addLiquidityETH(200M reserve + raised HYPE)`.
  4. Transfer all LP tokens to `0x…dEaD`.
  5. Transfer unsold curve tokens to `0x…dEaD`.
  6. Finalize the ledger.

  Holders then own real ERC-20 balances held by the company wallet, which they can withdraw.
- **Withdrawals.** The user signs an EIP-712 message `{asset, amount, destination, nonce, expiry}`. The api checks the nonce, the daily limits and the manual-review threshold, then moves the funds to `WITHDRAW_HOLD`. The withdrawal worker broadcasts the transfer and stores its hash before waiting. A confirmed withdrawal is booked to `EXTERNAL`. A failed one is refunded.

## Monorepo layout

```
apps/
  api/        Fastify api + workers (deposit watcher, withdrawals, graduation, reconciliation), Prisma
    prisma/   schema.prisma + migrations/
    test/     vitest: paper e2e + privacy, ledger, anti-sniper, live Anvil integration
  web/        Next.js frontend (RainbowKit/wagmi, SIWE, admin panel at /admin)
packages/
  shared/     curve math (bigint, no floats), constants, zod schemas, EIP-712 types — used by api and web
  token/      Foundry: DoomarketToken.sol (OpenZeppelin ERC-20) + exported ABI/bytecode, V2 router ABIs,
              test-only MockRouter for the Anvil test
```

## Local setup

Requirements: Node 22, pnpm 10 (`corepack enable`). Docker is optional. Foundry (`anvil`) is only needed for the live integration test.

```bash
pnpm i
cp .env.example .env              # set JWT_SECRET; MODE=paper needs no chain secrets
docker compose up -d              # postgres:16 on 5432, redis:7 on 6379
cp .env apps/api/.env             # or export the vars; Prisma reads apps/api/.env
pnpm --filter @doomarket/shared build && pnpm --filter @doomarket/token build
pnpm --filter @doomarket/api exec prisma migrate deploy   # or: pnpm --filter @doomarket/api migrate:dev
pnpm dev:api                      # http://localhost:4000
pnpm dev:web                      # http://localhost:3000
```

Without Docker, point `DATABASE_URL` at any Postgres 14+ instance. Redis is optional: the withdrawal queue and rate limiter fall back to in-memory when `REDIS_URL` is empty. The test suite starts its own embedded Postgres and needs neither.

Web env goes in `apps/web/.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` and `NEXT_PUBLIC_COMPANY_WALLET`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | — (required) | Postgres connection string |
| `REDIS_URL` | empty | Withdrawal queue + rate-limit store. Empty = in-memory (single instance only) |
| `JWT_SECRET` | — (required, ≥16 chars) | Signs session cookies and websocket tokens |
| `MODE` | `paper` | `paper` = simulated balances. `live` = real chain deposits, withdrawals and graduations |
| `PORT` / `HOST` / `NODE_ENV` | `4000` / `0.0.0.0` / `development` | Server binding. `production` forces Secure cookies |
| `CHAIN_ID` | `99901` | Elysium chain id (SIWE and EIP-712 domain) |
| `RPC_URLS` | `https://rpc.elysium.kinetiq.xyz` | Comma-separated RPCs with failover |
| `COMPANY_WALLET_ADDRESS` | `0xb6354ACBcEE2C1C671bB9606dbC56DEC9F8f9006` | Custody wallet |
| `COMPANY_WALLET_PRIVATE_KEY` | empty | **Live only.** Keep it in host secrets only. Must match the address |
| `USDC_ADDRESS` | empty | USDC ERC-20 on Elysium. Empty = HYPE only |
| `DEX_ROUTER_ADDRESS` | empty | Uniswap-V2-compatible router used at graduation |
| `DEPOSIT_START_BLOCK` | current head | First block scanned on a fresh DB |
| `DEPOSIT_CONFIRMATIONS` | `3` | Confirmations before crediting a deposit |
| `LAUNCH_FEE_HYPE` | `0.1` | Launch fee |
| `TRADE_FEE_BPS` | `100` | Trade fee (bps) |
| `CREATOR_FEE_BPS` | `30` | Creator share of the trade fee (bps of notional, ≤ trade fee) |
| `GRADUATION_MCAP_USD` | `69000` | Market-cap graduation threshold |
| `HYPE_USD_OVERRIDE` | empty | Fixed HYPE/USD price instead of the Hyperliquid `allMids` feed |
| `MANUAL_REVIEW_THRESHOLD` | `50` | Withdrawals above this (HYPE-eq) wait for admin approval |
| `USER_DAILY_WITHDRAW_LIMIT` | `200` | Per-user rolling 24h limit (HYPE-eq) |
| `GLOBAL_DAILY_WITHDRAW_LIMIT` | `5000` | Platform-wide rolling 24h limit (HYPE-eq) |
| `ANTISNIPER_WINDOW_MINUTES` | `5` | Buy-cap window after a token goes live (0 = off) |
| `ANTISNIPER_MAX_BUY_HYPE` | `5` | Max HYPE per wallet during the window |
| `BUNDLE_MAX_BUYERS_PER_SECOND` | `3` | Max distinct wallets buying one token in the same second |
| `ADMIN_WALLETS` | company wallet | Comma-separated wallets allowed into `/admin` |
| `WEB_ORIGIN` | `http://localhost:3000` | CORS origin(s) and SIWE domain: the web URL |
| `PUBLIC_API_URL` | `http://localhost:4000` | Public api URL (used for local-disk upload URLs) |
| `COOKIE_SECURE` | `false` | Force Secure cookies |
| `DISABLE_WORKERS` | `false` | Don't start in-process workers |
| `STORAGE_ENDPOINT` / `STORAGE_BUCKET` / `STORAGE_KEY` / `STORAGE_SECRET` | empty | S3-compatible image storage (R2/S3/MinIO). All four empty = local disk (dev only) |
| `STORAGE_REGION` | `auto` | S3 region |
| `STORAGE_PUBLIC_URL` | `${ENDPOINT}/${BUCKET}` | Public base URL for uploaded images |
| `NEXT_PUBLIC_API_URL` | — | Web: api base URL |
| `NEXT_PUBLIC_WS_URL` | — | Web: api websocket URL (`wss://…/ws`) |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | — | Web: WalletConnect project id |
| `NEXT_PUBLIC_COMPANY_WALLET` | `0xb6354ACBcEE2C1C671bB9606dbC56DEC9F8f9006` | Web: deposit address shown to users (= `COMPANY_WALLET_ADDRESS`) |
| `NEXT_PUBLIC_RPC_URL` / `NEXT_PUBLIC_EXPLORER_URL` / `NEXT_PUBLIC_SITE_URL` | Elysium defaults | Web: optional overrides |

## Paper mode vs live mode

**Paper mode** (`MODE=paper`, the default) needs no keys and sends no chain transactions.
- Every wallet gets 100 Paper HYPE once, at first sign-in.
- Graduations run every step with placeholder addresses.
- Withdrawals confirm instantly in the ledger.

Use it for demos and staging.

**Switching to live:**
1. Set `MODE=live`.
2. Put `COMPANY_WALLET_PRIVATE_KEY` **in Railway service variables only**: not in any file, commit or chat. The api refuses to start if the key does not match `COMPANY_WALLET_ADDRESS`.
3. Set `DEX_ROUTER_ADDRESS` to a Uniswap-V2-compatible router on Elysium. It must expose `factory()`, `WETH()` and `addLiquidityETH`, and its factory must expose `getPair`.
4. Set `USDC_ADDRESS` if USDC deposits/withdrawals should be enabled.
5. Set `DEPOSIT_START_BLOCK` to the current Elysium block at go-live, so the watcher doesn't scan history.
6. Use a fresh database, or one with no paper balances: paper credits are not backed by real funds. Run reconciliation right after switching.
7. Fund the company wallet with a gas buffer (see below), then deploy.

### Funding the company wallet for gas

Every live chain action is paid from the company wallet:
- **Graduation:** 5 txs (deploy ERC-20 + approve + `addLiquidityETH` + 2 transfers for the LP burn and the unsold-token burn). Contract deployment is the largest cost.
- **Withdrawals:** one tx each.

Keep a **HYPE gas buffer on top of user liabilities** and top it up regularly. Reconciliation compares internal liabilities with the wallet's on-chain balance. Gas spending reduces that headroom. If the buffer runs out, user funds start paying for gas and reconciliation fails, which auto-pauses withdrawals.

The admin overview shows the wallet balance next to HYPE liabilities. Platform fees (`PLATFORM_FEES:HYPE`) count as liabilities until you account for them. They are the natural source for topping up gas.

## Admin panel

`/admin` in the web app is available only to wallets in `ADMIN_WALLETS`. The api checks the SIWE session against this list on every `/admin/*` route.

- **Overview:** mode, company wallet on-chain HYPE balance vs HYPE liabilities, platform fees per asset, user and token counts, last reconciliation.
- **Pause switches:** `pauseLaunches`, `pauseTrading` and `pauseWithdrawals` take effect immediately. Reconciliation failures and reorgs that leave a negative balance turn on `pauseWithdrawals` automatically.
- **Fees and limits:** trade fee, creator fee, launch fee, manual-review threshold, per-user and global daily withdrawal limits, anti-sniper window and max buy. These runtime settings override the env defaults and are stored in the DB.
- **Withdrawal review queue:** approve, which queues the withdrawal for broadcast, or reject, which refunds the held amount.
- **Tokens:** hide or unhide a token (moderation). A hidden token disappears from public lists and can't be traded.
- **Graduations:** step, attempts, last error and every tx hash. **Retry** resets the attempt counter and re-runs from the persisted step. A step whose tx already landed is not re-sent.
- **Reconcile now:** runs reconciliation on demand.

## Reconciliation

`reconcile()` checks two things:
1. Every asset's ledger sums to zero (double-entry integrity).
2. In live mode, liabilities ≤ the company wallet's on-chain balance for HYPE, USDC and every graduated token.

It runs 10s after boot, then **hourly**. Admins can also run it from the panel, or from the CLI:

```bash
pnpm --filter @doomarket/api reconcile     # exits 1 if not ok
```

On failure it logs an alert, sets `reconciliationPaused` and pauses withdrawals until an admin investigates.

## Deployment

**Web on Vercel**
- Import the repo and set **Root Directory = `apps/web`**. pnpm workspaces are detected automatically.
- Env: `NEXT_PUBLIC_API_URL=https://<api-domain>`, `NEXT_PUBLIC_WS_URL=wss://<api-domain>/ws`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`, `NEXT_PUBLIC_COMPANY_WALLET`.

**API on Railway**
1. Create a service from the repo. `apps/api/railway.json` builds from the repo root with pnpm. It runs `prisma migrate deploy` on start and health-checks `/health`. Set the service's config path to `apps/api/railway.json` and keep the root directory at `/`, because the api needs the workspace packages. As an alternative, `apps/api/Dockerfile` builds from the repo root with `docker build -f apps/api/Dockerfile .`.
2. Add the **Postgres** and **Redis** plugins and reference their URLs as `DATABASE_URL` and `REDIS_URL`.
3. Set `JWT_SECRET`, `WEB_ORIGIN=https://<your-vercel-domain>`, `PUBLIC_API_URL`, `NODE_ENV=production` and `ADMIN_WALLETS`. For S3/R2 image storage, set `STORAGE_*`. For live mode, add the live variables above.
4. Keep **one replica** (see limitations).

## Testing

```bash
pnpm test                                   # all packages
pnpm --filter @doomarket/api test             # api only
cd apps/api && npx vitest run test/flow.live.anvil.test.ts
```

- The api tests start an **embedded Postgres** (no Docker). Set `TEST_DATABASE_URL` to use your own database instead.
- `flow.paper.test.ts` covers the paper flow end to end: SIWE → launch → trades → graduation → withdrawal → reconcile. It also checks every response and websocket message for privacy leaks.
- `flow.live.anvil.test.ts` spawns **Anvil** and runs the live paths against a test-only V2 MockRouter:
  - on-chain deposits with confirmations and idempotency
  - curve sell-out
  - real graduation: ERC-20 deploy, pool seeded with 200M tokens + raised HYPE, LP at `0xdead`, unsold burned
  - EIP-712 token and HYPE withdrawals confirmed on-chain
  - ledger zero-sum and reconciliation
  - a reorg that orphans a credited deposit

  The suite is skipped when `anvil` is not on PATH.
- `packages/shared` has the curve-math unit tests.

## Security notes

- **Keys.** The company private key lives only in the host's secret env. It is read once in `chain/clients.ts` and never logged: pino redacts `*.privateKey`, `*.COMPANY_WALLET_PRIVATE_KEY`, `*.JWT_SECRET`, `*.signature`, cookies and auth headers. Anyone with this key controls every user's funds. Restrict who can read Railway variables.
- **Custodial risk.** DOOMARKET is custodial. User funds sit in a single EOA, and balances are database entries backed by that wallet. Daily limits, manual review, reconciliation auto-pause and reorg handling reduce the risk but don't remove it. Consider moving excess funds to cold storage and keeping only working liquidity hot.
- **What stays private:** who traded which token, trade sizes, balances, holdings and PnL. The api never exposes these to other users or the public.
- **What is not private:** deposits to and withdrawals from the company wallet are ordinary transfers, publicly visible on Elysium's explorer. An observer can see that an address deposited X HYPE or received Y tokens from DOOMARKET, and timing analysis can link a withdrawal to recent activity. For that reason the UI suggests **withdrawing to a fresh wallet**. Graduated tokens are public ERC-20s, so their DEX trading is public.
- **Deposits must be plain transfers.** The watcher credits top-level native transfers (`tx.to == company`, `value > 0`) and USDC `Transfer` events. It does **not** detect HYPE sent through internal contract calls, such as a smart-contract wallet or a router forwarding funds. Users should send a plain transfer from an EOA. Missed deposits must be credited manually after verification.
- **Signed withdrawals.** Withdrawals require an EIP-712 signature bound to the chain id, a per-user nonce and an expiry, so replays are rejected. SIWE nonces are single-use. Session cookies are httpOnly and SameSite=Lax.

## Known limitations

- **Single api instance.** The websocket hub and the workers run in-process: deposit watcher, withdrawal worker, graduation worker and reconciliation. Running several replicas would duplicate the workers and split websocket fan-out. Scale vertically, or split the workers into a separate service with `DISABLE_WORKERS=true` on the web-facing replicas (WS fan-out would then need Redis pub/sub).
- **DEX price at graduation.** The pool is seeded with all raised HYPE and the 200M reserve, so the opening DEX price is *raised HYPE / 200M*. This can differ from the final curve spot price. It differs most when a token graduates on market cap before selling out.
- **Price feed.** HYPE/USD comes from Hyperliquid's public `allMids` endpoint, cached for 30s. If the feed is unavailable, market-cap graduation pauses: sell-out still graduates. USDC withdrawals then fail with "price unavailable".
- **Reorg depth.** The deposit watcher re-checks the last 20 processed blocks. A deeper reorg needs manual intervention.
