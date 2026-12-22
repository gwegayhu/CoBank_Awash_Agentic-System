# Ontology: Database Health & Performance Ontology (13.5) (`dbhealth`)

> **Generated artefact** — single source of truth: `server/ontology/library/dbhealth/*.yaml`. Do not edit by hand.

- **Release ID:** `dbhealth@1-88ed089a`
- **Content Hash:** `88ed089a01a6c64b`
- **Owner:** Head of Database Administration (Technical: Core Banking DBA Team)
- **Agent:** `dbhealth`
- **Concepts:** 48 · **Edges:** 8 · **Constraints:** 5 · **Competency Questions:** 6

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `dbhealth:DatabaseInstance` | `class` | `active` | — | Monitored database instance accessed exclusively via read-only adapters (P-DB-01). |
| `dbhealth:PrimaryInstance` | `class` | `active` | — | Read/write primary database instance. |
| `dbhealth:ReplicaInstance` | `class` | `active` | — | Standby/DR replica replicating from a primary. |
| `dbhealth:Engine` | `class` | `active` | — | Database engine type (individuals added after bank confirmation). |
| `dbhealth:Oracle` | `individual` | `active` | — | Candidate database engine (PROPOSED): Oracle. |
| `dbhealth:PostgreSQL` | `individual` | `active` | — | Candidate database engine (PROPOSED): PostgreSQL. |
| `dbhealth:SQLServer` | `individual` | `active` | — | Candidate database engine (PROPOSED): SQLServer. |
| `dbhealth:MySQL` | `individual` | `active` | — | Candidate database engine (PROPOSED): MySQL. |
| `dbhealth:Session` | `class` | `active` | — | Active database session. |
| `dbhealth:WaitEvent` | `class` | `active` | — | Canonical vendor-neutral database wait event classification. |
| `dbhealth:IOWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: IOWait. |
| `dbhealth:LockWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: Lock Wait. |
| `dbhealth:CPUWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: CPUWait. |
| `dbhealth:NetworkWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: Network Wait. |
| `dbhealth:CommitWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: Commit Wait. |
| `dbhealth:OtherWait` | `enum_value` | `active` | `wait_event_class` | Canonical DB wait-event class: Other Wait. |
| `dbhealth:Lock` | `class` | `active` | — | Row/table/object lock held by a session. |
| `dbhealth:BlockingChain` | `class` | `active` | — | Tree of blocked sessions traceable to a root blocker. |
| `dbhealth:Query` | `class` | `active` | — | Masked SQL fingerprint (literals stripped before any prompt). |
| `dbhealth:Plan` | `class` | `active` | — | Execution plan hash/summary. |
| `dbhealth:PlanRegression` | `class` | `active` | — | Query latency/plan regression compared to baseline. |
| `dbhealth:StorageObject` | `class` | `active` | — | Tablespace, datafile, or filesystem backing a database. |
| `dbhealth:CapacityForecast` | `class` | `active` | — | Storage exhaustion forecast carrying p50/p90 interval and window. |
| `dbhealth:Backup` | `class` | `active` | — | Database backup record (full, incremental, log). |
| `dbhealth:RestoreTest` | `class` | `active` | — | Executed restore verification proving a Backup is recoverable. |
| `dbhealth:ReplicationLink` | `class` | `active` | — | Transport/apply stream from PrimaryInstance to ReplicaInstance. |
| `dbhealth:LagMeasure` | `class` | `active` | — | Measured replication lag with explicit source and unit compared to RPO. |
| `dbhealth:ConnectionPool` | `class` | `active` | — | Application DB connection pool saturation telemetry. |
| `dbhealth:DeadlockEvent` | `class` | `active` | — | Detected mutual blocking deadlock event. |
| `dbhealth:Finding` | `class` | `active` | — | Database health finding exported to remediation/RCA. |
| `dbhealth:DiagnosticCommand` | `class` | `active` | — | Allow-listed R0 read-only diagnostic command (no agent-generated SQL). |
| `dbhealth:RPO` | `class` | `active` | — | Recovery Point Objective target. |
| `dbhealth:RTO` | `class` | `active` | — | Recovery Time Objective target. |
| `dbhealth:AdapterQuery` | `class` | `active` | — | Allow-listed read-only adapter query registered in the DB catalog. |
| `dbhealth:replicates` | `object_property` | `active` | — | ReplicaInstance replicates PrimaryInstance. |
| `dbhealth:blockedBy` | `object_property` | `active` | — | Waiting session blocked by holding session. |
| `dbhealth:hasRoot` | `object_property` | `active` | — | BlockingChain identifies root blocker session. |
| `dbhealth:executedBy` | `object_property` | `active` | — | Query fingerprint executed by Session. |
| `dbhealth:affects` | `object_property` | `active` | — | PlanRegression affects fingerprinted Query. |
| `dbhealth:ofDatabase` | `object_property` | `active` | — | Backup protects DatabaseInstance. |
| `dbhealth:validates` | `object_property` | `active` | — | RestoreTest proves recoverability of Backup. |
| `dbhealth:about` | `object_property` | `active` | — | Finding concerns DatabaseInstance. |
| `dbhealth:lagSeconds` | `data_property` | `active` | — | Replication lag in seconds. |
| `dbhealth:usedPct` | `data_property` | `active` | — | Storage utilization percentage. |
| `dbhealth:daysToExhaustion` | `data_property` | `active` | — | Projected days to storage exhaustion (P50). |
| `dbhealth:queryLatencyMs` | `data_property` | `active` | — | Observed query latency. |
| `dbhealth:poolUsedPct` | `data_property` | `active` | — | Connection pool usage percentage. |
| `dbhealth:backupAgeHours` | `data_property` | `active` | — | Hours since last completed backup. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `DB-C01` | `AdapterQuery` | `negative` | **block** | P-DB-01: Only allow-listed read statements may run; zero DDL/DML/session-kill SQL. |
| `DB-C02` | `Query` | `negative` | **block** | SQL fingerprints must mask literal account numbers/strings before any prompt. |
| `DB-C03` | `Backup` | `dependency` | **block** | Backup status=proven strictly requires a passing RestoreTest within configured period. |
| `DB-C04` | `WaitEvent` | `enum` | **block** | WaitEvent canonical class must belong to wait_event_class enum. |
| `DB-C05` | `CapacityForecast` | `range_order` | **block** | Storage exhaustion forecast must satisfy p10_days <= p50_days <= p90_days. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Query` | OTEL | `OTel-Database-SemConv` | `closeMatch` | **proposed** | — |
| `RPO` | ISO22301 | `ISO22301-Recovery-Objectives` | `relatedMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-DB-RCA-ALERT` | `dbhealth.alert_group` | `rca.alert_group` | `closeMatch` | **proposed** |
| `CW-DB-REM-FINDING` | `dbhealth.db_finding` | `remediation.db_finding` | `relatedMatch` | **approved** |
| `CW-ORCH-DB-BATCH` | `orch.batch_window` | `dbhealth.batch_window` | `relatedMatch` | **proposed** |
