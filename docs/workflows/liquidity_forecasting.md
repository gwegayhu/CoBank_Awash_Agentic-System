# Workflow: Liquidity Forecasting Cycle (Volume 8) (`liquidity.forecast_cycle`)

> **Generated artefact** — single source of truth: `server/workflows/library/liquidity_forecasting/workflow.yaml`. Do not edit by hand.

- **Agent ID:** `liquidity_forecasting`
- **Version:** `2`
- **Ontology Binding:** `liquidity@2`
- **State Schema:** `contracts.LiquidityState`
- **Checkpoint Mode:** `postgres` (Postgres DDL ready; dev runtime persists checkpoints to `data/workflow-checkpoints.json`)
- **Budgets:** max_steps=50, max_seconds=120, max_tokens=18000, max_cost=CONFIG
- **Terminals:** `forecast_published`, `needs_human`
- **Forbidden Tools:** `action.execute_*`
- **Structural Validation:** 0 error(s), 1 warning(s)

## Diagram (Mermaid)
```mermaid
flowchart TD
  %% Generated from workflow.yaml (liquidity.forecast_cycle v2, ontology: liquidity@2)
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

  trigger_schedule_or_signal["Trigger (Schedule or Signal)"]
  class trigger_schedule_or_signal rule
  check_feed_freshness["Check Feed Freshness (Tri-State)"]
  class check_feed_freshness rule
  degraded_deterministic_path["Degraded Deterministic Path"]
  class degraded_deterministic_path rule
  gather_inputs_fanout[/"Gather Inputs Fan-Out"/]
  class gather_inputs_fanout fanout
  dedupe_cash_flows["Dedupe Cash Flows"]
  class dedupe_cash_flows rule
  calendar_features["Gregorian & Ethiopian Calendar"]
  class calendar_features rule
  model_ensemble_fanout[/"Model Ensemble (ETS/ARIMA/GBDT)"/]
  class model_ensemble_fanout fanout
  backtest_select_ensemble["Backtest & Select Ensemble"]
  class backtest_select_ensemble rule
  prediction_intervals["Compute P10 / P50 / P90"]
  class prediction_intervals rule
  gap_ladder["Compute Gap Ladder (calc.*)"]
  class gap_ladder tool
  stress_scenarios_fanout[/"Stress Scenarios Fan-Out"/]
  class stress_scenarios_fanout fanout
  limit_comparison["Typed Limit Comparison"]
  class limit_comparison rule
  breach_probability{"Breach Probability Check"}
  class breach_probability router
  generate_options_with_cost(["✦ Generate Mitigation Options"])
  class generate_options_with_cost llm
  publish_liquidity_warning_signal["Publish liquidity.warning"]
  class publish_liquidity_warning_signal tool
  compose_report["Compose Forecast Report"]
  class compose_report rule
  verify[("✓ Verify Ordering & Ontology")]
  class verify verifier
  repair["Repair Once"]
  class repair rule
  publish_audit["Publish Audit & Forecast"]
  class publish_audit tool

  forecast_published((("forecast_published")))
  class forecast_published terminal
  needs_human((("needs_human")))
  class needs_human terminal

  trigger_schedule_or_signal --> check_feed_freshness
  check_feed_freshness -.->|"stale critical feed"| degraded_deterministic_path
  check_feed_freshness -->|"ok"| gather_inputs_fanout
  gather_inputs_fanout --> dedupe_cash_flows
  dedupe_cash_flows --> calendar_features
  calendar_features --> model_ensemble_fanout
  model_ensemble_fanout --> backtest_select_ensemble
  backtest_select_ensemble --> prediction_intervals
  prediction_intervals --> gap_ladder
  gap_ladder --> stress_scenarios_fanout
  stress_scenarios_fanout --> limit_comparison
  limit_comparison --> breach_probability
  breach_probability -->|"yes"| generate_options_with_cost
  breach_probability -->|"no"| compose_report
  generate_options_with_cost --> publish_liquidity_warning_signal
  publish_liquidity_warning_signal --> compose_report
  degraded_deterministic_path --> compose_report
  compose_report --> verify
  verify -->|"fail once"| repair
  repair --> verify
  verify -.->|"fail again"| needs_human
  verify -->|"pass"| publish_audit
  publish_audit --> forecast_published
```

## Nodes
| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |
|---|---|---|---|---|---|---|
| `trigger_schedule_or_signal` | `rule` | — | — | feed_stale | liquidity:ForecastRun | 30s |
| `check_feed_freshness` | `rule` | — | feed_stale | feed_stale | liquidity:FeedStatus | 30s |
| `degraded_deterministic_path` | `rule` | — | feed_stale | report | liquidity:ForecastSummary | 30s |
| `gather_inputs_fanout` | `fanout` | — | feed_stale | inputs | liquidity:Position, liquidity:CashFlow | 30s |
| `dedupe_cash_flows` | `rule` | — | inputs | flows | liquidity:CashFlowKey | 30s |
| `calendar_features` | `rule` | — | flows | flows | liquidity:CalendarEvent | 30s |
| `model_ensemble_fanout` | `fanout` | — | flows | forecast | liquidity:ForecastRun | 30s |
| `backtest_select_ensemble` | `rule` | — | forecast | forecast | liquidity:BacktestResult | 30s |
| `prediction_intervals` | `rule` | — | forecast | intervals | liquidity:PredictionInterval | 30s |
| `gap_ladder` | `tool` | `calc.liquidity_gap_ladder` | intervals | ladder | liquidity:GapLadder | 30s |
| `stress_scenarios_fanout` | `fanout` | — | ladder | stress | liquidity:StressResult | 30s |
| `limit_comparison` | `rule` | — | stress | stress | liquidity:Limit | 30s |
| `breach_probability` | `router` | — | stress | prob_above_threshold | liquidity:SurvivalHorizon | 30s |
| `generate_options_with_cost` | `llm` | — | stress | options | liquidity:MitigationOption | 30s |
| `publish_liquidity_warning_signal` | `tool` | — | options | report | liquidity:WarningSignal | 30s |
| `compose_report` | `rule` | — | options, stress | report | liquidity:ForecastSummary | 30s |
| `verify` | `verifier` | — | report | verified | liquidity:PredictionInterval | 30s |
| `repair` | `rule` | — | verified, repair_count | report, repair_count | liquidity:ForecastSummary | 30s |
| `publish_audit` | `tool` | — | report | report | liquidity:ForecastSummary | 30s |

## Edges
| From | To | Kind | Condition |
|---|---|---|---|
| `trigger_schedule_or_signal` | `check_feed_freshness` | `normal` | unconditional |
| `check_feed_freshness` | `degraded_deterministic_path` | `error` | `state.feed_stale` |
| `check_feed_freshness` | `gather_inputs_fanout` | `normal` | `not state.feed_stale` |
| `gather_inputs_fanout` | `dedupe_cash_flows` | `normal` | unconditional |
| `dedupe_cash_flows` | `calendar_features` | `normal` | unconditional |
| `calendar_features` | `model_ensemble_fanout` | `normal` | unconditional |
| `model_ensemble_fanout` | `backtest_select_ensemble` | `normal` | unconditional |
| `backtest_select_ensemble` | `prediction_intervals` | `normal` | unconditional |
| `prediction_intervals` | `gap_ladder` | `normal` | unconditional |
| `gap_ladder` | `stress_scenarios_fanout` | `normal` | unconditional |
| `stress_scenarios_fanout` | `limit_comparison` | `normal` | unconditional |
| `limit_comparison` | `breach_probability` | `normal` | unconditional |
| `breach_probability` | `generate_options_with_cost` | `normal` | `state.prob_above_threshold` |
| `breach_probability` | `compose_report` | `normal` | `not state.prob_above_threshold` |
| `generate_options_with_cost` | `publish_liquidity_warning_signal` | `normal` | unconditional |
| `publish_liquidity_warning_signal` | `compose_report` | `normal` | unconditional |
| `degraded_deterministic_path` | `compose_report` | `normal` | unconditional |
| `compose_report` | `verify` | `normal` | unconditional |
| `verify` | `repair` | `loop` | `not state.verified and state.repair_count < 1` |
| `repair` | `verify` | `loop` | unconditional |
| `verify` | `needs_human` | `error` | `not state.verified and state.repair_count >= 1` |
| `verify` | `publish_audit` | `normal` | `state.verified` |
| `publish_audit` | `forecast_published` | `normal` | unconditional |
