# Phase 0: Agentic Bank Reality Audit Report

**Date:** 2026-12-20  
**Scope:** Baseline v1 repository before applying the 4-Volume Agent Intelligence Upgrade (`00`–`03`).  
**Standard:** Strict honesty — zero theatre.

## 1. Classification Summary of Baseline v1 Agents

Scale: **A** (theatre / static), **B** (prompt-only LLM wrapper), **C** (tool-using with deterministic helpers), **D** (production-grade with external bank connectors & formal sign-off).

| Agent / Service | Baseline Class | Wired Files | Computation | Citations | Permission Check | Tests | Gaps vs Vol 1–3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Central Banking Orchestrator | B | `server.ts`, `server/gemini.ts` | Keyword routing + LLM | Doc title strings only | Route auth only | 0 | No Plan object, no EvidenceItem ledger, no SUFFICIENCY_CHECK, no 9-check Verifier |
| Reconciliation Agent | B/C | `server.ts`, `server/seedData.ts` | Simple `matchConfidence >= 94` flag | None | Route auth only | 0 | Missing 14-step procedure, P1–P7 passes, subset-sum, dedupe, ageing, rule learning, planted-break golden test |
| Exception Investigator | B | `server.ts` | LLM prose | None | Route auth only | 0 | No cross-system timeline, precedent search, or claim-evidence linkage |
| Profitability / Financial Agents | B | `server.ts`, `server/gemini.ts` | Static seed JSON | Summary text | Route auth only | 0 | Missing deterministic PVM decomposition & recompute specs |
| Credit Assessment Agent | B | `server.ts` | LLM prose over textarea | Policy doc text | Route auth only | 0 | Missing balance-sheet footing check, exact ratios, clause-by-clause policy engine |
| Fraud Network Agent | B | `server.ts` | LLM prose over selected node | None | Route auth only | 0 | Missing flow-conservation tracing, mule scoring, optimal freeze point |
| Policy RAG Agent | C- (basic) | `server/store.ts`, `server.ts` | Keyword overlap scoring | Doc titles | Role filters `Confidential` | 0 | Missing clause IDs, version superseding checks, contradiction check, abstention threshold |
| Real-Time Scam Defense (Domain 11) | Missing | None | None | None | None | 0 | Entire Domain 11 + Part A <300ms decision service missing |
| Liquidity Forecasting Agent | A | `server/seedData.ts` | Static 7-day seed | None | Route auth only | 0 | Missing intraday/T+30/T+90 gap ladder & stress scenarios |
| Executive Intelligence Agent | B | `server.ts` | LLM prose | Text labels | Route auth only | 0 | Missing child execution fan-out, conflict surfacing, verifier |
| NBE Directive / Compliance | A | `server/seedData.ts` | Static table | None | Route auth only | 0 | Missing official text vs AI interpretation separation & clause diffs |

## 2. Framework Audit (Volume 0 Sections 2–14)

| Component | Baseline Status | File Path | Missing for Target |
| --- | --- | --- | --- |
| Typed Contracts (`EvidenceItem`, `Claim`, `AgentOutput`, `Proposal`, `Signal`) | Missing | `src/types/banking.ts` | Needs strict runtime schemas in `server/core/contracts.ts` |
| Decimal-safe Calc Library (`calc.*`) | Missing | — | Needs integer/minor-unit exact math with `formula_text` & `inputs_used` |
| Execution Engine (`INTAKE→...→VERIFY→AUDIT`) | Missing | — | Needs bounded replans, repair pass, degraded fallback |
| Policy Engine + Autonomy (`L0`–`L3`) + Kill Switch | Partial | `server.ts` | Needs per-tool policy evaluation, `maker != checker`, live Redis/memory kill switch |
| 9-Check Verifier | Missing | — | Needs schema, linkage, numeric recompute, citation check, guardrails, freshness |
| Signal Bus (dedupe, TTL, topics) | Missing | — | Needs transactional topic bus with idempotency |
| Case Graph | Partial | `server/seedData.ts` | Needs fund-flow conservation traversal |
| Prompt Injection Defence | Missing | `server/gemini.ts` | Needs random per-execution untrusted-data boundary delimiters |
| Hash-Chained Append-Only Audit | Partial | `server/store.ts` | Needs SHA-256 `prevHash`/`hash` chaining + verification |
| Evaluation Harness & 8 Acceptance Tests | Missing | — | Needs automated suite runner + golden planted-break datasets |

## 3. Top Defects Ranked by Severity × Effort × Blast Radius

1. **No numeric recomputation verifier**: LLM outputs could state unverified numbers without deterministic verification.
2. **No prompt-injection boundary**: Untrusted user/doc/reference strings interpolated directly into prompts.
3. **Missing Domain 11 (Customer Protection & Scam Defense)** and low-latency non-LLM decision service.
4. **Reconciliation lacks 7-pass matching (P1–P7)**, duplicate screening, subset-sum, and planted-break evaluation.
5. **Audit log lacks hash chaining** for tamper detection.
6. **No Policy Engine / Kill Switch / Autonomy grants (`L0`–`L3`)** gating agent actions.
7. **Credit assessment lacks deterministic footing & clause-by-clause checks.**
8. **Missing Signal Bus** linking operational anomalies, scam spikes, recon breaks, and treasury warnings.
9. **No Workflow Plan Templates** for the 5 reference multi-agent workflows.
10. **No Cross-Agent Acceptance Test Harness.**

## 4. Security Quick-Scan

- **Secrets:** Verified clean — `GEMINI_API_KEY` read only from `process.env` on server.
- **Direct DB Access / SQL Injection:** No raw SQL present (JSON atomic file store with typed helpers).
- **Auth:** Bearer HMAC tokens held strictly in JS memory.
- **Gaps to close in this upgrade:** Add policy-engine tool denial (`action.execute` forbidden), random untrusted-data boundaries, guardrail scanner blocking PIN/OTP & legal determinations, and hash-chained append-only audit logs.

## 5. Planned Upgrade Sequence (Executed in this Milestone)

1. `server/core/contracts.ts`, `server/core/decimalCalc.ts`, `server/core/policyEngine.ts`, `server/core/signalBus.ts`, `server/core/verifier.ts`, `server/core/engine.ts`
2. `server/domains/reconEngine.ts` (14-step, 7-pass P1–P7 + planted-break golden set)
3. `server/domains/scamService.ts` (Part A <300ms non-LLM scorer + 10 scam agents + multilingual templates + fund-flow conservation tracer)
4. `server/domains/creditAndLiquidity.ts` (Deterministic credit validation + clause checks + intraday/90-day liquidity ladder)
5. `server/domains/evalHarness.ts` (8 automated cross-agent acceptance tests)
6. Wire upgraded routes into `server.ts` with SHA-256 hash-chained audit logging & 5 reference workflow plans
7. Add `ScamDefenseView.tsx`, `TracesEvalsView.tsx`, and upgrade `OperationsView`, `CreditView`, `TreasuryView`, `CopilotPanel`, and `AdminView`.
