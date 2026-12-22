# Ontology: Liquidity Forecasting Ontology (Domain 7) (`liquidity`)

> **Generated artefact** — single source of truth: `server/ontology/library/liquidity/*.yaml`. Do not edit by hand.

- **Release ID:** `liquidity@2-5bd4ff99`
- **Content Hash:** `5bd4ff99b2f7060b`
- **Owner:** Group Treasurer / ALCO (Technical: Treasury Quantitative Analytics)
- **Agent:** `liquidity_forecasting`
- **Concepts:** 64 · **Edges:** 9 · **Constraints:** 6 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `liquidity:Position` | `class` | `active` | — | Point-in-time liquid balance snapshot. |
| `liquidity:CashPosition` | `class` | `active` | — | Physical vault/branch cash. |
| `liquidity:NostroBalance` | `class` | `active` | — | Correspondent bank Nostro balance. |
| `liquidity:CentralBankAccountBalance` | `class` | `active` | — | Reserve/clearing account balance at central bank. |
| `liquidity:CashFlow` | `class` | `active` | — | Dated liquidity inflow or outflow. |
| `liquidity:Inflow` | `class` | `active` | — | Expected positive liquidity flow. |
| `liquidity:Outflow` | `class` | `active` | — | Expected negative liquidity flow. |
| `liquidity:Scheduled` | `enum_value` | `active` | `flow_nature` | Contractual fixed cash flow. |
| `liquidity:Behavioural` | `enum_value` | `active` | `flow_nature` | Modelled behavioural cash flow. |
| `liquidity:OneOff` | `enum_value` | `active` | `flow_nature` | Non-recurring manual or deal flow. |
| `liquidity:CashFlowSource` | `class` | `active` | — | Origin category of a cash flow. |
| `liquidity:MaturingDeposit` | `individual` | `active` | — | Cash flow source: MaturingDeposit. |
| `liquidity:MaturingPlacement` | `individual` | `active` | — | Cash flow source: MaturingPlacement. |
| `liquidity:LoanRepayment` | `individual` | `active` | — | Cash flow source: LoanRepayment. |
| `liquidity:LoanDisbursement` | `individual` | `active` | — | Cash flow source: LoanDisbursement. |
| `liquidity:SettlementFlow` | `individual` | `active` | — | Cash flow source: SettlementFlow. |
| `liquidity:PayDayFlow` | `individual` | `active` | — | Cash flow source: PayDayFlow. |
| `liquidity:TaxPayment` | `individual` | `active` | — | Cash flow source: TaxPayment. |
| `liquidity:CashReplenishment` | `individual` | `active` | — | Cash flow source: CashReplenishment. |
| `liquidity:PendingSettlementItem` | `class` | `active` | — | Expected settlement inflow/outflow imported from recon:Break (never treated as settled). |
| `liquidity:CashFlowKey` | `class` | `active` | — | Deduplication key (sourceId, valueDate, amount). |
| `liquidity:TimeBucket` | `class` | `active` | — | Liquidity gap-ladder bucket (Intraday, T+1..T+7, 30d, 90d). |
| `liquidity:Intraday` | `enum_value` | `active` | `time_bucket` | Hourly intraday settlement bucket. |
| `liquidity:T_plus_1` | `enum_value` | `active` | `time_bucket` | Next business day bucket. |
| `liquidity:D30` | `enum_value` | `active` | `time_bucket` | 30-day LCR-style horizon bucket. |
| `liquidity:D90` | `enum_value` | `active` | `time_bucket` | 90-day structural horizon bucket. |
| `liquidity:Horizon` | `class` | `active` | — | Forecast horizon definition aligned to buckets. |
| `liquidity:ForecastModel` | `class` | `active` | — | Statistical or ML model in the ensemble (ETS, ARIMA, GBDT). |
| `liquidity:ForecastRun` | `class` | `active` | — | Seeded, reproducible forecast run with backtest metrics. |
| `liquidity:BacktestResult` | `class` | `active` | — | Rolling-origin backtest accuracy (MAPE/MASE). |
| `liquidity:PredictionInterval` | `class` | `active` | — | Probabilistic forecast quantile interval (p10 <= p50 <= p90). |
| `liquidity:Limit` | `class` | `active` | — | Typed liquidity limit carrying limitType, source, and effectiveFrom. |
| `liquidity:Regulatory` | `enum_value` | `active` | `liquidity_limit_type` | Statutory regulatory floor (IFRR regulatory_hard). |
| `liquidity:Internal` | `enum_value` | `active` | `liquidity_limit_type` | Board/ALCO approved internal limit (IFRR board_approved). |
| `liquidity:Buffer` | `enum_value` | `active` | `liquidity_limit_type` | Internal early-warning buffer (IFRR internal_buffer). |
| `liquidity:Scenario` | `class` | `active` | — | Versioned immutable stress scenario. |
| `liquidity:DepositRunoff` | `individual` | `active` | — | Stress scenario: DepositRunoff. |
| `liquidity:FundingLineLoss` | `individual` | `active` | — | Stress scenario: FundingLineLoss. |
| `liquidity:SettlementDelay` | `individual` | `active` | — | Stress scenario: SettlementDelay. |
| `liquidity:CorrespondentOutage` | `individual` | `active` | — | Stress scenario: CorrespondentOutage. |
| `liquidity:StressResult` | `class` | `active` | — | Computed impact of a scenario on gap ladder and limits. |
| `liquidity:GapLadder` | `class` | `active` | — | Cumulative net cash ladder across time buckets. |
| `liquidity:SurvivalHorizon` | `class` | `active` | — | Days remaining before breaching regulatory limit under stress. |
| `liquidity:MitigationOption` | `class` | `active` | — | Advisory funding/hedging option with computed cost (no execution). |
| `liquidity:CalendarEvent` | `class` | `active` | — | Gregorian or Ethiopian holiday/payday/tax event. |
| `liquidity:DepositClass` | `class` | `active` | — | Deposit stability classification. |
| `liquidity:Core` | `enum_value` | `active` | `deposit_class` | Stable relationship deposit. |
| `liquidity:Volatile` | `enum_value` | `active` | `deposit_class` | Rate-sensitive or institutional volatile deposit. |
| `liquidity:FeedStatus` | `class` | `active` | — | Tri-state input feed freshness (Fresh, Stale, Unknown — never zero). |
| `liquidity:Fresh` | `enum_value` | `active` | `feed_status` | Feed within max age SLA. |
| `liquidity:Stale` | `enum_value` | `active` | `feed_status` | Feed older than max age SLA; triggers degraded path. |
| `liquidity:Unknown` | `enum_value` | `active` | `feed_status` | Feed unavailable; must NEVER default to zero. |
| `liquidity:WarningSignal` | `class` | `active` | — | Published liquidity.warning signal with breach drivers. |
| `liquidity:ForecastSummary` | `class` | `active` | — | Summary exported to orchestrator and ALCO reporting. |
| `liquidity:Options` | `class` | `active` | — | Recommended mitigation options bundle. |
| `liquidity:fromSource` | `object_property` | `active` | — | Source category. |
| `liquidity:inBucket` | `object_property` | `active` | — | Assigned gap ladder bucket. |
| `liquidity:usesModel` | `object_property` | `active` | — | Model used in ensemble. |
| `liquidity:producesInterval` | `object_property` | `active` | — | Generated p10/p50/p90 interval. |
| `liquidity:appliesTo` | `object_property` | `active` | — | Run stressed by scenario. |
| `liquidity:forScenario` | `object_property` | `active` | — | Scenario producing result. |
| `liquidity:comparedWith` | `object_property` | `active` | — | Limit compared against net ladder. |
| `liquidity:addresses` | `object_property` | `active` | — | Option mitigating warning. |
| `liquidity:influencedBy` | `object_property` | `active` | — | Calendar driver affecting flow. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `LIQ-C01` | `Limit` | `requires_evidence` | **block** | Limit must declare source and effectiveFrom (no hardcoded thresholds). |
| `LIQ-C02` | `PredictionInterval` | `range_order` | **block** | Prediction interval ordering MUST hold: p10 <= p50 <= p90. |
| `LIQ-C03` | `FeedStatus` | `cross_field` | **block** | Missing feed must stay FeedStatus=Unknown and NEVER be encoded as zero. |
| `LIQ-C04` | `Limit` | `enum` | **block** | Limit.limitType must be in {Regulatory, Internal, Buffer}. |
| `LIQ-C05` | `MitigationOption` | `negative` | **block** | MitigationOption is a recommendation; no execution state value allowed. |
| `LIQ-C06` | `ForecastRun` | `requires_evidence` | **block** | Every ForecastRun must record backtest metrics and seed. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Limit` | BASEL | `Basel-LCR-NSFR-Concept` | `broadMatch` | **proposed** | — |
| `Position` | BIAN | `BIAN-PositionKeeping-Candidate` | `broadMatch` | **proposed** | — |
| `CashFlow` | FIBO | `FIBO-Monetary-Temporal-Candidate` | `closeMatch` | **proposed** | — |
| `CalendarEvent` | ISO8601 | `ISO-8601` | `closeMatch` | **proposed** | — |
| `Limit` | NBE | `NBE-Liquidity-Directive-TBD` | `relatedMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-ATM-LIQ-CASH` | `atm.at_risk_cash_list` | `liquidity.at_risk_cash_list` | `closeMatch` | **proposed** |
| `CW-KNOW-LIQ-POLICYREF` | `knowledge.liquidity_clause_ref` | `liquidity.liquidity_policy_ref` | `closeMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-INTENT` | `orch.intent` | `liquidity.intent` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-TW` | `orch.time_window_constraint` | `liquidity.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-CLASS` | `orch.classification_ceiling` | `liquidity.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-LIQUIDITY-CONSTR` | `orch.constraints` | `liquidity.constraints` | `closeMatch` | **approved** |
| `CW-LIQUIDITY-ORCH-RESULT` | `liquidity.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-RECON-LIQ-BREAK-PENDING` | `recon.recon_break_pending` | `liquidity.pending_settlement_item` | `narrowMatch` | **approved** |
| `CW-LIQ-ORCH-LIMIT` | `liquidity.liquidity_limit_type` | `orch.liquidity_limit_type` | `exactMatch` | **approved** |
| `CW-LIQ-ORCH-SUMMARY` | `liquidity.forecast_summary` | `orch.forecast_summary` | `closeMatch` | **approved** |
