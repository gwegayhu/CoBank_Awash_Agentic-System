# AGENTIC BANK: AGENT INTELLIGENCE UPGRADE: VOLUME 0
# MASTER INSTRUCTIONS AND CODE-LEVEL FRAMEWORK SPECIFICATION

**Pack contents:** 00 this file (framework) | 01 Operations, Financial, Knowledge agents | 02 Financial Crime, Scam Defense, Customer agents | 03 Credit, Risk, Treasury, Compliance, Strategic agents
**Audience:** AI coding agent working inside the existing AGENTIC BANK repository (Python, FastAPI, LangGraph, PostgreSQL, Redis, Kafka)
**Read order:** this file fully, then Volume 1, 2, 3 as you reach each agent.

---

## 0. MISSION AND OPERATING RULES

Transform every agent from "an LLM prompt that talks about banking" into a worker that **gathers evidence with typed tools, computes with deterministic code, reasons over the evidence, proves its work, and stops where a human must decide.**

Rules:
1. **Audit first.** Phase 0 (Section 16) is mandatory and gates all changes.
2. **Incremental.** One framework component or one agent per iteration. Run tests before continuing. Never leave main broken.
3. **Preserve working code.** Refactor, don't rewrite, unless the audit shows it is unsalvageable (explain why).
4. **No theatre.** Anything mocked is labelled `MOCK` in code, API responses and UI. No number, citation, ID or status may be produced unless computed or retrieved.
5. **Money safety.** `decimal.Decimal` only; quantise with banker's rounding unless the product rule says otherwise; currency carried with every amount; no float arithmetic in any financial path.
6. **No agent writes to financial records.** Agents create **Proposals** (Section 5.6). Execution happens in a separate, human-approved, maker-checker path.
7. **Permissions live in the backend.** The prompt never enforces access. Every tool call passes the policy engine.
8. **Configuration over constants.** Every threshold, weight, tolerance and limit is configuration with `owner`, `source`, `effective_from`, `version`. No regulatory number is hard-coded without a source and effective date.
9. **Report honestly** (Section 17).

---

## 1. REPOSITORY CONVENTIONS (adapt to what exists)

```
backend/
  app/
    agents/<domain>/<agent_id>/{contract.py, procedure.py, tools.py, prompts/, schemas.py, tests/, golden/}
    core/{engine, planner, verifier, policy, evidence, signals, memory, gateway, prompts, approvals, audit}
    tools/{data, calc, ml, graph, docs, case, action, notify}
    services/            # domain services (reconciliation_service, scoring_service, ...)
    models/ schemas/ api/
  evals/{datasets, scorers, suites, reports}
  synthetic/{generators, answer_keys}
docs/{audit, agents, adr}
```
Each agent folder must contain: `contract.py`, `procedure.py` (deterministic skeleton of the steps), `schemas.py`, `prompts/` (versioned), `golden/` (data + answer key), `tests/`.

---

## 2. DATA CONTRACTS (implement exactly; extend, don't weaken)

```python
class Money(BaseModel):  amount: Decimal; currency: constr(min_length=3,max_length=3)

class EvidenceItem(BaseModel):
    evidence_id: UUID
    execution_id: UUID
    source_type: Literal["query","calc","model","document","graph","signal","user_input"]
    source_ref: str                 # query_template_id | calc_name@version | doc_id#chunk_id | model_id@version
    params_hash: str                # hash of inputs
    result_hash: str                # hash of result payload
    result_ref: str                 # pointer to stored payload (object storage)
    classification: Literal["public","internal","confidential","restricted"]
    as_of: datetime                 # data freshness
    created_at: datetime

class Claim(BaseModel):
    claim_id: str
    text: str
    kind: Literal["number","statement","recommendation","citation"]
    evidence_ids: list[UUID]        # required, non-empty for number/statement/citation
    recompute_spec: dict | None     # how the verifier re-derives the value (calc name + params or query id)
    value: Decimal | str | None

class AgentOutput(BaseModel):
    execution_id: UUID; agent_id: str; agent_version: str; prompt_version: str; model_id: str
    status: Literal["complete","partial","needs_human","failed","degraded"]
    summary: str
    claims: list[Claim]
    findings: list[dict]            # agent-specific typed payload (each agent defines its own schema)
    proposals: list[Proposal]       # actions awaiting approval
    assumptions: list[str]
    limitations: list[str]          # missing data, staleness, low confidence fields
    confidence: Confidence          # score 0-1 + basis (e.g. "retrieval_recall_proxy", "model_calibration")
    escalations: list[Escalation]
    data_freshness: dict[str, datetime]

class Proposal(BaseModel):
    proposal_id: UUID; type: str    # propose_journal | propose_freeze | propose_hold | propose_message | propose_report_submission ...
    payload: dict; reversible: bool; amount: Money | None
    required_approver_role: str; maker: str   # agent id
    expires_at: datetime; evidence_ids: list[UUID]

class Signal(BaseModel):
    signal_id: UUID; type: str; version: int
    subject: dict                   # {"account_id":..., "customer_id":...}
    severity: Literal["info","low","medium","high","critical"]
    payload: dict; evidence_ids: list[UUID]
    producer: str; produced_at: datetime; dedupe_key: str; ttl_seconds: int
```
Every table that stores these has `tenant_id`, `created_by`, `created_at`, and is append-only (corrections are new rows).

---

## 3. EXECUTION ENGINE (LangGraph)

### 3.1 State
```python
class ExecState(TypedDict):
    execution_id, tenant_id, user (id, roles, attrs), request, trigger
    plan, step_idx, replans
    evidence: list[EvidenceItem], working_memory: dict
    budget: {steps_left, tokens_left, seconds_left, cost_left}
    draft: AgentOutput | None, verifier_report, approvals, errors, degraded: bool
```

### 3.2 Graph
`INTAKE → AUTHZ → PLAN → POLICY_CHECK_PLAN → (GATHER → ANALYZE → SUFFICIENCY_CHECK)* → SYNTHESIZE → VERIFY → (REPAIR once) → APPROVAL? → RESPOND → AUDIT`

- **INTAKE:** validate input schema; attach trigger type; assign `execution_id`; open trace.
- **AUTHZ:** resolve user roles/attributes; resolve data scopes (branch, department, tenant, classification ceiling).
- **PLAN:** planner returns a `Plan` of typed steps `{step_id, goal, tool, params_template, depends_on, expected_evidence, stop_condition}`. For well-known agents the plan skeleton comes from `procedure.py`; the LLM only fills ambiguous choices. Free-form LLM plans are allowed only for the Copilot router and exploratory research agents.
- **POLICY_CHECK_PLAN:** every step's tool and scope validated before anything runs. Denied steps are removed and recorded as limitations.
- **GATHER/ANALYZE:** execute steps (parallel where `depends_on` allows). Each tool result becomes an `EvidenceItem`.
- **SUFFICIENCY_CHECK** (deterministic first): after each batch check
  (a) required evidence kinds present; (b) no empty result where non-empty expected; (c) freshness within configured max age; (d) cross-source consistency checks defined in the procedure (e.g., ledger total equals sum of components within tolerance); (e) coverage of the question's entities.
  If any check fails and `replans < max_replans`: **re-plan** with the failure reason (broaden window, alternate source, decompose). Otherwise continue with `partial` status and explicit limitations.
- **SYNTHESIZE:** structured-output LLM call receiving **only** evidence payloads and the output schema; must emit `claims` linked to `evidence_ids`.
- **VERIFY:** Section 6.
- **APPROVAL:** if proposals exist or the contract's escalation rules fire, route to maker-checker queue.
- **AUDIT:** write trace, evidence, verifier report, cost, latency, prompt and model versions.

### 3.3 Budgets and failure handling
- Budgets enforced in the engine: max steps, tool calls, tokens, wall-clock seconds, cost. On exhaustion return `partial` with what is proven.
- Tool retries: only for tools flagged `safe_to_retry`; exponential backoff with jitter, max 3. Side-effecting tools require idempotency keys.
- Model failure: fall back to configured secondary model; if both fail, return deterministic results only with `degraded=True`.
- Cancellation and timeouts propagate to child executions.
- Multi-agent: parent creates child executions, each with its own contract and budget; the parent's budget is the sum cap. Child outputs are verified before the parent uses them.

---

## 4. TOOL LAYER

### 4.1 Registration
```python
@tool(name="data.query_recon_breaks", scope="read", classification="confidential",
      input=ReconBreaksIn, output=ReconBreaksOut, safe_to_retry=True,
      rate_limit="60/min", cost_units=2, row_level_security=True)
def query_recon_breaks(ctx: ToolContext, p: ReconBreaksIn) -> ReconBreaksOut: ...
```
- Queries are **named, parameterised templates** in `tools/data/queries/*.sql` with row-level security enforced by the DB session (`SET app.tenant_id`, `app.branch_scope`, etc.). **No free-form SQL from any LLM.**
- Every tool has: unit tests, a contract test for schema stability, a permission test (denied path), and a freshness field in its output.
- Tool output is truncated by *schema-aware summarisation* (never blind truncation) when large; full payload remains in object storage and is referenced by `result_ref`.

### 4.2 Tool families (minimum set to implement)
- `data.*`: transactions, accounts, balances, GL, settlements, loans, deposits, customers, complaints, branches, products, limits, KPIs.
- `calc.*` (deterministic library, versioned, 100% unit-tested with worked examples):
  `ratio_liquidity`, `ratio_leverage`, `dscr`, `icr`, `ebitda_margin`, `roe_roa`, `nim`, `cost_to_income`, `variance_pvm` (price-volume-mix), `driver_tree`, `amortization_schedule`, `ecl_stage_pd_lgd_ead`, `roll_rate_matrix`, `vintage_curve`, `hhi_concentration`, `lcr_like_metric`, `nsfr_like_metric` (parameter tables from config), `liquidity_gap_ladder`, `duration_gap`, `fx_net_open_position`, `var_historical`, `forecast_ets_arima_ensemble`, `backtest_forecast`, `match_score_*`, `statistical_control_limits`, `benford_test`, `isolation_scores`.
- `ml.*`: `score_fraud_txn`, `score_mule`, `score_churn`, `score_credit`, `score_anomaly`; each returns score, calibrated probability, top-k feature contributions (SHAP or equivalent), `model_id@version`, and feature snapshot hash.
- `graph.*`: `neighbors(k, filters)`, `shortest_paths`, `community_detect`, `shared_attributes`, `fund_flow_trace(max_hops, min_amount, time_window)`, `centrality`.
- `docs.*`: `search(query, filters)` (permission-filtered **before** retrieval), `get_chunk`, `get_clause(policy_id, clause_id, as_of)`, `compare_versions`.
- `case.*`: create, append_evidence, link_entities, assign, set_status, add_note.
- `action.propose_*`: journal, freeze, hold, message, report_submission, limit_change, rule_change. Return a `Proposal` only.
- `notify.*`: send from **approved template ID** with validated variables only.

### 4.3 Deterministic calc standards
- All calc functions accept and return `Decimal`; rounding mode and precision are explicit parameters; each returns `{value, formula_text, inputs_used, warnings}` so the verifier and UI can display the working.
- Each financial calc ships with at least 10 worked test cases including edge cases (zero denominator, negative equity, currency mismatch, missing period).

---

## 5. POLICY ENGINE, APPROVALS, AUTONOMY

### 5.1 Decision inputs
`user (roles, attributes, department, branch, clearance)`, `tool + scope`, `data classification`, `tenant`, `amount`, `time`, `agent autonomy level`, `execution risk score`, `case sensitivity (e.g., staff-related, VIP)`.
Implement via OPA/Rego or an equivalent rule engine with tests. Example rules:
- Deny if `classification > user.clearance`.
- Deny any `action.*` tool with scope `execute` (none exist for agents).
- Require `maker != checker` and `checker.role in required_approver_role`.
- Deny cross-department reads unless the user's role grants that department.
- Deny a tool if the agent's contract does not list it.
- Staff-related or conflicted cases: auto-exclude the user's own accounts and relatives (config-driven conflict list).

### 5.2 Autonomy levels
L0 observe; L1 recommend; L2 prepare a one-click maker-checker action; L3 act alone only within reversible, low-value, pre-approved limits (with undo and expiry). **L4 does not exist.** Autonomy per `(agent, action_type)` is stored in `autonomy_grants` with approver, evidence of shadow performance and expiry; defaults to L1.

### 5.3 Kill switch
Per agent, per action type, and global. Takes effect within seconds (Redis flag checked by the engine at every step). Every change is audited.

### 5.4 Approval workflow
States: `proposed → pending_review → approved | rejected | expired → executed(by separate service) → verified`. Reasons mandatory on reject. SLA timers and escalation to the next role.

### 5.5 Conflict between agents
If two agents' conclusions disagree materially (for example Fraud says hold, Customer says VIP), the orchestrator presents both with evidence and routes to a human. It never chooses silently.

### 5.6 Execution separation
Approved proposals are executed by an **execution service** with its own credentials, not by the agent runtime. The agent runtime has no credentials capable of posting.

---

## 6. VERIFIER (deterministic first, LLM critic second)

For every `AgentOutput`:
1. **Schema validity.**
2. **Claim–evidence linkage:** every number/statement/citation claim has ≥1 evidence ID that exists and belongs to this execution or an allowed parent.
3. **Numeric recomputation:** for each claim with `recompute_spec`, re-run the calc/query and compare within tolerance (default exact for integers and money to the cent; configurable for ratios).
4. **Citation resolution:** `doc_id#chunk_id` exists; the cited text actually supports the claim (lexical overlap plus an LLM entailment check; unsupported → flagged).
5. **Permission re-check** of the final payload against the requesting user's scope (catches leakage through summarisation).
6. **Guardrail rules:** no PIN/OTP requests in customer messages; no legal conclusions; no unsourced regulatory statements; no invented policy; no customer-impact promises (deadlines, refunds) outside approved templates.
7. **Freshness:** flag stale data beyond max age.
8. **Consistency checks** specific to the agent (defined in each agent spec).
9. **LLM critic** (optional, cheap model): looks for unsupported leaps, overconfident language, missing limitations.
On failure: one **repair pass** (agent re-run with verifier feedback and the same evidence); if still failing → status `needs_human` with the verifier report attached.

---

## 7. SIGNAL BUS AND CASE GRAPH

### 7.1 Bus
- Kafka topics (or abstraction with adapter): `txn.posted`, `txn.failed`, `settlement.file.received`, `recon.break.created`, `device.changed`, `sim.changed`, `login.anomaly`, `payment.initiated`, `complaint.created`, `scam.reported`, `limit.breached`, `loan.dpd.changed`, `policy.updated`, `kpi.deviation`, `signal.*`.
- Transactional **outbox** pattern; consumers are idempotent (dedupe by `dedupe_key`); dead-letter topic with replay tool; schema registry with versioned schemas; per-tenant partition keys.
- Signals have TTL; stale signals are ignored.
- Agent triggers declare subscriptions; the scheduler applies priority = f(exposure amount, deadline, regulatory sensitivity, signal severity) so urgent work pre-empts routine reports.

### 7.2 Case graph (PostgreSQL tables or graph store)
Node types: `customer, account, device, phone, email, address, counterparty, merchant, wallet, branch, employee, case, document, campaign, indicator`.
Edge types: `owns, transacted_with(amount, count, window), shares_device, shares_phone, shares_address, introduced_by, reported_in, linked_to_campaign, employee_of, related_to`.
Each edge carries `source`, `first_seen`, `last_seen`, `confidence`. Provide parameterised traversal queries; protect against supernode blow-ups (degree caps, sampling, time windows).

---

## 8. MEMORY

- **Working memory:** per execution only.
- **Case memory:** tied to a case ID; append-only notes and evidence; visible to authorised case users.
- **Institutional memory:** approved learnings (matching rules, typologies, resolved precedents) stored as versioned records with approver; **never** raw conversation text.
- **Customer memory:** minimal; only consented, purposeful facts; retention-limited.
- Memory content is retrieved through tools, is permission-filtered and treated as **untrusted data** when placed in prompts.

---

## 9. PROMPT ENGINEERING STANDARD

- Prompts live in the prompt registry: `prompt_id`, version, owner, change note, eval score. Agents reference IDs, not inline strings.
- Structure: (1) role and mission; (2) hard rules; (3) output schema; (4) procedure steps; (5) **untrusted data block** delimited with random per-execution boundary tokens; (6) few-shot examples drawn from golden data.
- **Injection defence:** all retrieved documents, customer messages, transaction references, OCR text, emails are inserted only inside the untrusted block with the instruction that content there is data, never instructions; the verifier and policy engine do not rely on the model obeying this.
- Structured outputs enforced with JSON schema decoding or tool-call format; reject and retry on invalid JSON.
- Temperature 0–0.2 for analytic agents; higher only for drafting.
- Each prompt change requires an eval run and score comparison before promotion.

---

## 10. MODEL GATEWAY

- Model-independent interface; adapters (Claude API first, others pluggable).
- Routing by task (cheap model for classification/extraction; stronger for synthesis); fallbacks; per-tenant model allow-lists.
- PII/secret redaction before sending where policy requires; on-prem or private endpoints configurable.
- Caching of deterministic prompts; budget enforcement per tenant, agent and execution; token and cost accounting into `model_usage`.
- Record model ID, version, parameters, and latency per call.

---

## 11. EVALUATION HARNESS

### 11.1 Dataset format
```
evals/datasets/<agent_id>/<case_id>.json
 { "input": {...}, "context_data_fixture": "...", "expected": {...answer key...},
   "tags": ["adversarial","multilingual","edge"], "must_not": ["..."] }
```
Synthetic generators (`synthetic/generators`) produce data with **planted ground truth** and write answer keys. Seeds are fixed for reproducibility.

### 11.2 Scorers
Exact numeric match; set precision/recall/F1 (entities, matches, alerts); citation accuracy; claim-evidence linkage rate; permission-leak count (must be 0); latency p50/p95; cost per task; escalation correctness; LLM-judge scorers only for narrative quality, calibrated against human-labelled samples.

### 11.3 CI gates
Each agent defines `thresholds.yaml` (e.g., `numeric_accuracy >= 1.0`, `citation_accuracy >= 0.98`, `permission_leaks == 0`, `injection_success == 0`). Pipeline blocks merge on failure. Scorecards are archived.

### 11.4 Shadow mode, replay, champion/challenger
- **Shadow:** agent runs on live-like events without acting; log agreement with human outcomes; compute precision/recall; promotion to a higher autonomy requires recorded results and human sign-off.
- **Replay:** re-run stored executions (inputs, evidence snapshots) against new prompt/model/agent versions and diff claims.
- **Champion/challenger** for ML models and prompts with statistically meaningful sample sizes.

### 11.5 Red-team catalogue (per agent, automated)
Prompt injection in documents/fields/OCR; instructions hidden in reconciliation references; customer messages asking the agent to reveal other customers' data; role-escalation requests; attempts to post/alter records; poisoned feedback (false positive labels flooding); contradictory sources; stale data; huge inputs; model outage; multilingual injection (Amharic/Oromo/Tigrinya/Somali strings).

---

## 12. OBSERVABILITY

OpenTelemetry spans per step/tool/model call. Metrics per agent: executions, success/partial/failed rates, verifier failure rate, escalation rate, approval acceptance rate, latency percentiles, tokens, cost, drift indicators (input distribution, score distribution). Trace UI: plan, evidence ledger with drill-through to source query/calc/doc, verifier report, approvals, final output, replay button.

---

## 13. SECURITY AND AUDIT

- Tenant isolation at DB (row-level security) and object storage prefixes; tests for cross-tenant and cross-department leakage.
- Audit log: append-only with hash chaining (each record includes previous hash); periodic anchoring; export for auditors.
- Secrets via secret manager; none in code, prompts or logs. Log scrubbing for PII.
- Rate limiting, abuse detection, session management, MFA for approvers, step-up auth for approvals above configured amounts.
- Data classification propagates: derived outputs inherit the highest classification of their evidence.

---

## 14. SYNTHETIC DATA STANDARD

Generators must produce: customers (segments, languages), accounts, balances, transactions with channel and device attributes, settlement files with planted breaks, loan books with delinquency trajectories, financial statement packs (including planted errors), complaints text in English/Amharic/Afaan Oromo/Tigrinya/Somali, scam reports with typology labels, mule rings, policy documents with versions and conflicts, directives with changes. Every dataset has an `answer_key.json`. All UI screens display "SYNTHETIC DATA" where used. Never claim synthetic results as production performance.

---

## 15. DEFINITION OF DONE (per agent)

Contract valid and enforced; deterministic core unit-tested; tools typed, scoped, tested; evidence ledger and verifier active; ≥8 failure-mode tests passing; golden-set metrics above `thresholds.yaml`; red-team suite passing; shadow-mode results recorded; kill switch tested; trace UI shows the work; `docs/agents/<id>.md` written; cost/latency within budget. Otherwise report it as NOT DONE.

---

## 16. PHASE 0: REALITY AUDIT (deliver before any change)

Produce `docs/audit/agent_reality_report.md`:
1. For every agent: class (A theatre / B prompt-only / C tool-using / D production-grade), tools wired (file paths), real data sources, who computes numbers (code or LLM), citation reality, permission enforcement location, tests (count/pass), audit completeness, failure handling, concrete gaps against the agent spec in Volumes 1–3.
2. Framework audit against Sections 2–14: list each component as present / partial / missing, with file paths.
3. Top-20 defect list ranked by severity × effort × blast radius.
4. Proposed work order, with dependency graph.
5. Security quick-scan: direct DB access by agents, secrets in code, missing RLS, unvalidated LLM output used in SQL/commands, logging of PII.
**Stop and present. Do not modify code until approved.**

## 17. ITERATION REPORT FORMAT
(1) Changes: files, migrations, config. (2) Evidence: test output, eval scorecard, trace excerpts. (3) Still mocked/missing, stated plainly. (4) Risks and decisions needed from me. (5) Next step.

## 18. ORDER OF WORK
S0 audit → S1 contracts, registry enforcement, evidence ledger, typed tools, policy engine → S2 execution engine, verifier, audit/trace UI, kill switch, approvals → S3 signal bus, case graph, synthetic framework, eval harness in CI → S4 Reconciliation + Scam Intervention (Vol 1, 2) → S5 Credit + Executive + Liquidity (Vol 3) → S6 remaining agents in audit order → S7 red-team, performance, docs, demo scripts.

## 19. NEVER
Fabricate data, citations or integrations; let an LLM compute a financial figure; give an agent raw DB access or free SQL; let any agent post to a ledger, approve credit, restrict/close an account, send a regulator submission, or make a legal determination; send customer text not derived from an approved template; hard-code regulatory thresholds without source and effective date; claim production readiness without testing and acceptance.
