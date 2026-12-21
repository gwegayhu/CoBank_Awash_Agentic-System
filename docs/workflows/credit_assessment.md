# Workflow: Credit Assessment Advisory Pipeline (Volume 8) (`credit.assess_application`)

> **Generated artefact** — single source of truth: `server/workflows/library/credit_assessment/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `credit_assessment`
- **Version:** `2`
- **Ontology Binding:** `credit@2`
- **State Schema:** `contracts.CreditAssessmentState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=50, max_seconds=180, max_tokens=28000, max_cost=CONFIG
- **Terminals:** `memo_ready`, `needs_human`
- **Forbidden Tools:** `action.execute_*`, `credit.approve`, `credit.decline`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (credit.assess_application v2, ontology: credit@2)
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

  intake_pack["Intake Application Pack"]
  class intake_pack tool
  completeness_check["Completeness Checklist"]
  class completeness_check rule
  request_documents["Request Missing Documents"]
  class request_documents tool
  human_gate_wait_for_documents[["👤 Wait for Documents"]]
  class human_gate_wait_for_documents human_gate
  process_documents_fanout[/"OCR & Table Reconstruction"/]
  class process_documents_fanout fanout
  validate_statements["Validate Statements (5 Checks)"]
  class validate_statements rule
  flag_for_human_verification["Flag Low-Confidence Fields"]
  class flag_for_human_verification rule
  human_gate_field_review[["👤 Field Verification Gate"]]
  class human_gate_field_review human_gate
  spread_to_template["Spread to Template"]
  class spread_to_template rule
  compute_ratios["Compute Ratios (calc.*)"]
  class compute_ratios tool
  bank_statement_analytics["Bank Statement Analytics"]
  class bank_statement_analytics tool
  policy_check["Policy Clause Check"]
  class policy_check rule
  advisory_score_and_stress["Advisory Score & Stress"]
  class advisory_score_and_stress tool
  structure_options["Structure Facility Options"]
  class structure_options rule
  draft_memo(["✦ Draft Advisory Credit Memo"])
  class draft_memo llm
  verify[("✓ Verify Evidence & Advisory-Only")]
  class verify verifier
  repair["Repair Once"]
  class repair rule
  human_gate_credit_analyst_review[["👤 Credit Analyst Review"]]
  class human_gate_credit_analyst_review human_gate
  route_to_delegated_authority["Route to Delegated Authority"]
  class route_to_delegated_authority rule

  memo_ready((("memo_ready")))
  class memo_ready terminal
  needs_human((("needs_human")))
  class needs_human terminal

  intake_pack --> completeness_check
  completeness_check -->|"missing"| request_documents
  request_documents --> human_gate_wait_for_documents
  human_gate_wait_for_documents --> completeness_check
  completeness_check -->|"complete"| process_documents_fanout
  process_documents_fanout --> validate_statements
  validate_statements -->|"failures"| flag_for_human_verification
  flag_for_human_verification --> human_gate_field_review
  human_gate_field_review --> validate_statements
  validate_statements -->|"ok"| spread_to_template
  spread_to_template --> compute_ratios
  compute_ratios --> bank_statement_analytics
  bank_statement_analytics --> policy_check
  policy_check --> advisory_score_and_stress
  advisory_score_and_stress --> structure_options
  structure_options --> draft_memo
  draft_memo --> verify
  verify -->|"fail once"| repair
  repair --> verify
  verify -.->|"fail again"| needs_human
  verify -->|"pass"| human_gate_credit_analyst_review
  human_gate_credit_analyst_review --> route_to_delegated_authority
  route_to_delegated_authority --> memo_ready
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `intake_pack` | `tool` | — | — | missing_items | credit:Application | 30s |
| `completeness_check` | `rule` | — | missing_items | missing_items | credit:DocumentRequirement | 30s |
| `request_documents` | `tool` | — | missing_items | missing_items | credit:Document | 30s |
| `human_gate_wait_for_documents` | `human_gate` | — | missing_items | missing_items | credit:Document | 30s |
| `process_documents_fanout` | `fanout` | — | missing_items | docs_processed | credit:ConfidenceScore | 30s |
| `validate_statements` | `rule` | — | docs_processed | validation_failed | credit:ValidationCheck | 30s |
| `flag_for_human_verification` | `rule` | — | validation_failed | validation_failed | credit:ValidationCheck | 30s |
| `human_gate_field_review` | `human_gate` | — | validation_failed | validation_failed | credit:LineItem | 30s |
| `spread_to_template` | `rule` | — | docs_processed | spread | credit:SpreadingTemplate, credit:MappedLineItem | 30s |
| `compute_ratios` | `tool` | `calc.credit_ratios` | spread | ratios | credit:Ratio | 30s |
| `bank_statement_analytics` | `tool` | — | spread | bank_stats | credit:CashflowObservation | 30s |
| `policy_check` | `rule` | — | ratios, bank_stats | policy_res | credit:PolicyRule, credit:Deviation | 30s |
| `advisory_score_and_stress` | `tool` | — | policy_res | stress | credit:RiskRating, credit:StressScenario | 30s |
| `structure_options` | `rule` | — | stress | options | credit:FacilityOption | 30s |
| `draft_memo` | `llm` | — | options, policy_res | memo | credit:CreditMemo, credit:MemoSection | 30s |
| `verify` | `verifier` | — | memo | verified | credit:CreditMemo | 30s |
| `repair` | `rule` | — | verified, repair_count | memo, repair_count | credit:CreditMemo | 30s |
| `human_gate_credit_analyst_review` | `human_gate` | — | memo | memo | credit:CreditMemo | 30s |
| `route_to_delegated_authority` | `rule` | — | memo | memo | credit:DelegationAuthority | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `intake_pack` | `completeness_check` | `normal` | unconditional |
| `completeness_check` | `request_documents` | `normal` | `state.missing_items` |
| `request_documents` | `human_gate_wait_for_documents` | `normal` | unconditional |
| `human_gate_wait_for_documents` | `completeness_check` | `loop` | unconditional |
| `completeness_check` | `process_documents_fanout` | `normal` | `not state.missing_items` |
| `process_documents_fanout` | `validate_statements` | `normal` | unconditional |
| `validate_statements` | `flag_for_human_verification` | `normal` | `state.validation_failed` |
| `flag_for_human_verification` | `human_gate_field_review` | `normal` | unconditional |
| `human_gate_field_review` | `validate_statements` | `loop` | unconditional |
| `validate_statements` | `spread_to_template` | `normal` | `not state.validation_failed` |
| `spread_to_template` | `compute_ratios` | `normal` | unconditional |
| `compute_ratios` | `bank_statement_analytics` | `normal` | unconditional |
| `bank_statement_analytics` | `policy_check` | `normal` | unconditional |
| `policy_check` | `advisory_score_and_stress` | `normal` | unconditional |
| `advisory_score_and_stress` | `structure_options` | `normal` | unconditional |
| `structure_options` | `draft_memo` | `normal` | unconditional |
| `draft_memo` | `verify` | `normal` | unconditional |
| `verify` | `repair` | `loop` | `not state.verified and state.repair_count < 1` |
| `repair` | `verify` | `loop` | unconditional |
| `verify` | `needs_human` | `error` | `not state.verified and state.repair_count >= 1` |
| `verify` | `human_gate_credit_analyst_review` | `normal` | `state.verified` |
| `human_gate_credit_analyst_review` | `route_to_delegated_authority` | `normal` | unconditional |
| `route_to_delegated_authority` | `memo_ready` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_wait_for_documents` | `Relationship Manager` | `P3D` | `remind_applicant` |
| `human_gate_field_review` | `Credit Operations` | `PT8H` | `escalate_to_credit_head` |
| `human_gate_credit_analyst_review` | `Credit Analyst` | `P1D` | `escalate_to_credit_committee` |
