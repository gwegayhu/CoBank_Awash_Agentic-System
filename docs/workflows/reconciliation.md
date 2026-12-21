# Workflow: Reconciliation Batch Pipeline (Volume 8) (`recon.run_batch`)

> **Generated artefact** — single source of truth: `server/workflows/library/reconciliation/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `reconciliation`
- **Version:** `2`
- **Ontology Binding:** `recon@2`
- **State Schema:** `contracts.ReconBatchState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=50, max_seconds=180, max_tokens=20000, max_cost=CONFIG
- **Terminals:** `report_ready`, `quarantined`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (recon.run_batch v2, ontology: recon@2)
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

  ingest_validate["Ingest & Control Totals"]
  class ingest_validate tool
  normalise["Normalise Decimal & DateType"]
  class normalise rule
  dedupe_within_source["Dedupe Within Source"]
  class dedupe_within_source rule
  block_candidates["Block Candidate Pairs"]
  class block_candidates rule
  match_pass_loop["Match Passes P1..P7"]
  class match_pass_loop rule
  auto_accept_policy["Auto-Accept Policy Gate"]
  class auto_accept_policy rule
  classify_unmatched["Classify Unmatched Breaks"]
  class classify_unmatched rule
  explain_breaks(["✦ Explain Breaks (LLM)"])
  class explain_breaks llm
  template_explanations["Template Explanations (Fallback)"]
  class template_explanations rule
  create_exceptions["Create Exceptions & SLA"]
  class create_exceptions tool
  propose_journals["Propose Balanced Journals"]
  class propose_journals tool
  proposals_exist{"Proposals Exist Router"}
  class proposals_exist router
  human_gate_maker_checker[["👤 Maker-Checker (recon_checker)"]]
  class human_gate_maker_checker human_gate
  report["Compose Batch Report"]
  class report rule
  verify[("✓ Verify Sums, Counts & Ontology")]
  class verify verifier
  repair["Repair Once"]
  class repair rule
  publish_signals_audit["Publish Signals & Audit"]
  class publish_signals_audit tool

  report_ready((("report_ready")))
  class report_ready terminal
  quarantined((("quarantined")))
  class quarantined terminal
  needs_human((("needs_human")))
  class needs_human terminal

  ingest_validate -.->|"bad control totals"| quarantined
  ingest_validate -->|"state.control_totals_ok"| normalise
  normalise --> dedupe_within_source
  dedupe_within_source --> block_candidates
  block_candidates --> match_pass_loop
  match_pass_loop -->|"next pass"| match_pass_loop
  match_pass_loop -->|"not state.pass_remaining"| auto_accept_policy
  auto_accept_policy --> classify_unmatched
  classify_unmatched -->|"state.llm_ok"| explain_breaks
  classify_unmatched -.->|"llm unavailable"| template_explanations
  explain_breaks --> create_exceptions
  template_explanations --> create_exceptions
  create_exceptions --> propose_journals
  propose_journals --> proposals_exist
  proposals_exist -->|"yes"| human_gate_maker_checker
  proposals_exist -->|"no"| report
  human_gate_maker_checker --> report
  report --> verify
  verify -->|"fail once"| repair
  repair --> verify
  verify -.->|"fail again"| needs_human
  verify -->|"pass"| publish_signals_audit
  publish_signals_audit --> report_ready
  explain_breaks -.->|"on_error"| template_explanations
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `ingest_validate` | `tool` | — | — | control_totals_ok | recon:ControlTotal | 30s |
| `normalise` | `rule` | — | control_totals_ok | normalised | recon:NormalisedRecord, recon:ReferenceType, recon:DateType | 30s |
| `dedupe_within_source` | `rule` | — | normalised | normalised | recon:DuplicatePosting | 30s |
| `block_candidates` | `rule` | — | normalised | candidates | recon:BlockingKey | 30s |
| `match_pass_loop` | `rule` | — | candidates, pass_remaining | candidates, pass_remaining | recon:MatchPass | 30s |
| `auto_accept_policy` | `rule` | — | candidates | candidates | recon:AutoMatched | 30s |
| `classify_unmatched` | `rule` | — | candidates | breaks | recon:Break | 30s |
| `explain_breaks` | `llm` | — | breaks | report | recon:Timeline, recon:Resolution | 30s |
| `template_explanations` | `rule` | — | breaks | report | recon:Timeline | 30s |
| `create_exceptions` | `tool` | — | breaks | report | recon:Exception | 30s |
| `propose_journals` | `tool` | `action.propose_journal` | report | proposals_exist | recon:ProposedJournal | 30s |
| `proposals_exist` | `router` | — | proposals_exist | proposals_exist | recon:ProposedJournal | 30s |
| `human_gate_maker_checker` | `human_gate` | — | proposals_exist | proposals_exist | recon:ConfirmedMatch | 30s |
| `report` | `rule` | — | report | report | recon:ReconSummary | 30s |
| `verify` | `verifier` | — | report | verified | recon:ControlTotal | 30s |
| `repair` | `rule` | — | verified, repair_count | report, repair_count | recon:ReconSummary | 30s |
| `publish_signals_audit` | `tool` | — | report | report | recon:AgedUnmatchedItem | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `ingest_validate` | `quarantined` | `error` | `not state.control_totals_ok` |
| `ingest_validate` | `normalise` | `normal` | `state.control_totals_ok` |
| `normalise` | `dedupe_within_source` | `normal` | unconditional |
| `dedupe_within_source` | `block_candidates` | `normal` | unconditional |
| `block_candidates` | `match_pass_loop` | `normal` | unconditional |
| `match_pass_loop` | `match_pass_loop` | `loop` | `state.pass_remaining` |
| `match_pass_loop` | `auto_accept_policy` | `normal` | `not state.pass_remaining` |
| `auto_accept_policy` | `classify_unmatched` | `normal` | unconditional |
| `classify_unmatched` | `explain_breaks` | `normal` | `state.llm_ok` |
| `classify_unmatched` | `template_explanations` | `error` | `not state.llm_ok` |
| `explain_breaks` | `create_exceptions` | `normal` | unconditional |
| `template_explanations` | `create_exceptions` | `normal` | unconditional |
| `create_exceptions` | `propose_journals` | `normal` | unconditional |
| `propose_journals` | `proposals_exist` | `normal` | unconditional |
| `proposals_exist` | `human_gate_maker_checker` | `normal` | `state.proposals_exist` |
| `proposals_exist` | `report` | `normal` | `not state.proposals_exist` |
| `human_gate_maker_checker` | `report` | `normal` | unconditional |
| `report` | `verify` | `normal` | unconditional |
| `verify` | `repair` | `loop` | `not state.verified and state.repair_count < 1` |
| `repair` | `verify` | `loop` | unconditional |
| `verify` | `needs_human` | `error` | `not state.verified and state.repair_count >= 1` |
| `verify` | `publish_signals_audit` | `normal` | `state.verified` |
| `publish_signals_audit` | `report_ready` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_maker_checker` | `recon_checker` | `PT8H` | `escalate_to_head_of_ops` |
