# Workflow: Incident Correlation & Root Cause (12.6) (`rca.manage_incident`)

> **Generated artefact** — single source of truth: `server/workflows/library/rca_manage_incident/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `rca`
- **Version:** `1`
- **Ontology Binding:** `rca@1`
- **State Schema:** `contracts.RcaIncidentState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=45, max_seconds=120, max_tokens=10000, max_cost=CONFIG
- **Terminals:** `incident_closed`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (rca.manage_incident v1, ontology: rca@1)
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

  ingest_alert_groups["Ingest Alert Groups"]
  class ingest_alert_groups tool
  merge_into_incident["Merge Into Incident"]
  class merge_into_incident rule
  data_quality_check["Data Quality Check"]
  class data_quality_check rule
  flag_data_gap["Flag Data Gap"]
  class flag_data_gap rule
  enrich_context_cmdb_graph["Enrich Context (CMDB Graph)"]
  class enrich_context_cmdb_graph tool
  topology_root_candidates["Topology Root Candidates"]
  class topology_root_candidates rule
  change_correlation["Change Correlation"]
  class change_correlation tool
  business_impact_estimation["Business Impact Estimation"]
  class business_impact_estimation tool
  rank_hypotheses(["✦ Rank Hypotheses"])
  class rank_hypotheses llm
  template_hypotheses["Template Hypotheses (Fallback)"]
  class template_hypotheses rule
  severity_one_or_two{"Sev1 or Sev2?"}
  class severity_one_or_two router
  human_gate_incident_commander_ack[["👤 Human Gate: Incident Commander Ack"]]
  class human_gate_incident_commander_ack human_gate
  request_directives["Request Directives (Subgraph)"]
  class request_directives subgraph
  open_or_update_ticket["Open / Update Ticket"]
  class open_or_update_ticket tool
  monitor_for_recovery["Monitor For Recovery"]
  class monitor_for_recovery rule
  escalate_to_manager["Escalate To Manager"]
  class escalate_to_manager tool
  verify_resolution["Verify Resolution"]
  class verify_resolution rule
  close_and_seed_post_incident["Close & Seed Post-Incident"]
  class close_and_seed_post_incident tool
  verify_and_audit[("✓ Verify & Audit")]
  class verify_and_audit verifier

  incident_closed((("incident_closed")))
  class incident_closed terminal
  needs_human((("needs_human")))
  class needs_human terminal

  ingest_alert_groups --> merge_into_incident
  merge_into_incident --> data_quality_check
  data_quality_check -->|"coverage low"| flag_data_gap
  data_quality_check -->|"ok"| enrich_context_cmdb_graph
  flag_data_gap --> enrich_context_cmdb_graph
  enrich_context_cmdb_graph --> topology_root_candidates
  topology_root_candidates --> change_correlation
  change_correlation --> business_impact_estimation
  business_impact_estimation --> rank_hypotheses
  rank_hypotheses -.->|"llm unavailable"| template_hypotheses
  rank_hypotheses -->|"state.llm_ok"| severity_one_or_two
  template_hypotheses --> request_directives
  severity_one_or_two -->|"yes"| human_gate_incident_commander_ack
  severity_one_or_two -->|"no"| request_directives
  human_gate_incident_commander_ack --> request_directives
  request_directives --> open_or_update_ticket
  open_or_update_ticket --> monitor_for_recovery
  monitor_for_recovery -.->|"sla_breach"| escalate_to_manager
  escalate_to_manager --> monitor_for_recovery
  monitor_for_recovery -->|"recovered"| verify_resolution
  verify_resolution -->|"fails"| rank_hypotheses
  verify_resolution -->|"ok"| close_and_seed_post_incident
  close_and_seed_post_incident --> verify_and_audit
  verify_and_audit --> incident_closed
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `ingest_alert_groups` | `tool` | — | alert_groups | alert_groups | rca:AlertGroup | 30s |
| `merge_into_incident` | `rule` | — | alert_groups | incident | rca:Incident | 30s |
| `data_quality_check` | `rule` | — | incident | data_quality | rca:DataQuality | 30s |
| `flag_data_gap` | `rule` | — | data_quality | data_quality | rca:DataQuality | 30s |
| `enrich_context_cmdb_graph` | `tool` | — | incident | incident | rca:Asset, rca:Dependency | 30s |
| `topology_root_candidates` | `rule` | — | incident | root_candidates | rca:RootCandidate, rca:Symptom | 30s |
| `change_correlation` | `tool` | — | root_candidates | changes | rca:ChangeEvent | 30s |
| `business_impact_estimation` | `tool` | — | root_candidates | impact | rca:BusinessImpact, rca:BlastRadius | 30s |
| `rank_hypotheses` | `llm` | — | root_candidates, changes, impact | hypotheses | rca:Hypothesis | 30s |
| `template_hypotheses` | `rule` | — | root_candidates | hypotheses | rca:Hypothesis | 30s |
| `severity_one_or_two` | `router` | — | impact | severity_high | rca:Severity | 30s |
| `human_gate_incident_commander_ack` | `human_gate` | — | hypotheses | incident | orch:ApprovalPolicy | 30s |
| `request_directives` | `subgraph` | — | hypotheses | directives | rca:DirectiveRef | 30s |
| `open_or_update_ticket` | `tool` | — | directives | ticket | rca:Ticket | 30s |
| `monitor_for_recovery` | `rule` | — | ticket | recovered | rca:RecoveryCriteria | 30s |
| `escalate_to_manager` | `tool` | — | ticket | ticket | rca:Ticket | 30s |
| `verify_resolution` | `rule` | — | recovered | verified | rca:RecoveryCriteria | 30s |
| `close_and_seed_post_incident` | `tool` | — | verified | incident | rca:PostIncidentSeed | 30s |
| `verify_and_audit` | `verifier` | — | incident | verified | rca:Incident | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `ingest_alert_groups` | `merge_into_incident` | `normal` | unconditional |
| `merge_into_incident` | `data_quality_check` | `normal` | unconditional |
| `data_quality_check` | `flag_data_gap` | `normal` | `state.has_gap` |
| `data_quality_check` | `enrich_context_cmdb_graph` | `normal` | `not state.has_gap` |
| `flag_data_gap` | `enrich_context_cmdb_graph` | `normal` | unconditional |
| `enrich_context_cmdb_graph` | `topology_root_candidates` | `normal` | unconditional |
| `topology_root_candidates` | `change_correlation` | `normal` | unconditional |
| `change_correlation` | `business_impact_estimation` | `normal` | unconditional |
| `business_impact_estimation` | `rank_hypotheses` | `normal` | unconditional |
| `rank_hypotheses` | `template_hypotheses` | `error` | `not state.llm_ok` |
| `rank_hypotheses` | `severity_one_or_two` | `normal` | `state.llm_ok` |
| `template_hypotheses` | `request_directives` | `normal` | unconditional |
| `severity_one_or_two` | `human_gate_incident_commander_ack` | `normal` | `state.requires_human` |
| `severity_one_or_two` | `request_directives` | `normal` | `not state.requires_human` |
| `human_gate_incident_commander_ack` | `request_directives` | `normal` | unconditional |
| `request_directives` | `open_or_update_ticket` | `normal` | unconditional |
| `open_or_update_ticket` | `monitor_for_recovery` | `normal` | unconditional |
| `monitor_for_recovery` | `escalate_to_manager` | `error` | unconditional |
| `escalate_to_manager` | `monitor_for_recovery` | `normal` | unconditional |
| `monitor_for_recovery` | `verify_resolution` | `normal` | unconditional |
| `verify_resolution` | `rank_hypotheses` | `loop` | `not state.verified` |
| `verify_resolution` | `close_and_seed_post_incident` | `normal` | `state.verified` |
| `close_and_seed_post_incident` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `incident_closed` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_incident_commander_ack` | `Incident Commander` | `PT10M` | `escalate_to_manager` |
