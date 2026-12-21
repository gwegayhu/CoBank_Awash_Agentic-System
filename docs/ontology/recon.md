# Ontology: Reconciliation Ontology (Domain 1.1) (`recon`)

> **Generated artefact** — single source of truth: `server/ontology/library/recon/*.yaml`. Do not edit by hand.

- **Release ID:** `recon@2-a867960d`
- **Content Hash:** `a867960da3c0440d`
- **Owner:** Head of Operations & Reconciliation (Technical: Core Banking Integration)
- **Agent:** `reconciliation`
- **Concepts:** 89 · **Edges:** 11 · **Constraints:** 7 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `recon:ReconciliationProfile` | `class` | `active` | — | Configuration profile binding sources, passes, tolerances, and auto-accept rules. |
| `recon:SourceSystem` | `class` | `active` | — | Originating banking rail or ledger feeding a reconciliation batch. |
| `recon:CoreBanking` | `individual` | `active` | — | Core banking ledger (concrete product name e.g. T24 pending SME confirmation). |
| `recon:Switch` | `individual` | `active` | — | National payment switch (concrete name e.g. EthSwitch pending confirmation). |
| `recon:WalletProvider` | `individual` | `active` | — | Mobile money/wallet provider (concrete names pending confirmation). |
| `recon:RTGS` | `individual` | `active` | — | Real-time gross settlement system (concrete name pending confirmation). |
| `recon:NostroStatement` | `individual` | `active` | — | Correspondent bank Nostro statement feed. |
| `recon:ATMPOSSettlement` | `individual` | `active` | — | ATM and POS acquirer settlement file. |
| `recon:GeneralLedger` | `individual` | `active` | — | General ledger sub-ledger balance feed. |
| `recon:SourceRecord` | `class` | `active` | — | Raw transaction or balance line imported from a source system. |
| `recon:LedgerEntry` | `class` | `active` | — | Core banking / GL posting record. |
| `recon:SwitchRecord` | `class` | `active` | — | Payment switch transaction log record. |
| `recon:WalletRecord` | `class` | `active` | — | Wallet provider transaction log record. |
| `recon:SettlementRecord` | `class` | `active` | — | Settlement clearing file record. |
| `recon:StatementLine` | `class` | `active` | — | Nostro or external bank statement line. |
| `recon:Batch` | `class` | `active` | — | Idempotent file or feed ingestion batch tracked by content hash. |
| `recon:ControlTotal` | `class` | `active` | — | Hash, count, and value control totals validated before matching. |
| `recon:NormalisedRecord` | `class` | `active` | — | Canonicalized Decimal, timezone-normalized, and date-typed record. |
| `recon:BlockingKey` | `class` | `active` | — | Date window, amount bucket, and channel grouping key for candidate blocking. |
| `recon:MatchPass` | `class` | `active` | — | Ordered deterministic or fuzzy matching pass (P1..P7). |
| `recon:ExactPass` | `class` | `active` | — | P1 exact key, amount, currency, and value-date pass. |
| `recon:ReferenceFuzzyPass` | `class` | `active` | — | Reference-cleansed fuzzy match within same ReferenceType. |
| `recon:ToleranceBasedPass` | `class` | `active` | — | Match within configured Absolute or BasisPoints tolerance. |
| `recon:FeeAdjustedPass` | `class` | `active` | — | Match accounting for known scheme/interchange fee. |
| `recon:OneToManyPass` | `class` | `active` | — | 1-to-N settlement batch matching pass. |
| `recon:ManyToOnePass` | `class` | `active` | — | N-to-1 consolidated deposit/clearing pass. |
| `recon:ManyToManyPass` | `class` | `active` | — | N-to-M netted clearing group pass. |
| `recon:ReversalPairPass` | `class` | `active` | — | Offsetting reversal pair netting to zero. |
| `recon:MatchGroup` | `class` | `active` | — | Atomic set of matched source records sharing currency or FX rule. |
| `recon:Match` | `class` | `active` | — | Match candidate or accepted pairing with exclusive state enum. |
| `recon:ProposedMatch` | `enum_value` | `active` | `recon_match_state` | Candidate match awaiting checker confirmation (IFRR proposed_match). |
| `recon:AutoMatched` | `enum_value` | `active` | `recon_match_state` | Reversible auto-accepted match under verified pass threshold (IFRR matched_auto). |
| `recon:ConfirmedMatch` | `enum_value` | `active` | `recon_match_state` | Human-confirmed final match (IFRR matched_manual). No Posted transition. |
| `recon:RejectedMatch` | `enum_value` | `active` | `recon_match_state` | Rejected or reversed match candidate. |
| `recon:Break` | `class` | `active` | — | Classified unmatched or discrepant reconciliation item. |
| `recon:TimingDifference` | `class` | `active` | — | Settlement timing lag expected to clear on counterpart value date. |
| `recon:MissingLegLeft` | `class` | `active` | — | Counterpart leg absent on left/core source. |
| `recon:MissingLegRight` | `class` | `active` | — | Counterpart leg absent on right/switch/nostro source. |
| `recon:AmountMismatch` | `class` | `active` | — | Principal amounts differ beyond configured tolerance. |
| `recon:FeeDifference` | `class` | `active` | — | Gross-to-net variance attributable to known fee schedule. |
| `recon:DuplicatePosting` | `class` | `active` | — | Repeated transaction posting detected within same source. |
| `recon:ReversalPending` | `class` | `active` | — | Original leg present with reversal awaiting settlement. |
| `recon:WrongReference` | `class` | `active` | — | Incorrect or corrupted transaction reference preventing exact match. |
| `recon:CurrencyMismatch` | `class` | `active` | — | Legs carry different ISO 4217 currencies without an attached FX rule. |
| `recon:CutoffDifference` | `class` | `active` | — | Rail cut-off boundary split across business dates. |
| `recon:SuspectedSystemFailure` | `class` | `active` | — | Pattern indicating outage or broken batch interface. |
| `recon:UnknownBreak` | `class` | `active` | — | Unclassified discrepancy requiring manual investigation. |
| `recon:Exception` | `class` | `active` | — | Assigned operational investigation ticket created from a Break with SLA. |
| `recon:Resolution` | `class` | `active` | — | Documented resolution outcome closing an exception with evidence. |
| `recon:ProposedJournal` | `class` | `active` | — | Balanced, human-gated journal adjustment proposal (never auto-posted). |
| `recon:Tolerance` | `class` | `active` | — | Configured matching tolerance with kind Absolute or BasisPoints. |
| `recon:Absolute` | `enum_value` | `active` | `tolerance_kind` | Fixed monetary tolerance requiring ISO 4217 currency. |
| `recon:BasisPoints` | `enum_value` | `active` | `tolerance_kind` | Relative tolerance expressed in basis points (1/100 of 1%). |
| `recon:ReferenceType` | `class` | `active` | — | Typed transaction reference namespace preventing cross-type comparisons. |
| `recon:SwitchRRN` | `enum_value` | `active` | `reference_type` | Switch Retrieval Reference Number. |
| `recon:CoreTransactionRef` | `enum_value` | `active` | `reference_type` | Core banking transaction reference. |
| `recon:WalletTransactionId` | `enum_value` | `active` | `reference_type` | Mobile wallet transaction ID. |
| `recon:NarrativeText` | `enum_value` | `active` | `reference_type` | Unstructured narrative text (never directly matched to SwitchRRN). |
| `recon:DateType` | `class` | `active` | — | Semantic role of a transaction date field. |
| `recon:ValueDate` | `enum_value` | `active` | `date_type` | Date funds become available for liquidity/interest. |
| `recon:BookingDate` | `enum_value` | `active` | `date_type` | Date posted in the core accounting ledger. |
| `recon:SettlementDate` | `enum_value` | `active` | `date_type` | Date clearing/settlement finalized on the rail. |
| `recon:SourceTimestamp` | `enum_value` | `active` | `date_type` | Raw event timestamp emitted by the source system. |
| `recon:Debit` | `enum_value` | `active` | `sign_type` | Debit amount sign convention. |
| `recon:Credit` | `enum_value` | `active` | `sign_type` | Credit amount sign convention. |
| `recon:AgeingBucket` | `class` | `active` | — | Break ageing bucket (T+0, T+1..3, T+4..7, >7d). |
| `recon:RootCauseCluster` | `class` | `active` | — | Cluster of breaks sharing a probable systemic root cause. |
| `recon:SystemicIssue` | `class` | `active` | — | Aggregated root cause accounting for significant unmatched value. |
| `recon:RuleChangeRequest` | `class` | `active` | — | Proposed matching rule change derived from >= N distinct resolutions. |
| `recon:SLA` | `class` | `active` | — | Resolution or maker-checker approval turnaround target. |
| `recon:Timeline` | `class` | `active` | — | Chronological trace pinpointing first divergence across sources. |
| `recon:AgedUnmatchedItem` | `class` | `active` | — | Exported summary of an unmatched item past configured ageing days. |
| `recon:ReconSummary` | `class` | `active` | — | Batch-level summary exported to orchestrator and management reporting. |
| `recon:Team` | `class` | `active` | — | Operational team owning an exception. |
| `recon:matchesRecord` | `object_property` | `active` | — | Links a match to >= 2 source records. |
| `recon:usedPass` | `object_property` | `active` | — | Identifies the matching pass that created a match. |
| `recon:concernsRecord` | `object_property` | `active` | — | Links a break to >= 1 source record. |
| `recon:about` | `object_property` | `active` | — | Links an exception ticket to its underlying break. |
| `recon:assignedTo` | `object_property` | `active` | — | Operational owner assigned to resolve an exception. |
| `recon:resolves` | `object_property` | `active` | — | Closes an exception ticket with evidence. |
| `recon:proposedFor` | `object_property` | `active` | — | Links proposed journal to its justifying resolution. |
| `recon:hasReference` | `object_property` | `active` | — | Classifies a record reference namespace. |
| `recon:hasDate` | `object_property` | `active` | — | Classifies date semantics (Value/Booking/Settlement). |
| `recon:fromSource` | `object_property` | `active` | — | Source system supplying a batch. |
| `recon:derivedFrom` | `object_property` | `active` | — | Supporting resolutions behind a rule change proposal. |
| `recon:amount` | `data_property` | `active` | — | Monetary amount with currency. |
| `recon:score` | `data_property` | `active` | — | Match confidence score (0..1). |
| `recon:ruleVersion` | `data_property` | `active` | — | Versioned matching rule identifier. |
| `recon:ageDays` | `data_property` | `active` | — | Calendar days item has remained unmatched. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `RECON-C01` | `Tolerance` | `dependency` | **block** | Absolute Tolerance must declare currency. |
| `RECON-C02` | `Match` | `state_transition` | **block** | Match state is exclusive; NO transition to any Posted state is permitted. |
| `RECON-C03` | `ProposedJournal` | `cross_field` | **block** | ProposedJournal must balance debits and credits. |
| `RECON-C04` | `ProposedJournal` | `requires_evidence` | **block** | ProposedJournal must attach evidence IDs. |
| `RECON-C05` | `Break` | `cardinality` | **block** | A Break must reference at least 1 SourceRecord. |
| `RECON-C06` | `ReferenceType` | `cross_field` | **block** | Comparing references across incompatible ReferenceTypes (e.g. SwitchRRN vs NarrativeText) is blocked. |
| `RECON-C07` | `RuleChangeRequest` | `range_order` | **block** | RuleChangeRequest requires at least configured distinct resolvers (ordered >= threshold). |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `SourceRecord` | BIAN | `BIAN-Reconciliation-Candidate` | `broadMatch` | **proposed** | — |
| `ReferenceType` | ISO20022 | `pacs.008.EndToEndId/TxId` | `closeMatch` | **proposed** | — |
| `Tolerance` | ISO4217 | `ISO-4217` | `exactMatch` | **proposed** | — |
| `DateType` | ISO8601 | `ISO-8601` | `exactMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-KNOW-RECON-SOP` | `knowledge.recon_sop_clause` | `recon.recon_sop_clause` | `closeMatch` | **approved** |
| `CW-ORCH-RECON-INTENT` | `orch.intent` | `recon.intent` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-TW` | `orch.time_window_constraint` | `recon.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-CLASS` | `orch.classification_ceiling` | `recon.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-RECON-CONSTR` | `orch.constraints` | `recon.constraints` | `closeMatch` | **approved** |
| `CW-RECON-ORCH-RESULT` | `recon.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-RECON-LIQ-BREAK-PENDING` | `recon.recon_break_pending` | `liquidity.pending_settlement_item` | `narrowMatch` | **approved** |
| `CW-RECON-ORCH-MATCH` | `recon.recon_match_state` | `orch.recon_match_state` | `exactMatch` | **approved** |
| `CW-RECON-ORCH-SUMMARY` | `recon.recon_summary` | `orch.recon_summary` | `closeMatch` | **approved** |
