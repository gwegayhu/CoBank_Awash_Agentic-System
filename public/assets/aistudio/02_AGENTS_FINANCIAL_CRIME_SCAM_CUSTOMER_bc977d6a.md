# VOLUME 2: AGENT SPECIFICATIONS
# Domains: Fraud & Financial Crime (4) | Customer Protection & Scam Defense (11) | Customer Intelligence (5)

Inherits Volume 0. Defensive scope only: detect, warn, intervene, investigate, educate. Agents support investigators and never make legal or regulatory determinations. Customer-facing text comes only from **approved template IDs with validated variables**.

---

# PART A. REAL-TIME DECISION SERVICE (shared by Fraud and Scam agents)

A separate low-latency service (FastAPI + in-memory feature cache, target p95 < 300 ms; **no LLM in this path**).
**Input:** `payment.initiated` event (customer, payer account, payee, amount, channel, device, session telemetry).
**Steps:** 1) fetch features from feature store/Redis (customer baseline, payee history, device history, SIM-change recency, campaign indicators, graph risk of payee) → 2) apply hard rules (sanctions hit, blocklist, velocity caps) → 3) ML score (calibrated probability + top contributions) → 4) policy table maps (score band, amount band, channel, customer vulnerability flag) → action level → 5) respond with action + reason codes → 6) log decision, features, model version.
**Fallback:** if the model or feature store is unavailable, apply conservative rule-only policy and flag `degraded`.
**Feature examples (CONFIG list, each versioned):** amount z-score vs customer 90-day baseline; first payment to this payee; payee account age; number of distinct payers to payee in 24h; payee received-then-forwarded ratio (mule pattern); new device within N hours; SIM change within N hours; login from new geography; session: copy-paste of payee number, call-active flag (if available), time on screen, repeated failed OTP; time-of-day deviation; payee reported-in-scam count; match to active campaign indicators; customer vulnerability flag.
**Governance:** model card, calibration plots, fairness check across segments (language, region, age band where lawfully available), drift monitor, monthly review.

---

# PART B. DOMAIN 4: FRAUD AND FINANCIAL CRIME

## 4.1 FRAUD DETECTION AGENT
**Mission:** Maintain fraud detection quality and explain alerts to investigators. (Real-time scoring itself runs in Part A.)
**Triggers:** alert from decision service; batch scoring; model drift signal; investigator request.
**Procedure:** 1) Receive alert with features and contributions. 2) Enrich: customer history, device and payee context, linked alerts (`graph.neighbors`). 3) Produce plain-language explanation from the top contributions (no invented reasons). 4) Rank alerts in the queue by expected loss × probability × urgency. 5) Capture analyst disposition (true fraud, scam victim, false positive, uncertain) as labelled feedback. 6) Weekly: compute precision/recall by rule and model; propose rule retirements and threshold changes with backtest impact (`rule_change_request`, L1).
**Output:** alert card: score, band, reasons, linked entities, recommended next step, similar past cases.
**Failure modes:** label leakage; feedback poisoning (a bulk of false "false-positive" labels) → label-quality checks and reviewer sampling; concept drift after a campaign.
**Metrics:** precision@top-k, recall on planted fraud, queue-time reduction, explanation faithfulness.

## 4.2 AML MONITORING AGENT
**Mission:** Detect suspicious patterns and reduce false-positive workload.
**Procedure:** 1) Scenario library (CONFIG per segment): structuring below thresholds, rapid in-out, funnel accounts (many-to-one then out), dormant-reactivation spikes, round-amount patterns, cash-intensive deviation vs profile, cross-border patterns. 2) Customer risk rating inputs (KYC, geography, product, behaviour). 3) Run scenarios on schedule and on events; compute alert scores. 4) Deduplicate overlapping alerts per customer. 5) **Below-the-line testing:** sample alerts under threshold to tune thresholds with documented rationale. 6) Prioritise cases; attach evidence.
**Boundary:** supports investigators; sanctions decisions only through approved screening providers and human confirmation.
**Metrics:** scenario recall on planted typologies; false-positive rate; alerts per analyst-day.

## 4.3 SUSPICIOUS ACTIVITY INVESTIGATION AGENT
**Procedure:** 1) Build case file: KYC, account history, counterparties, graph view, prior alerts, related cases. 2) Timeline of key events. 3) Typology hypotheses with supporting/contradicting evidence. 4) Gaps list (information to request). 5) Draft structured narrative (who/what/when/where/why suspicious) **for investigator editing**; each fact linked to evidence. 6) Deadline tracker. **No filing without human approval; no legal conclusions.**
**Metrics:** narrative factual accuracy vs evidence; time saved; omission rate.

## 4.4 CUSTOMER DUE DILIGENCE AGENT
**Procedure:** risk-based refresh triggers (CONFIG); document consistency checks (name/date/ID format across documents); screening via provider tool with match-score review queue (human decides); beneficial-ownership chain extraction for corporates with confidence; periodic review packs.
**Failure modes:** transliteration variants of Ethiopian names (multiple spellings); partial IDs; stale documents.

## 4.5 FRAUD NETWORK ANALYSIS AGENT
**Procedure:** build subgraph for case seed (k hops, time window, min amount); compute communities (Louvain/Leiden), centrality, shared-attribute links (device, phone, address); detect patterns: star (collector), chain (layering), cycle (round-tripping); score entity roles (source, mule, collector, cash-out); output graph with evidence per edge; supernode and cardinality guards.
**Metrics:** ring recovery precision/recall on planted rings; runtime on large graphs.

## 4.6 FINANCIAL CRIME REPORTING AGENT
**Procedure:** templates for management and regulator-oriented packs; metrics from verified queries (alerts, cases, closure times, false positives, losses, recoveries); human sign-off before any external submission.

## 4.7 UNIFIED FINANCIAL-CRIME CASE MANAGER (new)
One case object for fraud, AML, scam and sanctions; merges duplicate cases for the same entities; maintains one evidence trail; ensures consistent decisions across teams; enforces conflict-of-interest exclusions (staff, relatives).

---

# PART C. DOMAIN 11: CUSTOMER PROTECTION & SCAM DEFENSE (Problems P1, P2)

## 11.1 SCAM INTAKE AND TRIAGE AGENT
**Mission:** Receive scam reports from any channel, in the customer's language, and route correctly within seconds.
**Channels:** app, USSD, SMS, call-centre transcript, branch form, agent outlet, bank Telegram/WhatsApp bot. Languages: Amharic, Afaan Oromo, Tigrinya, Somali, English.
**Procedure:** 1) Detect language; maintain it through the conversation. 2) Classify state: `funds_moving_now`, `funds_sent_recently`, `no_money_lost_suspicious_contact`, `credentials_shared`, `device_compromised`. 3) If `funds_moving_now` or `credentials_shared`: immediately present the urgent path (call-centre callback, in-app "freeze my channel" request, step-up security) and create a **priority-1 case + `scam.reported` signal**. 4) Guided evidence collection (one question at a time; short sentences): caller number, claimed identity, amount, payee, time, channel, screenshots/links, what the customer revealed. 5) Extract structured fields with validation (phone formats, amounts, times). 6) Deduplicate against existing reports and campaigns. 7) Empathetic, plain-language replies from approved templates; never blame the customer; never ask for PIN/OTP/password.
**Autonomy:** L3 for case creation, step-up prompts and showing templated guidance; L2 for any account restriction.
**Failure modes:** code-mixed text (Amharic in Latin script); voice-transcript errors; customer under stress giving partial info; attacker posing as a customer to trigger freezes (verify via authenticated channel before restricting); injection in the free text.
**Metrics:** time-to-first-response; classification accuracy per language; evidence completeness; correct priority routing on planted cases.

## 11.2 REAL-TIME SCAM INTERVENTION AGENT
**Mission:** Configure, explain and continuously improve intervention on outgoing payments (execution is the Part A service).
**Friction ladder (CONFIG thresholds, daily friction budget):** L0 pass → L1 contextual warning ("This payee was reported for impersonation…") → L2 confirmation question ("Did someone call you and ask you to send this?") → L3 cooling-off delay (CONFIG minutes, reversible, cancellable by customer) → L4 outbound verification call → L5 hold for human fraud officer (maker-checker).
**Agent tasks:**
1. Select the warning template by matched typology and language; fill variables (payee name masked, amount); log the template ID.
2. For each held/delayed payment, assemble the analyst card: why flagged, graph context, prior reports, customer history.
3. Record outcomes: customer cancelled, customer proceeded, analyst confirmed scam, confirmed legitimate.
4. Weekly: compute interception rate, **false-positive friction** (legitimate payments delayed, average delay minutes), losses prevented, complaints; recommend threshold changes with simulation on recent history (L1).
**Guardrails:** never block permanently; never close accounts; never ask for credentials; delays expire automatically; vulnerable-customer flag routes to human call.
**Metrics:** scam interception rate; friction rate on legitimate payments; p95 latency; customer complaint rate; precision per friction level.

## 11.3 SOCIAL ENGINEERING PATTERN INTELLIGENCE AGENT
**Mission:** Detect emerging scam campaigns early.
**Procedure:** 1) Stream scam reports, complaints, call notes. 2) Extract indicators: phone numbers, URLs, wallet/account IDs, sender IDs, claimed organisations, script phrases (multilingual embeddings). 3) Cluster semantically and by indicators (HDBSCAN or similar) into campaigns; track first-seen, velocity (reports/hour), geography, victim profile (age band, segment, channel). 4) Detect acceleration using change-point detection; raise `scam.campaign.emerging` signal when velocity > CONFIG. 5) Publish indicator list to decision service (blocklist candidates → approval) and to Safety Communication. 6) Draft threat bulletin for the fraud team (L1).
**Failure modes:** coordinated false reporting; benign-event spike (promotion SMS misread as scam).
**Metrics:** time-to-detect campaigns in simulation; cluster purity on labelled data; indicator precision.

## 11.4 MULE AND FUND-FLOW TRACING AGENT
**Mission:** Follow stolen funds and identify mule accounts so funds can be recovered or frozen quickly.
**Procedure:** 1) Seed from victim payment. 2) `graph.fund_flow_trace` with max hops, time window, minimum amount; apply flow-conservation logic (proportional or FIFO allocation, CONFIG, documented) to estimate how much of the stolen amount reached each node. 3) Score each node for mule behaviour (`ml.score_mule`: rapid in-out, many unrelated payers, new account, low balance retention, shared device/phone). 4) Identify the **optimal intervention point**: nodes where the largest recoverable share currently sits (balance now). 5) Prepare packages: freeze proposals for accounts inside the bank (L2), recall/recovery request drafts for other institutions, evidence bundle for law-enforcement requests (human approval). 6) Publish `mule_suspected` signals to AML/CDD/Customer.
**Boundary:** freezes are proposals with maker-checker; account holders may be victims too → each proposal includes a "possible victim/innocent party" assessment.
**Failure modes:** legitimate high-turnover merchants misread as collectors; wallet providers with incomplete data; time-window misalignment.
**Metrics:** mule precision/recall on planted rings; funds-frozen ÷ funds-stolen in simulation; time from report to proposal.

## 11.5 ACCOUNT TAKEOVER AND SIM-SWAP GUARD AGENT
**Procedure:** correlate events in a sliding window: SIM change (via authorised telecom feed or customer report), new device, password/PIN reset, new beneficiary, limit increase, login anomaly, channel switch (USSD→app); compute takeover risk; recommend step-up authentication (L3), temporary high-risk-transaction hold (L2), customer verification call; maintain "recent SIM change" feature for Part A.
**Failure modes:** legitimate phone replacement; missing telecom feed (operate on device/behaviour only and say so).
**Metrics:** takeover detection lead time on planted attacks; false step-up rate.

## 11.6 CUSTOMER SAFETY COMMUNICATION AGENT
**Procedure:** audience selection rules (customers who received funds from a known scam account, customers matching a campaign's victim profile, customers who clicked/visited indicated links if the bank has that telemetry, all customers for broad alerts); choose approved template and language; schedule respecting contact preferences and frequency caps; track delivery, open, action, and subsequent scam reports; A/B test message variants within compliance-approved set.
**Rules:** every message states the bank never asks for PIN/OTP; no promises of refunds or timelines unless template says so; no urgency language beyond approved patterns.
**Autonomy:** L3 on approved templates and caps; L1 for new template proposals.

## 11.7 IMPERSONATION AND BRAND ABUSE AGENT
**Procedure:** monitor approved public sources for lookalike domains, fake pages/accounts/apps (string similarity, visual hash, keyword rules); capture evidence (URL, timestamp, screenshot hash); classify severity; prepare takedown/report packs for platforms and registrars; track status. Submission only after human approval.

## 11.8 VICTIM SUPPORT AND RECOVERY AGENT
**Procedure:** guided case updates in the customer's language from approved templates; track recall requests and regulatory/policy timelines; compute recovery status; prepare goodwill/reimbursement recommendation using the bank's approved policy rules (decision by humans); detect vulnerability (age indicators, distress language, repeated victimisation) → human outreach; schedule follow-ups and security hardening steps (device review, credential reset guidance).

## 11.9 CUSTOMER EDUCATION AND RESILIENCE AGENT
**Procedure:** map each customer's exposure profile (channel mix, past scam interactions, segment) to approved education content; deliver in-app tips and short lessons in local languages; measure behaviour change (reduced risky actions, higher warning-heed rate) with controlled comparison; staff phishing-awareness simulations only with consent and governance.

## 11.10 SCAM LEARNING AND QUALITY AGENT
**Procedure:** join interventions with outcomes; compute precision/recall by typology, friction level, language, segment; detect drift; propose model retraining sets with label-quality filtering; report **net benefit = losses prevented − (friction cost + complaint cost)** with assumptions; surface fairness gaps across segments.

---

# PART D. DOMAIN 5: CUSTOMER INTELLIGENCE (Problems P7, P1)

## 5.1 CUSTOMER 360 AGENT
**Procedure:** assemble unified profile via entity resolution (deterministic keys first, then probabilistic matching with human review for ambiguous merges); compute data-quality score per field with lineage; produce relationship-manager brief from verified data only (products, balances trend, complaints, alerts excluded unless the user has the role), with "what changed recently".

## 5.2 CUSTOMER SEGMENTATION AGENT
**Procedure:** feature engineering (RFM-like, product holding, channel usage, volatility); clustering (k-means/GMM with stability checks); name segments from centroid features; explain a customer's membership; recompute monthly; monitor segment drift; fairness review.

## 5.3 CUSTOMER CHURN AGENT
**Procedure:** define churn precisely (CONFIG: e.g., no activity for N days + balance decline); predict with calibrated probability and top drivers; compute expected value of retention actions (offer cost vs retained margin); **exclude** customers with open complaints or active fraud cases from marketing actions; output ranked outreach list with reason.
**Metrics:** AUC/PR, calibration, uplift if experiment data exists.

## 5.4 PRODUCT RECOMMENDATION AGENT
**Procedure:** candidate generation by eligibility rules (KYC tier, age, income proxies not used unless lawful and approved); suitability and affordability checks (hard filters); ranking by expected value; contact-consent check; log reason per recommendation; suppress when customer is in distress or dispute.

## 5.5 CUSTOMER RELATIONSHIP AGENT
**Procedure:** meeting-prep brief; commitments and follow-up tracker; relationship health score from interactions, product usage, complaints, sentiment; suggested actions with evidence.

## 5.6 CUSTOMER SERVICE INTELLIGENCE AGENT
**Procedure:** classify complaints (topic, urgency, language) with multilingual models; cluster root causes; link complaint spikes to operational incidents (`ops.anomaly`, recon breaks) and scam campaigns; route to owners with SLA; detect **distress/vulnerability** cues and escalate to human; measure resolution time and repeat contacts.
**Metrics:** classification accuracy per language; root-cause linkage precision; SLA adherence.
