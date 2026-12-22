# Workflow: Remediation & Signed Runbook (13.9 — Shared) (`remediation.handle_finding`)

> **Generated artefact** — single source of truth: `server/workflows/library/remediation_handle_finding/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `remediation`
- **Version:** `1`
- **Ontology Binding:** `remediation@1`
- **State Schema:** `contracts.RemediationState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=35, max_seconds=90, max_tokens=2000, max_cost=CONFIG
- **Terminals:** `directive_closed`, `manual_handling_needed`
- **Forbidden Tools:** `action.execute_*`, `runbook.author_*`, `sec.contain_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (remediation.handle_finding v1, ontology: remediation@1)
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

  receive_finding["Receive Finding"]
  class receive_finding tool
  select_candidate_runbooks["Select Signed Runbooks"]
  class select_candidate_runbooks rule
  open_missing_runbook_task["Open Missing-Runbook Task"]
  class open_missing_runbook_task tool
  parameterise_from_evidence["Parameterise From Evidence"]
  class parameterise_from_evidence rule
  classify_category_and_risk["Classify Category & Risk"]
  class classify_category_and_risk rule
  policy_checks["Policy Engine Checks (P-SEC-01/RB/DB/ATM)"]
  class policy_checks rule
  downgrade_to_guidance_only["Downgrade To Guidance Only"]
  class downgrade_to_guidance_only rule
  category_is_security{"Category == Security?"}
  class category_is_security router
  manual_analyst_guidance_only["Manual Analyst Guidance Only (P-SEC-01)"]
  class manual_analyst_guidance_only rule
  risk_class_router{"Risk Class Router"}
  class risk_class_router router
  human_gate_maker_checker[["👤 Human Gate: Maker-Checker (R2)"]]
  class human_gate_maker_checker human_gate
  guided_manual_with_cab_reference["Guided Manual (R3 CAB)"]
  class guided_manual_with_cab_reference rule
  submit_to_execution_service["Submit Signed Directive (Exec Svc)"]
  class submit_to_execution_service tool
  track_execution["Track Execution"]
  class track_execution tool
  verify_outcome["Verify Outcome"]
  class verify_outcome rule
  rollback_per_runbook(("↩ Rollback Per Runbook"))
  class rollback_per_runbook compensate
  escalate_to_owner["Escalate To Owner"]
  class escalate_to_owner tool
  close_directive["Close Directive"]
  class close_directive tool
  present_guided_steps["Present Guided Steps"]
  class present_guided_steps rule
  record_manual_outcome["Record Manual Outcome"]
  class record_manual_outcome tool
  learn_and_update_effectiveness["Learn & Update Effectiveness"]
  class learn_and_update_effectiveness rule
  verify_and_audit[("✓ Verify & Audit")]
  class verify_and_audit verifier

  directive_closed((("directive_closed")))
  class directive_closed terminal
  manual_handling_needed((("manual_handling_needed")))
  class manual_handling_needed terminal

  receive_finding --> select_candidate_runbooks
  select_candidate_runbooks -->|"none found"| open_missing_runbook_task
  open_missing_runbook_task --> manual_handling_needed
  select_candidate_runbooks -->|"not state.missing_items"| parameterise_from_evidence
  parameterise_from_evidence --> classify_category_and_risk
  classify_category_and_risk --> policy_checks
  policy_checks -->|"denied"| downgrade_to_guidance_only
  policy_checks -->|"state.policy_ok"| category_is_security
  downgrade_to_guidance_only --> present_guided_steps
  category_is_security -->|"yes"| manual_analyst_guidance_only
  category_is_security -->|"no"| risk_class_router
  manual_analyst_guidance_only --> present_guided_steps
  risk_class_router -->|"R0/R1 grant"| submit_to_execution_service
  risk_class_router -->|"R2"| human_gate_maker_checker
  risk_class_router -->|"R3"| guided_manual_with_cab_reference
  human_gate_maker_checker --> submit_to_execution_service
  guided_manual_with_cab_reference --> present_guided_steps
  submit_to_execution_service --> track_execution
  track_execution --> verify_outcome
  verify_outcome -.->|"failed"| rollback_per_runbook
  verify_outcome -->|"ok"| close_directive
  rollback_per_runbook --> escalate_to_owner
  escalate_to_owner --> learn_and_update_effectiveness
  close_directive --> learn_and_update_effectiveness
  present_guided_steps --> record_manual_outcome
  record_manual_outcome --> learn_and_update_effectiveness
  learn_and_update_effectiveness --> verify_and_audit
  verify_and_audit --> directive_closed
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `receive_finding` | `tool` | — | finding | finding | remediation:Trigger | 30s |
| `select_candidate_runbooks` | `rule` | — | finding | runbooks | remediation:Runbook, remediation:Trigger | 30s |
| `open_missing_runbook_task` | `tool` | — | finding | effectiveness | remediation:Ticket | 30s |
| `parameterise_from_evidence` | `rule` | — | runbooks | params | remediation:Directive | 30s |
| `classify_category_and_risk` | `rule` | — | params | category, risk_class | remediation:RiskClass, remediation:Category | 30s |
| `policy_checks` | `rule` | — | category, risk_class | policy_ok | remediation:PolicyDecision | 30s |
| `downgrade_to_guidance_only` | `rule` | — | policy_ok | params | remediation:GuidanceStep | 30s |
| `category_is_security` | `router` | — | category | category | remediation:Category | 30s |
| `manual_analyst_guidance_only` | `rule` | — | category | params | remediation:GuidanceStep | 30s |
| `risk_class_router` | `router` | — | risk_class | risk_class | remediation:RiskClass | 30s |
| `human_gate_maker_checker` | `human_gate` | — | params | params | orch:ApprovalPolicy | 30s |
| `guided_manual_with_cab_reference` | `rule` | — | params | params | remediation:GuidanceStep | 30s |
| `submit_to_execution_service` | `tool` | — | params | exec_run | remediation:ExecutionRun | 30s |
| `track_execution` | `tool` | — | exec_run | exec_run | remediation:ExecutionRun | 30s |
| `verify_outcome` | `rule` | — | exec_run | verified | remediation:Verification | 30s |
| `rollback_per_runbook` | `compensate` | — | exec_run | exec_run | remediation:Rollback | 30s |
| `escalate_to_owner` | `tool` | — | exec_run | exec_run | remediation:Ticket | 30s |
| `close_directive` | `tool` | — | verified | exec_run | remediation:Directive | 30s |
| `present_guided_steps` | `rule` | — | params | exec_run | remediation:GuidanceStep | 30s |
| `record_manual_outcome` | `tool` | — | exec_run | exec_run | remediation:Effectiveness | 30s |
| `learn_and_update_effectiveness` | `rule` | — | exec_run | effectiveness | remediation:Effectiveness | 30s |
| `verify_and_audit` | `verifier` | — | effectiveness | verified | remediation:Directive | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `receive_finding` | `select_candidate_runbooks` | `normal` | unconditional |
| `select_candidate_runbooks` | `open_missing_runbook_task` | `normal` | `state.missing_items` |
| `open_missing_runbook_task` | `manual_handling_needed` | `normal` | unconditional |
| `select_candidate_runbooks` | `parameterise_from_evidence` | `normal` | `not state.missing_items` |
| `parameterise_from_evidence` | `classify_category_and_risk` | `normal` | unconditional |
| `classify_category_and_risk` | `policy_checks` | `normal` | unconditional |
| `policy_checks` | `downgrade_to_guidance_only` | `normal` | `not state.policy_ok` |
| `policy_checks` | `category_is_security` | `normal` | `state.policy_ok` |
| `downgrade_to_guidance_only` | `present_guided_steps` | `normal` | unconditional |
| `category_is_security` | `manual_analyst_guidance_only` | `normal` | `state.category == 'Security'` |
| `category_is_security` | `risk_class_router` | `normal` | `state.category != 'Security'` |
| `manual_analyst_guidance_only` | `present_guided_steps` | `normal` | unconditional |
| `risk_class_router` | `submit_to_execution_service` | `normal` | `state.risk_class == 'R0' or state.risk_class == 'R1'` |
| `risk_class_router` | `human_gate_maker_checker` | `normal` | `state.risk_class == 'R2'` |
| `risk_class_router` | `guided_manual_with_cab_reference` | `normal` | `state.risk_class == 'R3'` |
| `human_gate_maker_checker` | `submit_to_execution_service` | `normal` | unconditional |
| `guided_manual_with_cab_reference` | `present_guided_steps` | `normal` | unconditional |
| `submit_to_execution_service` | `track_execution` | `normal` | unconditional |
| `track_execution` | `verify_outcome` | `normal` | unconditional |
| `verify_outcome` | `rollback_per_runbook` | `compensation` | `not state.verified` |
| `verify_outcome` | `close_directive` | `normal` | `state.verified` |
| `rollback_per_runbook` | `escalate_to_owner` | `normal` | unconditional |
| `escalate_to_owner` | `learn_and_update_effectiveness` | `normal` | unconditional |
| `close_directive` | `learn_and_update_effectiveness` | `normal` | unconditional |
| `present_guided_steps` | `record_manual_outcome` | `normal` | unconditional |
| `record_manual_outcome` | `learn_and_update_effectiveness` | `normal` | unconditional |
| `learn_and_update_effectiveness` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `directive_closed` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_maker_checker` | `Operations Checker (Distinct Role)` | `PT30M` | `escalate_to_owner` |
