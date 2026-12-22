# Workflow: Application Health & Performance (13.1) (`apphealth.evaluate_service`)

> **Generated artefact** — single source of truth: `server/workflows/library/apphealth_evaluate_service/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `apphealth`
- **Version:** `1`
- **Ontology Binding:** `apphealth@1`
- **State Schema:** `contracts.AppHealthState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=30, max_seconds=60, max_tokens=4000, max_cost=CONFIG
- **Terminals:** `service_evaluation_done`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (apphealth.evaluate_service v1, ontology: apphealth@1)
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

  collect_golden_signals["Collect Golden Signals"]
  class collect_golden_signals tool
  coverage_check["Coverage Check"]
  class coverage_check rule
  emit_data_gap_flag["Emit Data-Gap Flag"]
  class emit_data_gap_flag rule
  baseline_and_slo_burn_eval["Baseline & SLO Burn Eval"]
  class baseline_and_slo_burn_eval rule
  corroborated_or_hard_failure{"Corroborated or Hard Failure?"}
  class corroborated_or_hard_failure router
  watch_only["Watch Only"]
  class watch_only rule
  trace_dependency_analysis["Trace Dependency Analysis"]
  class trace_dependency_analysis tool
  release_change_correlation["Release Change Correlation"]
  class release_change_correlation tool
  journey_impact_check["Journey Impact Check"]
  class journey_impact_check tool
  classify_failure["Classify Failure"]
  class classify_failure rule
  request_directives_subgraph["Request Directives (Subgraph)"]
  class request_directives_subgraph subgraph
  notify_owner_and_ticket[["👤 Notify Owner & Ticket"]]
  class notify_owner_and_ticket human_gate
  monitor_recovery["Monitor Recovery"]
  class monitor_recovery rule
  verify_and_audit[("✓ Verify & Audit")]
  class verify_and_audit verifier

  service_evaluation_done((("service_evaluation_done")))
  class service_evaluation_done terminal
  needs_human((("needs_human")))
  class needs_human terminal

  collect_golden_signals --> coverage_check
  coverage_check -->|"gap"| emit_data_gap_flag
  coverage_check -->|"not state.has_gap"| baseline_and_slo_burn_eval
  emit_data_gap_flag --> baseline_and_slo_burn_eval
  baseline_and_slo_burn_eval --> corroborated_or_hard_failure
  corroborated_or_hard_failure -->|"no"| watch_only
  corroborated_or_hard_failure -->|"yes"| trace_dependency_analysis
  trace_dependency_analysis --> release_change_correlation
  release_change_correlation --> journey_impact_check
  journey_impact_check --> classify_failure
  classify_failure --> request_directives_subgraph
  request_directives_subgraph --> notify_owner_and_ticket
  notify_owner_and_ticket --> monitor_recovery
  monitor_recovery -->|"not recovered"| trace_dependency_analysis
  monitor_recovery -->|"recovered"| verify_and_audit
  watch_only --> verify_and_audit
  verify_and_audit --> service_evaluation_done
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `collect_golden_signals` | `tool` | — | signals | signals | apphealth:GoldenSignal | 30s |
| `coverage_check` | `rule` | — | signals | coverage_gap | apphealth:Service | 30s |
| `emit_data_gap_flag` | `rule` | — | coverage_gap | coverage_gap | apphealth:Service | 30s |
| `baseline_and_slo_burn_eval` | `rule` | — | signals | burn | apphealth:SLO, apphealth:BurnRate | 30s |
| `corroborated_or_hard_failure` | `router` | — | burn | corroborated | apphealth:Corroboration | 30s |
| `watch_only` | `rule` | — | burn | finding | apphealth:Finding | 30s |
| `trace_dependency_analysis` | `tool` | — | burn | traces | apphealth:Trace, apphealth:Span | 30s |
| `release_change_correlation` | `tool` | — | traces | releases | apphealth:ReleaseCorrelation | 30s |
| `journey_impact_check` | `tool` | — | releases | journeys | apphealth:Journey, apphealth:SyntheticProbe | 30s |
| `classify_failure` | `rule` | — | traces, releases, journeys | finding | apphealth:FailureClass | 30s |
| `request_directives_subgraph` | `subgraph` | — | finding | directives | apphealth:Finding | 30s |
| `notify_owner_and_ticket` | `human_gate` | — | directives | directives | orch:ApprovalPolicy | 30s |
| `monitor_recovery` | `rule` | — | directives | recovered | apphealth:SLO | 30s |
| `verify_and_audit` | `verifier` | — | finding | verified | apphealth:Service | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `collect_golden_signals` | `coverage_check` | `normal` | unconditional |
| `coverage_check` | `emit_data_gap_flag` | `normal` | `state.has_gap` |
| `coverage_check` | `baseline_and_slo_burn_eval` | `normal` | `not state.has_gap` |
| `emit_data_gap_flag` | `baseline_and_slo_burn_eval` | `normal` | unconditional |
| `baseline_and_slo_burn_eval` | `corroborated_or_hard_failure` | `normal` | unconditional |
| `corroborated_or_hard_failure` | `watch_only` | `normal` | `not state.prob_above_threshold` |
| `corroborated_or_hard_failure` | `trace_dependency_analysis` | `normal` | `state.prob_above_threshold` |
| `trace_dependency_analysis` | `release_change_correlation` | `normal` | unconditional |
| `release_change_correlation` | `journey_impact_check` | `normal` | unconditional |
| `journey_impact_check` | `classify_failure` | `normal` | unconditional |
| `classify_failure` | `request_directives_subgraph` | `normal` | unconditional |
| `request_directives_subgraph` | `notify_owner_and_ticket` | `normal` | unconditional |
| `notify_owner_and_ticket` | `monitor_recovery` | `normal` | unconditional |
| `monitor_recovery` | `trace_dependency_analysis` | `loop` | `not state.verified` |
| `monitor_recovery` | `verify_and_audit` | `normal` | `state.verified` |
| `watch_only` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `service_evaluation_done` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `notify_owner_and_ticket` | `Digital SRE Owner` | `PT20M` | `escalate_to_sre_lead` |
