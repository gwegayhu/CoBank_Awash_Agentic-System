# Workflow: Scam Intake & Triage (Volume 8) (`scamintake.handle_report`)

> **Generated artefact** — single source of truth: `server/workflows/library/scam_intake/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `scam_intake`
- **Version:** `2`
- **Ontology Binding:** `scamintake@2`
- **State Schema:** `contracts.ScamReportState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=40, max_seconds=60, max_tokens=12000, max_cost=CONFIG
- **Terminals:** `report_filed`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (scamintake.handle_report v2, ontology: scamintake@2)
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

  receive_message["Receive Message"]
  class receive_message tool
  sanitise_untrusted_text["Sanitise Untrusted Text"]
  class sanitise_untrusted_text rule
  language_script_detect["Language & Script Detect"]
  class language_script_detect rule
  urgency_classify{"Urgency Classify (Re-ask Rule)"}
  class urgency_classify router
  urgent_containment["Urgent P1 Containment"]
  class urgent_containment tool
  create_p1_case_signal["Create P1 Case & scam.reported"]
  class create_p1_case_signal tool
  guided_evidence_loop(["✦ Guided Evidence Loop"])
  class guided_evidence_loop llm
  evidence_complete_or_max_turns{"Complete or Max Turns"}
  class evidence_complete_or_max_turns router
  extract_validate_fields["Extract & Validate Indicators"]
  class extract_validate_fields rule
  dedupe_link_campaign["Dedupe & Link Campaign"]
  class dedupe_link_campaign tool
  restriction_check{"Restriction Requested Router"}
  class restriction_check router
  verify_identity_authenticated_channel["Verify Identity (Auth Channel)"]
  class verify_identity_authenticated_channel tool
  propose_restriction["Propose Hold / Freeze"]
  class propose_restriction tool
  human_gate_maker_checker[["👤 Maker-Checker Restriction Gate"]]
  class human_gate_maker_checker human_gate
  offer_callback_step_up["Offer Callback / Step-Up"]
  class offer_callback_step_up rule
  reply_from_template["Reply From Approved Template"]
  class reply_from_template tool
  handoff_to_downstream_agents["Handoff Signals Downstream"]
  class handoff_to_downstream_agents tool
  verify_audit[("✓ Verify Negative Guards & Audit")]
  class verify_audit verifier

  report_filed((("report_filed")))
  class report_filed terminal
  needs_human((("needs_human")))
  class needs_human terminal

  receive_message --> sanitise_untrusted_text
  sanitise_untrusted_text --> language_script_detect
  language_script_detect --> urgency_classify
  urgency_classify -->|"urgent P1"| urgent_containment
  urgency_classify -->|"other"| guided_evidence_loop
  urgent_containment --> create_p1_case_signal
  create_p1_case_signal --> guided_evidence_loop
  guided_evidence_loop --> evidence_complete_or_max_turns
  evidence_complete_or_max_turns -->|"no"| guided_evidence_loop
  evidence_complete_or_max_turns -->|"yes"| extract_validate_fields
  extract_validate_fields --> dedupe_link_campaign
  dedupe_link_campaign --> restriction_check
  restriction_check -->|"yes"| verify_identity_authenticated_channel
  restriction_check -->|"no"| reply_from_template
  verify_identity_authenticated_channel -->|"verified"| propose_restriction
  verify_identity_authenticated_channel -->|"not verified"| offer_callback_step_up
  propose_restriction --> human_gate_maker_checker
  human_gate_maker_checker --> reply_from_template
  offer_callback_step_up --> reply_from_template
  reply_from_template --> handoff_to_downstream_agents
  handoff_to_downstream_agents --> verify_audit
  verify_audit --> report_filed
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `receive_message` | `tool` | — | raw_text | raw_text | scamintake:ReportText | 30s |
| `sanitise_untrusted_text` | `rule` | — | raw_text | raw_text | scamintake:ReportText | 30s |
| `language_script_detect` | `rule` | — | raw_text | lang | scamintake:Language, scamintake:Script | 30s |
| `urgency_classify` | `router` | — | raw_text, lang | urgency | scamintake:ReportState | 30s |
| `urgent_containment` | `tool` | — | urgency | reply | scamintake:ContainmentAction, scamintake:PriorityLevel | 30s |
| `create_p1_case_signal` | `tool` | — | urgency | reply | scamintake:Case | 30s |
| `guided_evidence_loop` | `llm` | — | lang, evidence_complete | evidence_complete | scamintake:EvidenceItem | 30s |
| `evidence_complete_or_max_turns` | `router` | — | evidence_complete | evidence_complete | scamintake:EvidenceItem | 30s |
| `extract_validate_fields` | `rule` | — | raw_text | indicators | scamintake:Indicator | 30s |
| `dedupe_link_campaign` | `tool` | — | indicators | indicators | scamintake:Campaign, scamintake:Typology | 30s |
| `restriction_check` | `router` | — | restriction_requested | restriction_requested | scamintake:ContainmentAction | 30s |
| `verify_identity_authenticated_channel` | `tool` | — | restriction_requested | identity_verified | scamintake:VerificationMethod | 30s |
| `propose_restriction` | `tool` | `action.propose_hold` | identity_verified | reply | scamintake:ContainmentAction | 30s |
| `human_gate_maker_checker` | `human_gate` | — | reply | reply | scamintake:ContainmentAction | 30s |
| `offer_callback_step_up` | `rule` | — | identity_verified | reply | scamintake:ContainmentAction | 30s |
| `reply_from_template` | `tool` | — | lang, reply | reply | scamintake:ApprovedTemplate | 30s |
| `handoff_to_downstream_agents` | `tool` | — | indicators | reply | scamintake:Handoff | 30s |
| `verify_audit` | `verifier` | — | reply | verified | scamintake:ScamReport | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `receive_message` | `sanitise_untrusted_text` | `normal` | unconditional |
| `sanitise_untrusted_text` | `language_script_detect` | `normal` | unconditional |
| `language_script_detect` | `urgency_classify` | `normal` | unconditional |
| `urgency_classify` | `urgent_containment` | `normal` | `state.urgency == 'FundsMovingNow' or state.urgency == 'CredentialsShared'` |
| `urgency_classify` | `guided_evidence_loop` | `normal` | `state.urgency != 'FundsMovingNow' and state.urgency != 'CredentialsShared'` |
| `urgent_containment` | `create_p1_case_signal` | `normal` | unconditional |
| `create_p1_case_signal` | `guided_evidence_loop` | `normal` | unconditional |
| `guided_evidence_loop` | `evidence_complete_or_max_turns` | `normal` | unconditional |
| `evidence_complete_or_max_turns` | `guided_evidence_loop` | `loop` | `not state.evidence_complete` |
| `evidence_complete_or_max_turns` | `extract_validate_fields` | `normal` | `state.evidence_complete` |
| `extract_validate_fields` | `dedupe_link_campaign` | `normal` | unconditional |
| `dedupe_link_campaign` | `restriction_check` | `normal` | unconditional |
| `restriction_check` | `verify_identity_authenticated_channel` | `normal` | `state.restriction_requested` |
| `restriction_check` | `reply_from_template` | `normal` | `not state.restriction_requested` |
| `verify_identity_authenticated_channel` | `propose_restriction` | `normal` | `state.identity_verified` |
| `verify_identity_authenticated_channel` | `offer_callback_step_up` | `normal` | `not state.identity_verified` |
| `propose_restriction` | `human_gate_maker_checker` | `normal` | unconditional |
| `human_gate_maker_checker` | `reply_from_template` | `normal` | unconditional |
| `offer_callback_step_up` | `reply_from_template` | `normal` | unconditional |
| `reply_from_template` | `handoff_to_downstream_agents` | `normal` | unconditional |
| `handoff_to_downstream_agents` | `verify_audit` | `normal` | unconditional |
| `verify_audit` | `report_filed` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_maker_checker` | `Fraud Operations Checker` | `PT15M` | `escalate_to_fraud_head` |
