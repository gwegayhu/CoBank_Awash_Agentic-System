# Ontology: Central Banking Orchestrator Ontology (`orch`)

> **Generated artefact** — single source of truth: `server/ontology/library/orch/*.yaml`. Do not edit by hand.

- **Release ID:** `orch@2-779aa363`
- **Content Hash:** `779aa3639e68c239`
- **Owner:** Platform Architect (Technical: AI Platform Engineering)
- **Agent:** `agent-orch`
- **Concepts:** 122 · **Edges:** 29 · **Constraints:** 8 · **Competency Questions:** 14

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `orch:Request` | `class` | `active` | — | Inbound user or system request entering the central banking orchestrator. |
| `orch:Session` | `class` | `active` | — | Active conversational session state, language, and script context. |
| `orch:Language` | `class` | `active` | — | ISO 639 supported language with associated script (Ethi or Latn). |
| `orch:Entity` | `class` | `active` | — | Resolved banking entity such as branch, rail, counterparty, or product. |
| `orch:ExecutionRecord` | `class` | `active` | — | Immutable trace record tying outputs, evidence, verifier checks, and ontology release IDs. |
| `orch:Budget` | `class` | `active` | — | Step, time, token, and cost ceiling enforced per workflow execution. |
| `orch:Intent` | `class` | `active` | — | Classified purpose of an inbound request (reusing INTENT_CLASSES from IFRR G3). |
| `orch:LiveDataQuery` | `class` | `active` | — | Query requiring live operational, credit, or treasury data. |
| `orch:DocumentQuery` | `class` | `active` | — | Query answered from versioned policy, directive, or procedure documents. |
| `orch:ExternalInfoQuery` | `class` | `active` | — | Query requiring permitted external market or regulatory context. |
| `orch:ActionInitiation` | `class` | `active` | — | Request proposing a reversible action that MUST pass a human maker-checker gate. |
| `orch:MixedRequest` | `class` | `active` | — | Multi-intent request combining live data, policy, and/or proposal workflows. |
| `orch:ReportRequest` | `class` | `active` | — | Structured periodic briefing or analytical report request. |
| `orch:InvestigationRequest` | `class` | `active` | — | Root-cause or anomaly investigation spanning multiple agents. |
| `orch:Domain` | `class` | `active` | — | Enterprise banking intelligence domain used for routing and ownership. |
| `orch:Agent` | `class` | `active` | — | Autonomous or semi-autonomous specialist agent registered on the platform. |
| `orch:Capability` | `class` | `active` | — | Named functional capability provided by an agent. |
| `orch:Tool` | `class` | `active` | — | Read, calculate, or proposal tool executable under policy engine control. |
| `orch:DataProduct` | `class` | `active` | — | Governed synthetic or enterprise dataset product. |
| `orch:Role` | `class` | `active` | — | RBAC persona authorized to invoke workflows or approve proposals. |
| `orch:Permission` | `class` | `active` | — | Scoped entitlement bound to a role and classification level. |
| `orch:ClassificationLevel` | `class` | `active` | — | Data classification ceiling governing retrieval and sharing (Public to Restricted). |
| `orch:Classification` | `class` | `active` | — | Compatibility alias for ClassificationLevel used by engine traces. |
| `orch:Constraint` | `class` | `active` | — | Mandatory safety, scope, or regulatory constraint echoed across handoffs. |
| `orch:TimeWindowConstraint` | `class` | `active` | — | Date/period window constraint normalized across Gregorian and Ethiopian calendars. |
| `orch:ScopeConstraint` | `class` | `active` | — | Branch, department, or tenant scope constraint limiting data access. |
| `orch:CurrencyConstraint` | `class` | `active` | — | ISO 4217 currency filter and conversion basis constraint. |
| `orch:AsOfConstraint` | `class` | `active` | — | Point-in-time snapshot constraint supporting Gregorian and Ethiopian formats. |
| `orch:ClassificationCeiling` | `class` | `active` | — | Maximum allowed classification level propagated to child executions. |
| `orch:LanguageConstraint` | `class` | `active` | — | Requested output language and script constraint. |
| `orch:ConstraintEcho` | `class` | `active` | — | Mandatory acknowledgement echoed by every child agent repeating received constraints. |
| `orch:Handoff` | `class` | `active` | — | Typed G2 envelope carrying constraints, units, evidence IDs, and crosswalk metadata. |
| `orch:HandoffEnvelope` | `class` | `active` | — | Alias for Handoff envelope retained for engine execution trace compatibility. |
| `orch:HandoffField` | `class` | `active` | — | Individual field in a handoff payload requiring an approved crosswalk. |
| `orch:ChildResult` | `class` | `active` | — | Normalized return payload from a child pilot agent. |
| `orch:Conflict` | `class` | `active` | — | Detected disagreement between two or more child claims; surfaced, never silently picked. |
| `orch:AmbiguitySet` | `class` | `active` | — | Competing concept meanings for ambiguous terms (exceptions, limit, position, reference). |
| `orch:PlanTemplate` | `class` | `active` | — | Reusable multi-step DAG template executed before bounded free planning. |
| `orch:PlanStep` | `class` | `active` | — | Single executable step inside a plan template. |
| `orch:Signal` | `class` | `active` | — | Typed event published to the signal bus for cross-agent awareness. |
| `orch:SignalType` | `class` | `active` | — | Registered event topic type such as SettlementForecast or scam.reported. |
| `orch:Artifact` | `class` | `active` | — | Produced executive or operational output bound to evidence IDs. |
| `orch:Briefing` | `class` | `active` | — | Executive briefing artifact. |
| `orch:Memo` | `class` | `active` | — | Structured analytical memo artifact (e.g. advisory credit memo). |
| `orch:Case` | `class` | `active` | — | Trackable investigation or incident case artifact. |
| `orch:Proposal` | `class` | `active` | — | Reversible, human-gated proposed action awaiting maker-checker sign-off. |
| `orch:Report` | `class` | `active` | — | Formal report artifact. |
| `orch:ApprovalPolicy` | `class` | `active` | — | Maker-checker approval policy binding proposal types to approver roles. |
| `orch:AutonomyLevel` | `class` | `active` | — | Bounded agent autonomy tier (L0-L3 only; no L4 individual exists). |
| `orch:EscalationRule` | `class` | `active` | — | Rule routing low-confidence or blocked executions to a human role. |
| `orch:CalendarDate` | `class` | `active` | — | Typed date supporting Gregorian and Ethiopian calendar representations. |
| `orch:domain_operations` | `individual` | `active` | — | Domain 1: Operations & Reconciliation Intelligence. |
| `orch:domain_financial` | `individual` | `active` | — | Domain 2: Financial Intelligence. |
| `orch:domain_risk` | `individual` | `active` | — | Domain 3: Risk Intelligence. |
| `orch:domain_financial_crime` | `individual` | `active` | — | Domain 4: Fraud & Financial Crime. |
| `orch:domain_customer` | `individual` | `active` | — | Domain 5: Customer Intelligence. |
| `orch:domain_credit` | `individual` | `active` | — | Domain 6: Credit Intelligence. |
| `orch:domain_treasury` | `individual` | `active` | — | Domain 7: Treasury & Liquidity Intelligence. |
| `orch:domain_compliance` | `individual` | `active` | — | Domain 8: Regulatory & Compliance Intelligence. |
| `orch:domain_knowledge` | `individual` | `active` | — | Domain 9: Knowledge & Document Intelligence. |
| `orch:domain_strategic` | `individual` | `active` | — | Domain 10: Executive & Strategic Intelligence. |
| `orch:domain_scam_defense` | `individual` | `active` | — | Domain 11: Scam Defense & Customer Protection. |
| `orch:agent_reconciliation` | `individual` | `active` | — | Pilot 1: Reconciliation Agent (Domain 1.1). |
| `orch:agent_scam_intake` | `individual` | `active` | — | Pilot 2: Scam Intake & Triage Agent (Domain 11.1). |
| `orch:agent_credit_assessment` | `individual` | `active` | — | Pilot 3: Credit Assessment Agent (Domain 6.1). |
| `orch:agent_liquidity_forecasting` | `individual` | `active` | — | Pilot 4: Liquidity Forecasting Agent (Domain 7.1). |
| `orch:agent_knowledge_retrieval` | `individual` | `active` | — | Pilot 5: Knowledge Retrieval Agent (Domain 9.1). |
| `orch:plan_liquidity_deterioration` | `individual` | `active` | — | Cross-agent template: liquidity_deterioration_explanation. |
| `orch:plan_npl_increase_analysis` | `individual` | `active` | — | Cross-agent template: npl_increase_analysis. |
| `orch:plan_scam_surge_response` | `individual` | `active` | — | Cross-agent template: scam_surge_response. |
| `orch:plan_month_end_close` | `individual` | `active` | — | Cross-agent template: month_end_close_readiness. |
| `orch:plan_monthly_management_briefing` | `individual` | `active` | — | Cross-agent template: monthly_management_briefing. |
| `orch:plan_policy_lookup` | `individual` | `active` | — | Policy retrieval plan template. |
| `orch:signal_settlement_forecast` | `individual` | `active` | — | Expected settlement forecast signal consumed by Liquidity. |
| `orch:signal_scam_reported` | `individual` | `active` | — | Urgent P1 scam.reported signal emitted by Scam Intake. |
| `orch:signal_liquidity_warning` | `individual` | `active` | — | Warning signal emitted when breach probability exceeds threshold. |
| `orch:ambiguity_exceptions` | `individual` | `active` | — | Disambiguates "exceptions": reconciliation break vs compliance exception vs fraud alert. |
| `orch:ambiguity_limit` | `individual` | `active` | — | Disambiguates "limit": regulatory hard vs board vs internal buffer vs credit limit. |
| `orch:ambiguity_position` | `individual` | `active` | — | Disambiguates "position": cash/nostro liquidity vs FX exposure vs credit position. |
| `orch:ambiguity_reference` | `individual` | `active` | — | Disambiguates "reference": Switch RRN vs Core FT vs RTGS UETR vs policy ref. |
| `orch:intent_live_data` | `enum_value` | `active` | `intent_class` | Closed intent class 'live_data' reused from IFRR G3. |
| `orch:intent_document_policy` | `enum_value` | `active` | `intent_class` | Closed intent class 'document_policy' reused from IFRR G3. |
| `orch:intent_action_proposal` | `enum_value` | `active` | `intent_class` | Closed intent class 'action_proposal' reused from IFRR G3. |
| `orch:intent_scam_report` | `enum_value` | `active` | `intent_class` | Closed intent class 'scam_report' reused from IFRR G3. |
| `orch:intent_mixed` | `enum_value` | `active` | `intent_class` | Closed intent class 'mixed' reused from IFRR G3. |
| `orch:intent_clarify_needed` | `enum_value` | `active` | `intent_class` | Closed intent class 'clarify_needed' reused from IFRR G3. |
| `orch:L0` | `enum_value` | `active` | `autonomy_level` | Informational read-only response. |
| `orch:L1` | `enum_value` | `active` | `autonomy_level` | Draft recommendation requiring human review. |
| `orch:L2` | `enum_value` | `active` | `autonomy_level` | Queued proposal requiring maker-checker approval. |
| `orch:L3` | `enum_value` | `active` | `autonomy_level` | Bounded reversible internal action (zero ledger writes). |
| `orch:public` | `enum_value` | `active` | `classification` | Publicly distributable content. |
| `orch:internal` | `enum_value` | `active` | `classification` | Internal bank staff access. |
| `orch:confidential` | `enum_value` | `active` | `classification` | Confidential executive/risk content. |
| `orch:restricted` | `enum_value` | `active` | `classification` | Restricted AML/security content. |
| `orch:scope_read` | `enum_value` | `active` | `tool_scope` | Read-only data query or calculation tool scope. |
| `orch:scope_propose` | `enum_value` | `active` | `tool_scope` | Human-gated proposal creation tool scope (never direct execution). |
| `orch:routesTo` | `object_property` | `active` | — | Links a plan template to participating pilot agents. |
| `orch:inDomain` | `object_property` | `active` | — | Assigns an agent to its primary banking intelligence domain. |
| `orch:hasCapability` | `object_property` | `active` | — | Associates an agent with a capability. |
| `orch:usesTool` | `object_property` | `active` | — | Declares tools invoked by an agent. |
| `orch:readsDataProduct` | `object_property` | `active` | — | Declares governed data products accessed by an agent. |
| `orch:publishesSignal` | `object_property` | `active` | — | Signal types emitted by an agent. |
| `orch:consumesSignal` | `object_property` | `active` | — | Signal types consumed by an agent. |
| `orch:handsOffTo` | `object_property` | `active` | — | Cross-agent handoff via typed envelope. |
| `orch:requiresPermission` | `object_property` | `active` | — | Permission required to call a tool. |
| `orch:appliesToIntentPattern` | `object_property` | `active` | — | Intent pattern selecting a plan template. |
| `orch:hasStep` | `object_property` | `active` | — | Ordered step belonging to a plan template. |
| `orch:invokesAgent` | `object_property` | `active` | — | Agent executed by a plan step. |
| `orch:dependsOn` | `object_property` | `active` | — | Sequential dependency between steps. |
| `orch:parallelWith` | `object_property` | `active` | — | Steps safe to execute in parallel. |
| `orch:mustPropagateTo` | `object_property` | `active` | — | Constraint that must be echoed by the target agent. |
| `orch:mayAccess` | `object_property` | `active` | — | RBAC permission connecting roles to data products. |
| `orch:hasConstraint` | `object_property` | `active` | — | Extracted constraints attached to a request. |
| `orch:requiresPolicy` | `object_property` | `active` | — | Links a proposal to its mandatory maker-checker policy. |
| `orch:carriesEnvelope` | `object_property` | `active` | — | Associates an execution trace with its typed G2 envelope. |
| `orch:enforcesConstraint` | `object_property` | `active` | — | Binds mandatory echoed constraints onto a handoff. |
| `orch:hasAutonomyCeiling` | `object_property` | `active` | — | Maximum permitted autonomy tier (never L4). |
| `orch:autonomyLevel` | `data_property` | `active` | — | Numeric autonomy ceiling 0..3. |
| `orch:ontology_release_id` | `data_property` | `active` | — | Immutable ontology release hash recorded per execution. |
| `orch:costUnits` | `data_property` | `active` | — | Relative execution cost units for a tool. |
| `orch:safeToRetry` | `data_property` | `active` | — | Whether retrying a tool call is idempotent and safe. |
| `orch:timeoutSeconds` | `data_property` | `active` | — | Per-step execution timeout. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `ORCH-C01` | `Agent` | `range_order` | **block** | Every Agent autonomyLevel must be <= 3 (L4 is structurally prohibited). |
| `ORCH-C02` | `Tool` | `negative` | **block** | No tool may use action.execute_* scope; only read or propose tools permitted. |
| `ORCH-C03` | `Tool` | `enum` | **block** | Tool.scope must be strictly in {scope_read, scope_propose}. |
| `ORCH-C04` | `HandoffEnvelope` | `requires_evidence` | **block** | HandoffEnvelope must declare echoed_constraints. |
| `ORCH-C05` | `ActionInitiation` | `dependency` | **block** | Every ActionInitiation intent must route to a plan containing a human_gate terminal. |
| `ORCH-C06` | `ConstraintEcho` | `cross_field` | **block** | All constraints extracted from the request must appear in each child ConstraintEcho. |
| `ORCH-C07` | `ClassificationCeiling` | `range_order` | **block** | Child classification level must not exceed requesting user clearance tier (0..3). |
| `ORCH-C08` | `Intent` | `enum` | **block** | Classified intent must belong to closed IFRR intent_class enum. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Domain` | BIAN | `BIAN-ServiceDomain-Families` | `broadMatch` | **proposed** | — |
| `Language` | ISO639 | `ISO-639-1` | `exactMatch` | **proposed** | — |
| `Language` | ISO15924 | `ISO-15924` | `exactMatch` | **proposed** | — |
| `CurrencyConstraint` | ISO4217 | `ISO-4217` | `exactMatch` | **proposed** | — |
| `CalendarDate` | ISO8601 | `ISO-8601` | `closeMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-CREDIT-ORCH-MEMO` | `credit.credit_memo_ref` | `orch.credit_memo_ref` | `closeMatch` | **approved** |
| `CW-CREDIT-ORCH-VERDICT` | `credit.credit_policy_verdict` | `orch.credit_policy_verdict` | `exactMatch` | **approved** |
| `CW-RCA-ORCH-CASE` | `rca.incident_case` | `orch.incident_case` | `closeMatch` | **approved** |
| `CW-RCA-ORCH-DEGRADED` | `rca.service_degraded_signal` | `orch.service_degraded_signal` | `relatedMatch` | **proposed** |
| `CW-REM-ORCH-RESULT` | `remediation.execution_result` | `orch.execution_result` | `exactMatch` | **approved** |
| `CW-THREAT-ORCH-CARD` | `threat.threat_incident_card` | `orch.threat_incident_card` | `relatedMatch` | **proposed** |
| `CW-ORCH-APP-CHANGE` | `orch.change_event` | `apphealth.change_event` | `relatedMatch` | **proposed** |
| `CW-ORCH-RCA-CHANGE` | `orch.change_event` | `rca.change_event` | `closeMatch` | **proposed** |
| `CW-ORCH-DB-BATCH` | `orch.batch_window` | `dbhealth.batch_window` | `relatedMatch` | **proposed** |
| `CW-KNOW-ORCH-CITE` | `knowledge.knowledge_citation_ref` | `orch.knowledge_citation_ref` | `closeMatch` | **approved** |
| `CW-ORCH-RECON-INTENT` | `orch.intent` | `recon.intent` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-TW` | `orch.time_window_constraint` | `recon.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-CLASS` | `orch.classification_ceiling` | `recon.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-CONSTR` | `orch.constraints` | `recon.constraints` | `closeMatch` | **approved** |
| `CW-RECON-ORCH-RESULT` | `recon.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-INTENT` | `orch.intent` | `scamintake.intent` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-TW` | `orch.time_window_constraint` | `scamintake.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-CLASS` | `orch.classification_ceiling` | `scamintake.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-CONSTR` | `orch.constraints` | `scamintake.constraints` | `closeMatch` | **approved** |
| `CW-SCAMINTAKE-ORCH-RESULT` | `scamintake.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-ORCH-CREDIT-INTENT` | `orch.intent` | `credit.intent` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-TW` | `orch.time_window_constraint` | `credit.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-CLASS` | `orch.classification_ceiling` | `credit.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-CONSTR` | `orch.constraints` | `credit.constraints` | `closeMatch` | **approved** |
| `CW-CREDIT-ORCH-RESULT` | `credit.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-INTENT` | `orch.intent` | `liquidity.intent` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-TW` | `orch.time_window_constraint` | `liquidity.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-CLASS` | `orch.classification_ceiling` | `liquidity.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-CONSTR` | `orch.constraints` | `liquidity.constraints` | `closeMatch` | **approved** |
| `CW-LIQUIDITY-ORCH-RESULT` | `liquidity.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-INTENT` | `orch.intent` | `knowledge.intent` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-TW` | `orch.time_window_constraint` | `knowledge.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-CLASS` | `orch.classification_ceiling` | `knowledge.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-CONSTR` | `orch.constraints` | `knowledge.constraints` | `closeMatch` | **approved** |
| `CW-KNOWLEDGE-ORCH-RESULT` | `knowledge.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-RECON-ORCH-MATCH` | `recon.recon_match_state` | `orch.recon_match_state` | `exactMatch` | **approved** |
| `CW-RECON-ORCH-SUMMARY` | `recon.recon_summary` | `orch.recon_summary` | `closeMatch` | **approved** |
| `CW-SCAM-ORCH-SIGNAL` | `scamintake.scam_signal` | `orch.scam_signal` | `relatedMatch` | **proposed** |
| `CW-SCAM-ORCH-STATE` | `scamintake.scam_state` | `orch.scam_state` | `exactMatch` | **approved** |
| `CW-LIQ-ORCH-LIMIT` | `liquidity.liquidity_limit_type` | `orch.liquidity_limit_type` | `exactMatch` | **approved** |
| `CW-LIQ-ORCH-SUMMARY` | `liquidity.forecast_summary` | `orch.forecast_summary` | `closeMatch` | **approved** |
