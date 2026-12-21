# Workflow: Knowledge Retrieval With Abstention (Volume 8) (`knowledge.answer_query`)

> **Generated artefact** — single source of truth: `server/workflows/library/knowledge_retrieval/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `knowledge_retrieval`
- **Version:** `2`
- **Ontology Binding:** `knowledge@2`
- **State Schema:** `contracts.KnowledgeState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=40, max_seconds=60, max_tokens=16000, max_cost=CONFIG
- **Terminals:** `answered_or_abstained`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 1 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (knowledge.answer_query v2, ontology: knowledge@2)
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

  receive_query["Receive Query"]
  class receive_query tool
  resolve_access_scope["Resolve Access Scope (Pre-Filter)"]
  class resolve_access_scope rule
  language_glossary_expansion["Language & Glossary Expansion"]
  class language_glossary_expansion rule
  query_rewrite(["✦ Multi-Query Rewrite"])
  class query_rewrite llm
  hybrid_retrieval_fanout[/"Hybrid Retrieval (Filters In Query)"/]
  class hybrid_retrieval_fanout fanout
  rerank["Cross-Encoder Rerank"]
  class rerank tool
  version_in_force_filter["Version InForce Filter"]
  class version_in_force_filter rule
  contradiction_check(["✦ Pairwise Contradiction Check"])
  class contradiction_check llm
  answerable_gate{"Answerability Gate"}
  class answerable_gate router
  abstain_with_guidance["Abstain With Guidance"]
  class abstain_with_guidance rule
  generate_cited_answer(["✦ Generate Cited Answer"])
  class generate_cited_answer llm
  verify_citations_and_permissions[("✓ Verify Citations & Permissions")]
  class verify_citations_and_permissions verifier
  repair["Repair Once"]
  class repair rule
  respond["Respond With Citations"]
  class respond tool
  capture_feedback_gap["Capture Knowledge Gap"]
  class capture_feedback_gap tool

  answered_or_abstained((("answered_or_abstained")))
  class answered_or_abstained terminal

  receive_query --> resolve_access_scope
  resolve_access_scope --> language_glossary_expansion
  language_glossary_expansion --> query_rewrite
  query_rewrite --> hybrid_retrieval_fanout
  hybrid_retrieval_fanout --> rerank
  rerank --> version_in_force_filter
  version_in_force_filter --> contradiction_check
  contradiction_check --> answerable_gate
  answerable_gate -->|"no"| abstain_with_guidance
  answerable_gate -->|"yes"| generate_cited_answer
  generate_cited_answer --> verify_citations_and_permissions
  verify_citations_and_permissions -->|"fail once"| repair
  repair --> verify_citations_and_permissions
  verify_citations_and_permissions -.->|"fail again"| abstain_with_guidance
  verify_citations_and_permissions -->|"pass"| respond
  abstain_with_guidance --> capture_feedback_gap
  respond --> capture_feedback_gap
  capture_feedback_gap --> answered_or_abstained
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `receive_query` | `tool` | — | query | query | knowledge:Query | 30s |
| `resolve_access_scope` | `rule` | — | query | scope | knowledge:ClassificationLevel | 30s |
| `language_glossary_expansion` | `rule` | — | query | expanded | knowledge:AcronymExpansion | 30s |
| `query_rewrite` | `llm` | — | expanded | expanded | knowledge:Query | 30s |
| `hybrid_retrieval_fanout` | `fanout` | — | expanded, scope | chunks | knowledge:Chunk, knowledge:DocumentVersion | 30s |
| `rerank` | `tool` | — | chunks | chunks | knowledge:Chunk | 30s |
| `version_in_force_filter` | `rule` | — | chunks | chunks | knowledge:DocumentVersion | 30s |
| `contradiction_check` | `llm` | — | chunks | answerable | knowledge:Conflict | 30s |
| `answerable_gate` | `router` | — | answerable | answerable | knowledge:Answerability | 30s |
| `abstain_with_guidance` | `rule` | — | query | answer | knowledge:KnowledgeGap | 30s |
| `generate_cited_answer` | `llm` | — | chunks | answer | knowledge:AnswerClaim, knowledge:Citation | 30s |
| `verify_citations_and_permissions` | `verifier` | — | answer, scope | verified | knowledge:AnswerWithCitations | 30s |
| `repair` | `rule` | — | verified, repair_count | answer, repair_count | knowledge:AnswerClaim | 30s |
| `respond` | `tool` | — | answer | answer | knowledge:AnswerWithCitations | 30s |
| `capture_feedback_gap` | `tool` | — | answer | answer | knowledge:KnowledgeGap | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `receive_query` | `resolve_access_scope` | `normal` | unconditional |
| `resolve_access_scope` | `language_glossary_expansion` | `normal` | unconditional |
| `language_glossary_expansion` | `query_rewrite` | `normal` | unconditional |
| `query_rewrite` | `hybrid_retrieval_fanout` | `normal` | unconditional |
| `hybrid_retrieval_fanout` | `rerank` | `normal` | unconditional |
| `rerank` | `version_in_force_filter` | `normal` | unconditional |
| `version_in_force_filter` | `contradiction_check` | `normal` | unconditional |
| `contradiction_check` | `answerable_gate` | `normal` | unconditional |
| `answerable_gate` | `abstain_with_guidance` | `normal` | `not state.answerable` |
| `answerable_gate` | `generate_cited_answer` | `normal` | `state.answerable` |
| `generate_cited_answer` | `verify_citations_and_permissions` | `normal` | unconditional |
| `verify_citations_and_permissions` | `repair` | `loop` | `not state.verified and state.repair_count < 1` |
| `repair` | `verify_citations_and_permissions` | `loop` | unconditional |
| `verify_citations_and_permissions` | `abstain_with_guidance` | `error` | `not state.verified and state.repair_count >= 1` |
| `verify_citations_and_permissions` | `respond` | `normal` | `state.verified` |
| `abstain_with_guidance` | `capture_feedback_gap` | `normal` | unconditional |
| `respond` | `capture_feedback_gap` | `normal` | unconditional |
| `capture_feedback_gap` | `answered_or_abstained` | `normal` | unconditional |
