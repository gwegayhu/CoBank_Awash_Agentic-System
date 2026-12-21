# Workflow: Orchestrator Handle Request (Volume 8) (`orch.handle_request`)

> **Generated artefact** — single source of truth: `server/workflows/library/orchestrator/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `orchestrator`
- **Version:** `2`
- **Ontology Binding:** `orch@2`
- **State Schema:** `contracts.ExecutionTrace`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=60, max_seconds=120, max_tokens=30000, max_cost=CONFIG
- **Terminals:** `complete`, `denied`, `rejected`, `needs_human`, `halted`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (orch.handle_request v2, ontology: orch@2)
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

  intake["Intake Validation"]
  class intake rule
  authz["Policy Engine AuthZ"]
  class authz rule
  session_context_language["Session Context & Language"]
  class session_context_language tool
  intent_classify(["✦ Intent Classify (Rule + LLM)"])
  class intent_classify llm
  resolve_entities_constraints["Resolve Entities & Constraints"]
  class resolve_entities_constraints tool
  ambiguity_gate{"Ambiguity Gate"}
  class ambiguity_gate router
  ask_clarification["Ask At Most One Question"]
  class ask_clarification rule
  plan_select{"Select Plan Template"}
  class plan_select router
  plan_policy_check["Plan Policy Check"]
  class plan_policy_check rule
  limit_plan_record_limitations["Limit Plan & Record Limitations"]
  class limit_plan_record_limitations rule
  dispatch_children[/"Dispatch Child Executions"/]
  class dispatch_children fanout
  collect_join[/"Collect & Join Results"/]
  class collect_join join
  verify_children[("✓ Verify Children & ConstraintEcho")]
  class verify_children verifier
  conflict_or_gap{"Conflict or Gap Router"}
  class conflict_or_gap router
  surface_conflict["Surface Conflict Explicitly"]
  class surface_conflict rule
  replan(["✦ Bounded Replan (max 2)"])
  class replan llm
  synthesize(["✦ Synthesize Evidence-Linked Artifact"])
  class synthesize llm
  final_verify[("✓ Final Verify (Numeric + Ontology)")]
  class final_verify verifier
  repair_once["Repair Once"]
  class repair_once rule
  approval_needed{"Approval Needed Router"}
  class approval_needed router
  human_gate[["👤 Maker-Checker Human Gate"]]
  class human_gate human_gate
  respond["Deliver Response"]
  class respond tool
  audit_close["Audit & Lineage Close"]
  class audit_close tool
  degraded_partial["Degraded Partial Response"]
  class degraded_partial rule

  complete((("complete")))
  class complete terminal
  denied((("denied")))
  class denied terminal
  rejected((("rejected")))
  class rejected terminal
  needs_human((("needs_human")))
  class needs_human terminal
  halted((("halted")))
  class halted terminal

  intake -.->|"invalid"| rejected
  intake -->|"state.schema_ok"| authz
  authz -.->|"denied"| denied
  authz -->|"state.policy_ok"| session_context_language
  session_context_language --> intent_classify
  intent_classify --> resolve_entities_constraints
  resolve_entities_constraints --> ambiguity_gate
  ambiguity_gate -->|"needs one question"| ask_clarification
  ask_clarification -->|"answer received"| resolve_entities_constraints
  ambiguity_gate -->|"clear"| plan_select
  plan_select --> plan_policy_check
  plan_policy_check -->|"steps denied"| limit_plan_record_limitations
  limit_plan_record_limitations --> dispatch_children
  plan_policy_check -->|"ok"| dispatch_children
  dispatch_children --> collect_join
  collect_join -->|"state.llm_ok"| verify_children
  collect_join -.->|"degraded"| degraded_partial
  verify_children --> conflict_or_gap
  conflict_or_gap -->|"conflict"| surface_conflict
  conflict_or_gap -->|"gap and replans < 2"| replan
  replan --> plan_policy_check
  conflict_or_gap -->|"ok"| synthesize
  surface_conflict --> synthesize
  synthesize --> final_verify
  final_verify -->|"fail once"| repair_once
  repair_once --> final_verify
  final_verify -.->|"fail again"| needs_human
  final_verify -->|"pass"| approval_needed
  approval_needed -->|"yes"| human_gate
  approval_needed -->|"no"| respond
  human_gate --> respond
  degraded_partial --> respond
  respond --> audit_close
  audit_close --> complete
  session_context_language -.->|"on_error"| degraded_partial
  intent_classify -.->|"on_error"| degraded_partial
  resolve_entities_constraints -.->|"on_error"| degraded_partial
  replan -.->|"on_error"| degraded_partial
  synthesize -.->|"on_error"| degraded_partial
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `intake` | `rule` | — | prompt | schema_ok | orch:Request | 30s |
| `authz` | `rule` | — | user_role | policy_ok | orch:Permission, orch:ClassificationLevel | 30s |
| `session_context_language` | `tool` | `session.load_context` | prompt | lang | orch:Language | 30s |
| `intent_classify` | `llm` | `ontology.route_intent` | prompt, lang | intent | orch:Intent | 30s |
| `resolve_entities_constraints` | `tool` | `ontology.resolve_term` | prompt, intent | constraints, needs_clarification | orch:Constraint, orch:Entity | 30s |
| `ambiguity_gate` | `router` | — | needs_clarification | needs_clarification | orch:AmbiguitySet | 30s |
| `ask_clarification` | `rule` | — | needs_clarification | needs_clarification, response | orch:Request | 30s |
| `plan_select` | `router` | — | intent, constraints | plan | orch:PlanTemplate, orch:PlanStep | 30s |
| `plan_policy_check` | `rule` | — | plan, user_role | steps_denied | orch:Tool | 30s |
| `limit_plan_record_limitations` | `rule` | — | steps_denied | plan | orch:PlanStep | 30s |
| `dispatch_children` | `fanout` | — | plan, constraints | child_results | orch:Handoff | 30s |
| `collect_join` | `join` | — | child_results | child_results | orch:ChildResult | 30s |
| `verify_children` | `verifier` | — | child_results, constraints | conflict, has_gap | orch:ConstraintEcho | 30s |
| `conflict_or_gap` | `router` | — | conflict, has_gap, replans | conflict | orch:Conflict | 30s |
| `surface_conflict` | `rule` | — | child_results | response | orch:Conflict | 30s |
| `replan` | `llm` | — | has_gap, replans | plan, replans | orch:PlanStep | 30s |
| `synthesize` | `llm` | — | child_results, intent | response | orch:Artifact | 30s |
| `final_verify` | `verifier` | — | response, child_results | verified | orch:Constraint | 30s |
| `repair_once` | `rule` | — | verified, repair_count | response, repair_count | orch:Artifact | 30s |
| `approval_needed` | `router` | — | approval_needed, proposal | approval_needed | orch:ApprovalPolicy | 30s |
| `human_gate` | `human_gate` | — | proposal | proposal | orch:ApprovalPolicy | 30s |
| `respond` | `tool` | — | response | response | orch:Artifact | 30s |
| `audit_close` | `tool` | — | response, constraints | response | orch:ExecutionRecord | 30s |
| `degraded_partial` | `rule` | — | child_results | response | orch:ExecutionRecord | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `intake` | `rejected` | `error` | `not state.schema_ok` |
| `intake` | `authz` | `normal` | `state.schema_ok` |
| `authz` | `denied` | `error` | `not state.policy_ok` |
| `authz` | `session_context_language` | `normal` | `state.policy_ok` |
| `session_context_language` | `intent_classify` | `normal` | unconditional |
| `intent_classify` | `resolve_entities_constraints` | `normal` | unconditional |
| `resolve_entities_constraints` | `ambiguity_gate` | `normal` | unconditional |
| `ambiguity_gate` | `ask_clarification` | `loop` | `state.needs_clarification` |
| `ask_clarification` | `resolve_entities_constraints` | `loop` | unconditional |
| `ambiguity_gate` | `plan_select` | `normal` | `not state.needs_clarification` |
| `plan_select` | `plan_policy_check` | `normal` | unconditional |
| `plan_policy_check` | `limit_plan_record_limitations` | `normal` | `state.steps_denied` |
| `limit_plan_record_limitations` | `dispatch_children` | `normal` | unconditional |
| `plan_policy_check` | `dispatch_children` | `normal` | `not state.steps_denied` |
| `dispatch_children` | `collect_join` | `normal` | unconditional |
| `collect_join` | `verify_children` | `normal` | `state.llm_ok` |
| `collect_join` | `degraded_partial` | `error` | `not state.llm_ok` |
| `verify_children` | `conflict_or_gap` | `normal` | unconditional |
| `conflict_or_gap` | `surface_conflict` | `normal` | `state.conflict` |
| `conflict_or_gap` | `replan` | `loop` | `state.has_gap and state.replans < 2` |
| `replan` | `plan_policy_check` | `loop` | unconditional |
| `conflict_or_gap` | `synthesize` | `normal` | `not state.conflict and not state.has_gap` |
| `surface_conflict` | `synthesize` | `normal` | unconditional |
| `synthesize` | `final_verify` | `normal` | unconditional |
| `final_verify` | `repair_once` | `loop` | `not state.verified and state.repair_count < 1` |
| `repair_once` | `final_verify` | `loop` | unconditional |
| `final_verify` | `needs_human` | `error` | `not state.verified and state.repair_count >= 1` |
| `final_verify` | `approval_needed` | `normal` | `state.verified` |
| `approval_needed` | `human_gate` | `normal` | `state.approval_needed` |
| `approval_needed` | `respond` | `normal` | `not state.approval_needed` |
| `human_gate` | `respond` | `normal` | unconditional |
| `degraded_partial` | `respond` | `normal` | unconditional |
| `respond` | `audit_close` | `normal` | unconditional |
| `audit_close` | `complete` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate` | `Risk & Compliance Officer` | `PT4H` | `escalate_to_executive` |
