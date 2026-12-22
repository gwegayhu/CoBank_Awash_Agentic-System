# Workflow: Threat Detection & Triage (12.9 — RESTRICTED, Recommend-Only) (`threat.triage_stream`)

> **Generated artefact** — single source of truth: `server/workflows/library/threat_triage_stream/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `threat`
- **Version:** `1`
- **Ontology Binding:** `threat@1`
- **State Schema:** `contracts.ThreatTriageState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=35, max_seconds=60, max_tokens=6000, max_cost=CONFIG
- **Terminals:** `analyst_decision_recorded`, `needs_human`
- **Forbidden Tools:** `action.execute_*`, `sec.block_*`, `sec.isolate_*`, `sec.disable_*`, `fw.deny_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (threat.triage_stream v1, ontology: threat@1)
  classDef tool fill:#eff6ff,stroke:#1d4ed8,stroke-width:1.5px,color:#0f172a
  classDef rule fill:#f0fdf4,stroke:#15803d,stroke-width:1.5px,color:#0f172a
  classDef llm fill:#f5f3ff,stroke:#6d28d9,stroke-width:1.5px,color:#0f172a
  classDef router fill:#fffbeb,stroke:#d97706,stroke-width:1.5px,color:#0f172a
  classDef fanout fill:#e0f2fe,stroke:#0369a1,stroke-width:1.5px,color:#0f172a
  classDef parallel_fanout fill:#e0f2fe,stroke:#0369a1,stroke-width:1.5px,color:#0f172a
  classDef join fill:#e0e7ff,stroke:#4338ca,stroke-width:1.5px,color:#0f172a
  classDef human_gate fill:#fef2f2,stroke:#dc2626,stroke-width:2px,color:#7f1d1d
  classDef verifier fill:#ecfeff,stroke:#0e7490,stroke-width:2px,color:#164e63
  classDef compensate fill:#fff7ed,stroke:#c2410c,stroke-width:1.5px,color:#7c2d12
  classDef terminal fill:#0f172a,stroke:#0f172a,color:#ffffff

  ingest_security_events_ocsf["Ingest Security Events (OCSF)"]
  class ingest_security_events_ocsf tool
  sanitise_untrusted_fields["Sanitise Untrusted Fields"]
  class sanitise_untrusted_fields rule
  redact_secrets_pii["Redact Secrets & PII"]
  class redact_secrets_pii rule
  detection_rules_eval["Detection Rules Eval"]
  class detection_rules_eval rule
  ueba_baseline_eval["UEBA Baseline Eval"]
  class ueba_baseline_eval rule
  risk_aggregation_per_entity["Risk Aggregation Per Entity"]
  class risk_aggregation_per_entity rule
  enrich_asset_criticality_identity_intel["Enrich Criticality & Intel"]
  class enrich_asset_criticality_identity_intel tool
  dedupe_group_into_incident["Dedupe & Group Into Incident"]
  class dedupe_group_into_incident rule
  estimate_killchain_stage["Estimate Kill-Chain Stage"]
  class estimate_killchain_stage rule
  score_severity_confidence["Score Severity & Confidence"]
  class score_severity_confidence rule
  above_notify_threshold{"Above Notify Threshold?"}
  class above_notify_threshold router
  hold_in_watchlist["Hold In Watchlist"]
  class hold_in_watchlist rule
  page_oncall_soc_out_of_band["Page On-Call SOC (OOB)"]
  class page_oncall_soc_out_of_band tool
  build_incident_card(["✦ Build Incident Card (Evidence Only)"])
  class build_incident_card llm
  request_ir_advisor_menu["Request IR Advisor Menu (Manual Only)"]
  class request_ir_advisor_menu subgraph
  human_gate_soc_analyst[["👤 Human Gate: SOC Analyst"]]
  class human_gate_soc_analyst human_gate
  record_decision_and_feedback["Record Decision & Feedback"]
  class record_decision_and_feedback tool
  verify_and_audit[("✓ Verify P-SEC-01 & Audit")]
  class verify_and_audit verifier

  analyst_decision_recorded((("analyst_decision_recorded")))
  class analyst_decision_recorded terminal
  needs_human((("needs_human")))
  class needs_human terminal

  ingest_security_events_ocsf --> sanitise_untrusted_fields
  sanitise_untrusted_fields --> redact_secrets_pii
  redact_secrets_pii --> detection_rules_eval
  redact_secrets_pii --> ueba_baseline_eval
  detection_rules_eval --> risk_aggregation_per_entity
  ueba_baseline_eval --> risk_aggregation_per_entity
  risk_aggregation_per_entity --> enrich_asset_criticality_identity_intel
  enrich_asset_criticality_identity_intel --> dedupe_group_into_incident
  dedupe_group_into_incident --> estimate_killchain_stage
  estimate_killchain_stage --> score_severity_confidence
  score_severity_confidence -.->|"critical"| page_oncall_soc_out_of_band
  page_oncall_soc_out_of_band --> build_incident_card
  score_severity_confidence --> above_notify_threshold
  above_notify_threshold -->|"no"| hold_in_watchlist
  above_notify_threshold -->|"yes"| build_incident_card
  hold_in_watchlist --> verify_and_audit
  build_incident_card --> request_ir_advisor_menu
  request_ir_advisor_menu --> human_gate_soc_analyst
  human_gate_soc_analyst --> record_decision_and_feedback
  record_decision_and_feedback --> verify_and_audit
  verify_and_audit --> analyst_decision_recorded
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `ingest_security_events_ocsf` | `tool` | — | events | events | threat:SecurityEvent | 30s |
| `sanitise_untrusted_fields` | `rule` | — | events | events | threat:SecurityEvent | 30s |
| `redact_secrets_pii` | `rule` | — | events | redacted | threat:RedactionRecord | 30s |
| `detection_rules_eval` | `rule` | — | redacted | detections | threat:DetectionRule, threat:Detection | 30s |
| `ueba_baseline_eval` | `rule` | — | redacted | ueba | threat:EntityBaseline | 30s |
| `risk_aggregation_per_entity` | `rule` | — | detections, ueba | risk | threat:RiskScore | 30s |
| `enrich_asset_criticality_identity_intel` | `tool` | — | risk | risk | threat:AssetCriticality, threat:Indicator | 30s |
| `dedupe_group_into_incident` | `rule` | — | risk | incident | threat:Incident | 30s |
| `estimate_killchain_stage` | `rule` | — | incident | killchain | threat:AttackTactic, threat:AttackTechnique | 30s |
| `score_severity_confidence` | `rule` | — | killchain | incident | threat:Severity, threat:Confidence | 30s |
| `above_notify_threshold` | `router` | — | incident | above_threshold | threat:Severity | 30s |
| `hold_in_watchlist` | `rule` | — | incident | analyst_decision | threat:RiskScore | 30s |
| `page_oncall_soc_out_of_band` | `tool` | — | incident | incident | threat:PageEvent | 30s |
| `build_incident_card` | `llm` | — | incident | card | threat:Incident | 30s |
| `request_ir_advisor_menu` | `subgraph` | — | incident | option_menu | threat:ContainmentOption | 30s |
| `human_gate_soc_analyst` | `human_gate` | — | option_menu | analyst_decision | threat:AnalystDecision | 30s |
| `record_decision_and_feedback` | `tool` | — | analyst_decision | analyst_decision | threat:AnalystDecision | 30s |
| `verify_and_audit` | `verifier` | — | analyst_decision | verified | threat:Incident | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `ingest_security_events_ocsf` | `sanitise_untrusted_fields` | `normal` | unconditional |
| `sanitise_untrusted_fields` | `redact_secrets_pii` | `normal` | unconditional |
| `redact_secrets_pii` | `detection_rules_eval` | `normal` | unconditional |
| `redact_secrets_pii` | `ueba_baseline_eval` | `normal` | unconditional |
| `detection_rules_eval` | `risk_aggregation_per_entity` | `normal` | unconditional |
| `ueba_baseline_eval` | `risk_aggregation_per_entity` | `normal` | unconditional |
| `risk_aggregation_per_entity` | `enrich_asset_criticality_identity_intel` | `normal` | unconditional |
| `enrich_asset_criticality_identity_intel` | `dedupe_group_into_incident` | `normal` | unconditional |
| `dedupe_group_into_incident` | `estimate_killchain_stage` | `normal` | unconditional |
| `estimate_killchain_stage` | `score_severity_confidence` | `normal` | unconditional |
| `score_severity_confidence` | `page_oncall_soc_out_of_band` | `error` | unconditional |
| `page_oncall_soc_out_of_band` | `build_incident_card` | `normal` | unconditional |
| `score_severity_confidence` | `above_notify_threshold` | `normal` | unconditional |
| `above_notify_threshold` | `hold_in_watchlist` | `normal` | `not state.prob_above_threshold` |
| `above_notify_threshold` | `build_incident_card` | `normal` | `state.prob_above_threshold` |
| `hold_in_watchlist` | `verify_and_audit` | `normal` | unconditional |
| `build_incident_card` | `request_ir_advisor_menu` | `normal` | unconditional |
| `request_ir_advisor_menu` | `human_gate_soc_analyst` | `normal` | unconditional |
| `human_gate_soc_analyst` | `record_decision_and_feedback` | `normal` | unconditional |
| `record_decision_and_feedback` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `analyst_decision_recorded` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_soc_analyst` | `SOC Analyst (Restricted)` | `PT15M` | `page_oncall_soc_out_of_band` |
