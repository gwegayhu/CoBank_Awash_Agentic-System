# Workflow: Predict At-Risk Breaks Before Cut-Off (`recon.predict_at_risk`)

> **Generated artefact** — single source of truth: `server/workflows/library/reconciliation_predict_at_risk/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `reconciliation`
- **Version:** `2`
- **Ontology Binding:** `recon@2`
- **State Schema:** `contracts.ReconBatchState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=20, max_seconds=90, max_tokens=10000, max_cost=CONFIG
- **Terminals:** `proposal_ready`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (recon.predict_at_risk v2, ontology: recon@2)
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

  load_history["Load Resolved Break History"]
  class load_history tool
  analyse["Predict At-Risk Breaks Before Cut-Off"]
  class analyse rule
  verify[("✓ Verify Proposals & Holdout Metrics")]
  class verify verifier
  human_gate[["👤 Maker-Checker Review"]]
  class human_gate human_gate

  proposal_ready((("proposal_ready")))
  class proposal_ready terminal
  needs_human((("needs_human")))
  class needs_human terminal

  load_history --> analyse
  analyse --> verify
  verify -->|"state.verified"| human_gate
  verify -.->|"not state.verified"| needs_human
  human_gate --> proposal_ready
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `load_history` | `tool` | — | input_ready | input_ready | recon:Resolution | 30s |
| `analyse` | `rule` | — | input_ready | proposal | recon:AgedUnmatchedItem | 30s |
| `verify` | `verifier` | — | proposal | verified | recon:AgedUnmatchedItem | 30s |
| `human_gate` | `human_gate` | — | proposal | proposal | recon:AgedUnmatchedItem | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `load_history` | `analyse` | `normal` | unconditional |
| `analyse` | `verify` | `normal` | unconditional |
| `verify` | `human_gate` | `normal` | `state.verified` |
| `verify` | `needs_human` | `error` | `not state.verified` |
| `human_gate` | `proposal_ready` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate` | `recon_checker` | `P2D` | `escalate_to_head_of_ops` |
