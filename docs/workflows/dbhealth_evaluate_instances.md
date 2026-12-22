# Workflow: Database Health & Performance (13.5) (`dbhealth.evaluate_instances`)

> **Generated artefact** — single source of truth: `server/workflows/library/dbhealth_evaluate_instances/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `dbhealth`
- **Version:** `1`
- **Ontology Binding:** `dbhealth@1`
- **State Schema:** `contracts.DbHealthState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=35, max_seconds=90, max_tokens=4000, max_cost=CONFIG
- **Terminals:** `db_evaluation_done`, `needs_human`
- **Forbidden Tools:** `action.execute_*`, `db.kill_*`, `db.ddl_*`, `db.failover_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (dbhealth.evaluate_instances v1, ontology: dbhealth@1)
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

  collect_stats_read_only["Collect Stats (Read-Only)"]
  class collect_stats_read_only tool
  coverage_check["Coverage Check"]
  class coverage_check rule
  evaluate_rules_fanout[/"Evaluate Rules Fanout"/]
  class evaluate_rules_fanout parallel_fanout
  storage_forecast["Storage Forecast"]
  class storage_forecast tool
  locks_and_blocking["Locks & Blocking Chains"]
  class locks_and_blocking rule
  replication_lag["Replication Lag vs RPO"]
  class replication_lag rule
  backup_and_restore_proof["Backup & Restore Proof"]
  class backup_and_restore_proof rule
  slow_query_and_plan_regression["Slow Query & Plan Regression"]
  class slow_query_and_plan_regression rule
  connection_pool_saturation["Connection Pool Saturation"]
  class connection_pool_saturation rule
  join_findings[/"Join Findings"/]
  class join_findings join
  correlate_with_app_and_batch["Correlate App & Batch"]
  class correlate_with_app_and_batch tool
  classify_and_prioritise["Classify & Prioritise"]
  class classify_and_prioritise rule
  request_directives_subgraph["Request Directives (Subgraph)"]
  class request_directives_subgraph subgraph
  r0_diagnostics_granted{"R0 Diagnostics Granted?"}
  class r0_diagnostics_granted router
  run_diagnostics_via_execution_service["Run R0 Diagnostics (Exec Svc)"]
  class run_diagnostics_via_execution_service tool
  guided_steps_only["Guided Steps Only"]
  class guided_steps_only rule
  human_gate_dba_review[["👤 Human Gate: DBA Review"]]
  class human_gate_dba_review human_gate
  verify_outcome["Verify Outcome"]
  class verify_outcome rule
  verify_and_audit[("✓ Verify P-DB-01 & Audit")]
  class verify_and_audit verifier

  db_evaluation_done((("db_evaluation_done")))
  class db_evaluation_done terminal
  needs_human((("needs_human")))
  class needs_human terminal

  collect_stats_read_only --> coverage_check
  coverage_check --> evaluate_rules_fanout
  evaluate_rules_fanout --> storage_forecast
  evaluate_rules_fanout --> locks_and_blocking
  evaluate_rules_fanout --> replication_lag
  evaluate_rules_fanout --> backup_and_restore_proof
  evaluate_rules_fanout --> slow_query_and_plan_regression
  evaluate_rules_fanout --> connection_pool_saturation
  storage_forecast --> join_findings
  locks_and_blocking --> join_findings
  replication_lag --> join_findings
  backup_and_restore_proof --> join_findings
  slow_query_and_plan_regression --> join_findings
  connection_pool_saturation --> join_findings
  join_findings --> correlate_with_app_and_batch
  correlate_with_app_and_batch --> classify_and_prioritise
  classify_and_prioritise --> request_directives_subgraph
  request_directives_subgraph --> r0_diagnostics_granted
  r0_diagnostics_granted -->|"yes"| run_diagnostics_via_execution_service
  r0_diagnostics_granted -->|"no"| guided_steps_only
  run_diagnostics_via_execution_service --> human_gate_dba_review
  guided_steps_only --> human_gate_dba_review
  human_gate_dba_review --> verify_outcome
  verify_outcome --> verify_and_audit
  verify_and_audit --> db_evaluation_done
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `collect_stats_read_only` | `tool` | — | stats | stats | dbhealth:DatabaseInstance, dbhealth:AdapterQuery | 30s |
| `coverage_check` | `rule` | — | stats | stats | dbhealth:DatabaseInstance | 30s |
| `evaluate_rules_fanout` | `parallel_fanout` | — | stats | stats | dbhealth:DatabaseInstance | 30s |
| `storage_forecast` | `tool` | — | stats | storage | dbhealth:CapacityForecast | 30s |
| `locks_and_blocking` | `rule` | — | stats | locks | dbhealth:BlockingChain | 30s |
| `replication_lag` | `rule` | — | stats | lag | dbhealth:LagMeasure | 30s |
| `backup_and_restore_proof` | `rule` | — | stats | backup | dbhealth:Backup, dbhealth:RestoreTest | 30s |
| `slow_query_and_plan_regression` | `rule` | — | stats | queries | dbhealth:Query, dbhealth:PlanRegression | 30s |
| `connection_pool_saturation` | `rule` | — | stats | pool | dbhealth:ConnectionPool | 30s |
| `join_findings` | `join` | — | storage, locks, lag, backup, queries, pool | findings | dbhealth:Finding | 30s |
| `correlate_with_app_and_batch` | `tool` | — | findings | findings | dbhealth:Finding | 30s |
| `classify_and_prioritise` | `rule` | — | findings | findings | dbhealth:Finding | 30s |
| `request_directives_subgraph` | `subgraph` | — | findings | directives | dbhealth:Finding | 30s |
| `r0_diagnostics_granted` | `router` | — | directives | r0_granted | dbhealth:DiagnosticCommand | 30s |
| `run_diagnostics_via_execution_service` | `tool` | — | directives | directives | dbhealth:DiagnosticCommand | 30s |
| `guided_steps_only` | `rule` | — | directives | directives | dbhealth:DiagnosticCommand | 30s |
| `human_gate_dba_review` | `human_gate` | — | directives | directives | orch:ApprovalPolicy | 30s |
| `verify_outcome` | `rule` | — | directives | verified | dbhealth:Finding | 30s |
| `verify_and_audit` | `verifier` | — | verified | verified | dbhealth:DatabaseInstance | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `collect_stats_read_only` | `coverage_check` | `normal` | unconditional |
| `coverage_check` | `evaluate_rules_fanout` | `normal` | unconditional |
| `evaluate_rules_fanout` | `storage_forecast` | `normal` | unconditional |
| `evaluate_rules_fanout` | `locks_and_blocking` | `normal` | unconditional |
| `evaluate_rules_fanout` | `replication_lag` | `normal` | unconditional |
| `evaluate_rules_fanout` | `backup_and_restore_proof` | `normal` | unconditional |
| `evaluate_rules_fanout` | `slow_query_and_plan_regression` | `normal` | unconditional |
| `evaluate_rules_fanout` | `connection_pool_saturation` | `normal` | unconditional |
| `storage_forecast` | `join_findings` | `normal` | unconditional |
| `locks_and_blocking` | `join_findings` | `normal` | unconditional |
| `replication_lag` | `join_findings` | `normal` | unconditional |
| `backup_and_restore_proof` | `join_findings` | `normal` | unconditional |
| `slow_query_and_plan_regression` | `join_findings` | `normal` | unconditional |
| `connection_pool_saturation` | `join_findings` | `normal` | unconditional |
| `join_findings` | `correlate_with_app_and_batch` | `normal` | unconditional |
| `correlate_with_app_and_batch` | `classify_and_prioritise` | `normal` | unconditional |
| `classify_and_prioritise` | `request_directives_subgraph` | `normal` | unconditional |
| `request_directives_subgraph` | `r0_diagnostics_granted` | `normal` | unconditional |
| `r0_diagnostics_granted` | `run_diagnostics_via_execution_service` | `normal` | `state.r0_granted` |
| `r0_diagnostics_granted` | `guided_steps_only` | `normal` | `not state.r0_granted` |
| `run_diagnostics_via_execution_service` | `human_gate_dba_review` | `normal` | unconditional |
| `guided_steps_only` | `human_gate_dba_review` | `normal` | unconditional |
| `human_gate_dba_review` | `verify_outcome` | `normal` | unconditional |
| `verify_outcome` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `db_evaluation_done` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_dba_review` | `Lead DBA` | `PT20M` | `escalate_to_dba_manager` |
