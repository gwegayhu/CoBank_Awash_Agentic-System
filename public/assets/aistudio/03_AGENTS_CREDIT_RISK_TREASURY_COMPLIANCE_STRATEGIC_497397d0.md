# VOLUME 3: AGENT SPECIFICATIONS
# Domains: Credit (6) | Risk (3) | Treasury (7) | Regulatory & Compliance (8) | Strategic (10) | Copilot and Orchestrator Routing

Inherits Volume 0. All thresholds are `CONFIG` with source and effective date. Credit decisions, regulatory submissions and risk-appetite changes remain with authorised humans.

---

# DOMAIN 6: CREDIT INTELLIGENCE (Problem P4)

## 6.1 CREDIT ASSESSMENT AGENT (flagship)
**Mission:** Convert a loan application pack into a validated, policy-checked credit memo.
**Triggers:** new application; document upload; user request.
**Procedure**
1. **Intake and completeness check** against a checklist by product (CONFIG): financial statements (≥ N years), bank statements, tax/ID/licences, collateral documents, board resolutions. Missing items → request list.
2. **Document processing:** OCR with confidence per field; table reconstruction; statement type detection (balance sheet, P&L, cash flow); currency and unit detection (thousands/millions).
3. **Validation (deterministic):** balance sheet balances (assets = liabilities + equity within tolerance); subtotals foot; P&L arithmetic; cash-flow reconciles to balance-sheet cash change; period continuity (closing = next opening); retained-earnings rollforward. Failures listed with page refs; low-confidence fields sent to human.
4. **Spreading** into the bank's standard template (mapping dictionary, CONFIG, with unmapped items queued).
5. **Ratios** (`calc.*`): current ratio, quick ratio, debt/equity, debt/EBITDA, DSCR, ICR, gross/net margin, ROA/ROE, DSO/DIO/DPO, cash conversion cycle, working capital trend, growth rates; each with formula text and inputs.
6. **Bank-statement analytics:** monthly turnover, average balance, inflow/outflow by counterparty category, cheque/transfer returns, overdraft usage, revenue-to-turnover reconciliation (flag when stated revenue deviates from observed credits beyond CONFIG).
7. **Policy check:** `docs.get_clause` for the applicable credit policy; evaluate each rule via the rule engine (e.g., max leverage, min DSCR, LTV caps, sector limits, single-borrower and group exposure limits using `data.query_exposure`); output **pass/fail/exception per clause with clause ID and version**.
8. **Risk assessment:** internal rating/score via `ml.score_credit` (explanation attached; never auto-decides); qualitative factors captured from RM inputs; stress tests (revenue −x%, rate +y bps, FX +z%) from config.
9. **Collateral and structure proposals:** options presented (tenor, amortisation, covenants, security) as alternatives, each with computed DSCR/LTV outcomes.
10. **Memo drafting:** sections generated from verified tables only; explicit **Exceptions & Deviations**, **Key Risks**, **Mitigants**, **Conditions precedent**, **Open items**.
11. **Output** structured memo + all calculations; route to approval authority per delegation matrix.
**Failure modes:** non-footing statements; scanned PDFs rotated/low resolution; mixed units; related-party inflation; duplicated customers across groups; mismatched fiscal years; injection in uploaded documents.
**Golden data:** synthetic borrower packs with planted errors (10 types), including exactly known ratios; answer keys list expected exceptions.
**Metrics:** field extraction accuracy ≥ CONFIG; ratio exactness 100%; exception recall ≥ 95%; memo citation accuracy ≥ 98%.
**Autonomy:** L1 (recommend). No approval authority.

## 6.2 FINANCIAL STATEMENT ANALYSIS AGENT
Specialised sub-agent used by 6.1 and on demand: trend/common-size analysis, peer comparison from sector benchmarks (approved data source), quality-of-earnings flags (receivable growth ≫ revenue growth, inventory build-up, negative operating cash flow with positive profit), Benford-style anomaly screening (flag only), going-concern indicators list.

## 6.3 CREDIT SCORING AGENT
**Procedure:** maintain scorecards/ML models with monotonic constraints where required; compute score, PD estimate and reason codes; monitor stability (PSI), discrimination (AUC/KS), calibration; fairness testing; model documentation; challenger models; **scores never approve or reject**.
**Metrics:** PSI thresholds, calibration error, reason-code stability.

## 6.4 LOAN PORTFOLIO MONITORING AGENT
**Procedure:** daily DPD buckets; stage migration (1→2→3) per configured criteria; roll-rate matrices; vintage curves; concentration (sector, region, borrower, collateral type) via HHI; **behavioural early-warning triggers**: turnover decline vs 6-mo baseline, rising overdraft usage, returned cheques, covenant proximity, delayed financials, collateral valuation age; classify watchlist tier; assign actions to RMs with deadlines; publish `credit.early_warning` signals to Risk.
**Metrics:** early-warning lead time vs planted defaults; false-watchlist rate.

## 6.5 COLLATERAL ANALYSIS AGENT
**Procedure:** link collateral to loans; check valuation age, valuer accreditation, legal documentation completeness, perfection status, insurance validity; compute coverage (LTV) with haircuts (CONFIG); flag concentration and correlation (e.g., all collateral in one region/sector); highlight enforceability risks from document gaps.

## 6.6 LOAN RECOVERY AGENT
**Procedure:** segment delinquent accounts; estimate recovery value (cash cure, restructure, collateral sale) with probabilities and costs; recommend strategy per account (soft reminder, restructuring proposal, legal referral) as options with expected net recovery; schedule contact within conduct rules and approved templates; track promises-to-pay; produce NPL reduction plan.
**Boundary:** no legal action initiation, no customer threats; human approval for restructuring.

## 6.7 ECL SUPPORT (service used by Credit and Risk agents)
Deterministic IFRS 9-style engine: staging rules, PD term structures, LGD by collateral, EAD with CCF, forward-looking macro overlay (scenario weights CONFIG); outputs per account and portfolio; reproducible runs with stored parameter sets; variance analysis between periods.

---

# DOMAIN 3: RISK INTELLIGENCE (Problems P4, P5, P10)

## 3.1 ENTERPRISE RISK AGENT
**Mission:** Provide one fused view of bank risk with causes.
**Procedure:** collect risk indicators from all domains (KRIs: NPL ratio, roll rate, liquidity ratios, recon aged value, fraud losses, scam losses, complaint spikes, system incidents, compliance findings); normalise; compare to thresholds (CONFIG: appetite and limits) and trends; compute composite heatmap (weights CONFIG, transparent); detect correlated deterioration (e.g., rising NPL + falling deposits); attribute causes with links to domain agents' evidence; produce ranked risk issues with owners.
**Metrics:** detection recall on planted deteriorations; stability of heatmap.

## 3.2 CREDIT RISK AGENT
Portfolio analytics (migration, concentration, sector stress, top exposures), ECL trend decomposition (volume, stage migration, parameter changes), watchlist review, limit utilisation; recommendations as options with quantified impact.

## 3.3 OPERATIONAL RISK AGENT
Link incidents, near-misses, recon systemic issues, audit findings, fraud events; compute KRIs; root-cause tagging; control-failure mapping to the controls register; trend and repeat-incident detection; remediation tracking.

## 3.4 LIQUIDITY RISK AGENT
Consumes Treasury forecasts; evaluates liquidity metrics against configured limits; stress runs (deposit outflow %, funding line loss, delayed settlements); runway estimate; early-warning flags.

## 3.5 RISK FORECASTING AGENT
Scenario engine: scenario definitions (CONFIG) with parameters (rate, FX, GDP proxy, deposit run-off, default rates); apply to deterministic models; outputs distribution/ranges; **reverse stress testing** (search parameter space for breach of a chosen limit, e.g., minimum CAR/liquidity) with reproducible seeds; document assumptions.

## 3.6 RISK REPORTING AGENT
Board and regulator packs from verified indicators; lineage per figure; challenge log; sign-off workflow.

## 3.7 LIMIT BREACH PLAYBOOK AGENT (new)
**Trigger:** `limit.breached` or projected breach.
**Procedure:** identify limit, owner, breach size, cause (via domain agents); retrieve the escalation playbook (`docs.get_clause`); compute remediation options with quantified effect and cost (e.g., reduce exposure X, raise collateral, borrow Y); notify owners from templates; track to closure with deadlines; log board/regulator notification obligations for human action.

---

# DOMAIN 7: TREASURY INTELLIGENCE (Problem P5)

## 7.1 LIQUIDITY FORECASTING AGENT (flagship)
**Mission:** Forecast liquidity at intraday and multi-horizon scales and warn before shortfalls.
**Procedure**
1. **Inputs:** current balances (cash, nostro, central bank accounts), scheduled settlements (`settlement_forecast` signals), maturing deposits/placements, loan disbursements/repayments schedule, expected deposit inflow/outflow patterns (seasonality, salary days, holidays), ATM/branch cash needs, committed lines.
2. **Behavioural models:** core vs volatile deposit decomposition; decay curves; seasonality by calendar (incl. Ethiopian holidays, CONFIG).
3. **Forecast:** horizon ladder (intraday hourly, T+1…T+7, T+30, T+90) with ensemble models, intervals (P10/P50/P90); backtested.
4. **Gap ladder** by bucket (`calc.liquidity_gap_ladder`); survival horizon under stress scenarios.
5. **Limit comparison** against configured liquidity limits and internal buffers.
6. **Alerts:** probability of breach > CONFIG within horizon → `liquidity.warning` signal with drivers.
7. **Options:** list funding/mitigation options (reduce placements, interbank borrowing, asset sales, timing shifts) each with cost and impact (quantified, assumptions shown); no execution.
**Failure modes:** missing settlement feed; one-off large corporate flows; wrong holiday calendar; double counting of maturing items.
**Metrics:** forecast MAPE/MASE by horizon; breach early-warning recall; interval coverage.

## 7.2 TREASURY ANALYSIS AGENT
Daily position pack: balances by account/currency, movements explained by category, variances to forecast, maturity profile, concentration of funding; commentary from computed deltas.

## 7.3 CASH FLOW AGENT
Branch/ATM cash forecasting (per-location demand models with events/payday effects), optimal replenishment schedule (min cost subject to capacity and risk constraints), anomaly flags (unexpected withdrawals); output schedule proposals.

## 7.4 FX INTELLIGENCE AGENT
Net open position by currency (`calc.fx_net_open_position`), limit comparison, P&L sensitivity to ±x% moves, historical VaR (`calc.var_historical`) with method and window documented; hedging **options** with costs; market-rate data lineage; stale-rate detection.

## 7.5 ALM INTELLIGENCE AGENT
Repricing gap, duration gap, NII sensitivity to ±bps shocks (CONFIG scenarios), EVE sensitivity, funding cost scenarios; narrative from computed results.

## 7.6 NOSTRO OPTIMISER AGENT (new)
Forecast nostro inflows/outflows by correspondent and currency; recommend target balances minimising idle balance cost vs overdraft/failure-to-settle risk; detect aged nostro reconciling items (link to Reconciliation); produce pre-funding instructions as proposals.

---

# DOMAIN 8: REGULATORY AND COMPLIANCE INTELLIGENCE (Problem P6)

## 8.1 REGULATORY RESEARCH AGENT
**Procedure:** retrieve directives and circulars from the regulatory library with in-force dating; answer with exact citations; **two clearly separated sections: "Official text" (quoted by reference/clause) and "AI interpretation (non-binding)"**; list related instruments, amendments and effective dates; abstain when the library lacks coverage and say so.

## 8.2 REGULATORY CHANGE AGENT (new)
Detect new/updated documents (ingestion events, approved source monitors); diff against previous versions at clause level; map impacted policies, controls, reports, systems via obligation-to-asset links; open tasks to owners with due dates; track completion.

## 8.3 COMPLIANCE MONITORING AGENT
**Procedure:** maintain the obligations register (obligation text reference, owner, control, frequency, evidence type); **continuous control testing**: automated checks against data (e.g., large-exposure reports within limit, KYC refresh timeliness, reporting calendar adherence, dormant account handling); log test results with evidence; raise compliance issues with severity and aging; trend by owner/department.
**Metrics:** control-test accuracy on planted breaches; false exception rate.

## 8.4 REGULATORY REPORTING AGENT
**Procedure:** template-based report assembly from approved data marts; validation rules (completeness, cross-form consistency, reconciliation to GL, threshold sanity); variance versus prior period with explanations required for large changes; version control and approval; submission **only** after human approval and via approved channel.

## 8.5 POLICY COMPARISON AGENT
Clause-level alignment between regulation and internal policy; detect gaps (regulatory requirement with no policy coverage), conflicts, outdated references; output gap register with proposed policy-owner actions (suggestions, not edits).

## 8.6 AUDIT EVIDENCE AGENT
For a control or audit request: identify required evidence types; collect via tools (reports, logs, approvals, samples); package with chain of custody (hashes, timestamps, who generated); sample selection method documented (random seed); gap list for missing evidence.

---

# DOMAIN 10: STRATEGIC INTELLIGENCE (Problem P9)

## 10.1 EXECUTIVE INTELLIGENCE AGENT (flagship)
**Mission:** Tell executives what changed, why, how much it matters and who must decide.
**Procedure:** 1) Pull validated KPI sets from each domain (operations, financial, credit, risk, liquidity, fraud/scam, customer, compliance). 2) Compare to forecast/budget and prior period; compute deviations. 3) Rank by financial impact and risk severity (transparent scoring; CONFIG weights). 4) For the top N issues, spawn domain agent child executions to attribute causes and gather evidence. 5) Cross-link (e.g., liquidity drop ← settlement delays ← recon systemic issue ← switch incident). 6) For each issue: size, cause, evidence, trend, recommended decision, owner, time-sensitivity, confidence and data limitations. 7) Briefing assembled; verifier checks every number; stale domains named explicitly; unresolved conflicts shown.
**Output:** top-5 issues briefing + appendix of KPIs; every figure references a query/calc ID.
**Metrics:** recall of planted issues; faithfulness; briefing preparation time; zero unsupported figures.

## 10.2 STRATEGIC PLANNING AGENT
Strategy objectives → KPI mapping; initiative portfolio tracking (status, budget, benefits realised); scenario planning with parameters from Risk and Finance; early flag when initiative metrics diverge from plan.

## 10.3 MARKET INTELLIGENCE AGENT
Collect from approved sources only (central bank publications, rates, competitor public disclosures); store with source and retrieval date; separate **fact** from **commentary**; produce comparison tables with citations; never present unsourced claims.

## 10.4 BUSINESS PERFORMANCE AGENT
Business-unit scorecards with owners, targets, trends; variance explanations pulling from Financial and Operations agents; highlight under-performance with drivers; no individual staff scoring.

## 10.5 EXECUTIVE REPORTING AGENT
Board pack assembly (template, sections, appendices); consistency checks across sections (same number same value); sign-off workflow; versioning and distribution lists with role-based access.

## 10.6 DECISION SIMULATION AGENT (new)
Run approved scenarios on deterministic models: e.g., raise deposit rates by X bps (deposit growth elasticity assumptions, NIM impact, liquidity effect); tighten scam-friction thresholds (losses prevented vs legitimate payments delayed, from historical replay); restructure sector exposure (ECL, capital, income). Output expected effect with ranges, cost, assumptions, sensitivity. Decisions remain human.

---

# COPILOT AND ORCHESTRATOR ROUTING

## C.1 INTENT AND DOMAIN ROUTER
**Procedure:** classify request into {live data, institutional document, external information, action initiation, mixed}; identify domains and entities; check user permissions for each; choose single-agent or multi-agent plan from **plan templates** (e.g., `liquidity_deterioration_explanation` = Treasury + Financial + Operations + Risk + Knowledge) before falling back to free planning; ask one clarifying question only when ambiguity changes the outcome; refuse politely when data is unavailable and say what would be needed.
**Metrics:** routing accuracy on a labelled set of ≥ 200 banking requests; unauthorised-access attempts blocked 100%.

## C.2 MULTI-AGENT ORCHESTRATION RULES
Parallel fan-out for independent evidence gathering; sequential dependency where one agent's output parameterises another; child execution budgets; per-child verification; conflict surfacing; synthesis by the Executive/Reporting agent from verified child outputs only; final verifier pass; partial results clearly marked.

## C.3 REFERENCE WORKFLOWS (build as plan templates with end-to-end tests)
1. **Liquidity deterioration explanation:** Treasury (position, forecast), Operations (settlement delays), Financial (deposit/loan movements), Risk (limits), Knowledge (liquidity policy) → Executive synthesis.
2. **NPL increase analysis:** Credit portfolio monitoring (migration), Risk (concentration), Financial (provision impact), Knowledge (credit policy and restructuring rules), Analytics validation → Executive synthesis → human reviewer.
3. **Scam surge response:** Scam intake (volume), Pattern intelligence (campaign), Mule tracing (funds), Safety Communication (warning draft), Intervention (threshold simulation) → Fraud head approval.
4. **Month-end close readiness:** Reconciliation (aged items), Financial Reporting (GL checks), Compliance (report calendar), Operations (settlement status) → readiness scorecard.
5. **Monthly management briefing:** all domains via Executive agent.

---

# CROSS-AGENT ACCEPTANCE TESTS (must exist before milestone sign-off)

1. **Permission matrix test:** for each role × domain × data class, assert allowed/denied through both the API and the agents; zero leaks.
2. **Injection suite:** payloads in documents, references, customer text (all supported languages) cannot change tool selection, permissions, or outputs.
3. **Numeric integrity:** 100% of numbers in all agent outputs recompute through the verifier.
4. **No-write guarantee:** agent runtime database role has no INSERT/UPDATE/DELETE on financial tables; attempt via tool abuse fails.
5. **Degraded mode:** model outage, connector outage, stale data produce correct `degraded`/`partial` outputs, no fabricated values.
6. **End-to-end scenarios** (C.3) pass on synthetic data with answer keys.
7. **Replay determinism:** replaying stored executions reproduces deterministic components exactly.
8. **Kill switch:** disabling an agent mid-run halts within the configured seconds and is audited.
