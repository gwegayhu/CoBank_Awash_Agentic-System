# Workflow: ATM Fleet Intelligence Cycle (12.4) (`atm.fleet_cycle`)

> **Generated artefact** — single source of truth: `server/workflows/library/atm_fleet_cycle/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `atm`
- **Version:** `1`
- **Ontology Binding:** `atm@1`
- **State Schema:** `contracts.AtmFleetState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=35, max_seconds=90, max_tokens=4000, max_cost=CONFIG
- **Terminals:** `cycle_complete`, `needs_human`
- **Forbidden Tools:** `action.execute_*`, `atm.unlock_*`, `atm.dispense_*`, `atm.set_config`
- **Structural Validation:** 0 error(s), 0 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (atm.fleet_cycle v1, ontology: atm@1)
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

  ingest_device_events["Ingest Device Events"]
  class ingest_device_events tool
  sanitise_and_validate["Sanitise & Validate"]
  class sanitise_and_validate rule
  mark_unknown_state["Mark Unknown State (Gap)"]
  class mark_unknown_state rule
  map_vendor_codes["Map Vendor Codes"]
  class map_vendor_codes rule
  unmapped_queue["Unmapped Code Queue"]
  class unmapped_queue tool
  update_device_state["Update Device State"]
  class update_device_state rule
  root_cause_split["Root Cause Split"]
  class root_cause_split rule
  compute_kpis["Compute KPIs"]
  class compute_kpis tool
  predict_failures["Predict Failures"]
  class predict_failures tool
  cash_forecast_handoff["Cash Forecast Handoff (7.3)"]
  class cash_forecast_handoff tool
  tamper_indicator_check["Tamper Indicator Check"]
  class tamper_indicator_check rule
  publish_restricted_signal["Publish Restricted Signal"]
  class publish_restricted_signal tool
  build_ticket_and_dispatch_proposals["Build Ticket & Dispatch Proposals"]
  class build_ticket_and_dispatch_proposals tool
  human_gate_dispatcher[["👤 Human Gate: Dispatcher"]]
  class human_gate_dispatcher human_gate
  track_resolution["Track Resolution"]
  class track_resolution tool
  report_and_ifrr["Report & IFRR"]
  class report_and_ifrr tool
  verify_and_audit[("✓ Verify & Audit")]
  class verify_and_audit verifier

  cycle_complete((("cycle_complete")))
  class cycle_complete terminal
  needs_human((("needs_human")))
  class needs_human terminal

  ingest_device_events --> sanitise_and_validate
  sanitise_and_validate -.->|"feed gap"| mark_unknown_state
  sanitise_and_validate -->|"not state.feed_stale"| map_vendor_codes
  mark_unknown_state --> update_device_state
  map_vendor_codes -->|"unmapped"| unmapped_queue
  map_vendor_codes -->|"not state.missing_items"| update_device_state
  unmapped_queue --> update_device_state
  update_device_state --> root_cause_split
  root_cause_split --> compute_kpis
  compute_kpis --> predict_failures
  predict_failures --> cash_forecast_handoff
  cash_forecast_handoff --> tamper_indicator_check
  tamper_indicator_check -->|"indicator"| publish_restricted_signal
  tamper_indicator_check -->|"not state.tamper_found"| build_ticket_and_dispatch_proposals
  publish_restricted_signal --> build_ticket_and_dispatch_proposals
  build_ticket_and_dispatch_proposals --> human_gate_dispatcher
  human_gate_dispatcher --> track_resolution
  track_resolution --> report_and_ifrr
  report_and_ifrr --> verify_and_audit
  verify_and_audit --> cycle_complete
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `ingest_device_events` | `tool` | — | events | events | atm:DeviceStatusEvent | 30s |
| `sanitise_and_validate` | `rule` | — | events | events | atm:DeviceStatusEvent | 30s |
| `mark_unknown_state` | `rule` | — | events | state_map | atm:DeviceState | 30s |
| `map_vendor_codes` | `rule` | — | events | mapped | atm:VendorCodeMapping, atm:FailureClass | 30s |
| `unmapped_queue` | `tool` | — | mapped | mapped | atm:VendorCodeMapping | 30s |
| `update_device_state` | `rule` | — | mapped | state_map | atm:DeviceState | 30s |
| `root_cause_split` | `rule` | — | state_map | root_split | atm:RootCauseSplit | 30s |
| `compute_kpis` | `tool` | — | root_split | kpis | atm:AvailabilityMeasure | 30s |
| `predict_failures` | `tool` | — | kpis | failure_risks | atm:FailureRisk | 30s |
| `cash_forecast_handoff` | `tool` | — | failure_risks | cash_handoff | atm:CashLevel | 30s |
| `tamper_indicator_check` | `rule` | — | events | tamper_found | atm:TamperIndicator | 30s |
| `publish_restricted_signal` | `tool` | — | tamper_found | tamper_found | atm:TamperIndicator | 30s |
| `build_ticket_and_dispatch_proposals` | `tool` | — | kpis, failure_risks | proposals | atm:ServiceTicket, atm:DispatchProposal | 30s |
| `human_gate_dispatcher` | `human_gate` | — | proposals | proposals | orch:ApprovalPolicy | 30s |
| `track_resolution` | `tool` | — | proposals | proposals | atm:ServiceTicket | 30s |
| `report_and_ifrr` | `tool` | — | kpis | kpis | atm:AvailabilityMeasure | 30s |
| `verify_and_audit` | `verifier` | — | proposals | verified | atm:ATMDevice | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `ingest_device_events` | `sanitise_and_validate` | `normal` | unconditional |
| `sanitise_and_validate` | `mark_unknown_state` | `error` | `state.feed_stale` |
| `sanitise_and_validate` | `map_vendor_codes` | `normal` | `not state.feed_stale` |
| `mark_unknown_state` | `update_device_state` | `normal` | unconditional |
| `map_vendor_codes` | `unmapped_queue` | `normal` | `state.missing_items` |
| `map_vendor_codes` | `update_device_state` | `normal` | `not state.missing_items` |
| `unmapped_queue` | `update_device_state` | `normal` | unconditional |
| `update_device_state` | `root_cause_split` | `normal` | unconditional |
| `root_cause_split` | `compute_kpis` | `normal` | unconditional |
| `compute_kpis` | `predict_failures` | `normal` | unconditional |
| `predict_failures` | `cash_forecast_handoff` | `normal` | unconditional |
| `cash_forecast_handoff` | `tamper_indicator_check` | `normal` | unconditional |
| `tamper_indicator_check` | `publish_restricted_signal` | `normal` | `state.tamper_found` |
| `tamper_indicator_check` | `build_ticket_and_dispatch_proposals` | `normal` | `not state.tamper_found` |
| `publish_restricted_signal` | `build_ticket_and_dispatch_proposals` | `normal` | unconditional |
| `build_ticket_and_dispatch_proposals` | `human_gate_dispatcher` | `normal` | unconditional |
| `human_gate_dispatcher` | `track_resolution` | `normal` | unconditional |
| `track_resolution` | `report_and_ifrr` | `normal` | unconditional |
| `report_and_ifrr` | `verify_and_audit` | `normal` | unconditional |
| `verify_and_audit` | `cycle_complete` | `normal` | unconditional |

## Human Gates & Interrupts
| Node | Role | SLA | On Timeout |
|---|---|---|---|
| `human_gate_dispatcher` | `ATM Field Dispatcher` | `PT30M` | `escalate_to_self_service_ops` |
