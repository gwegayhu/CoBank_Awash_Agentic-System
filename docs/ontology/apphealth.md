# Ontology: Application Health & Performance Ontology (13.1) (`apphealth`)

> **Generated artefact** — single source of truth: `server/ontology/library/apphealth/*.yaml`. Do not edit by hand.

- **Release ID:** `apphealth@1-5b84b97a`
- **Content Hash:** `5b84b97a920ef159`
- **Owner:** Head of Digital Channels & SRE (Technical: Application Observability Team)
- **Agent:** `apphealth`
- **Concepts:** 46 · **Edges:** 8 · **Constraints:** 5 · **Competency Questions:** 6

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `apphealth:Service` | `class` | `active` | — | Digital or core banking application service carrying tier, owner, and RTO. |
| `apphealth:SLI` | `class` | `active` | — | Service Level Indicator (availability, latency, correctness). |
| `apphealth:SLO` | `class` | `active` | — | Service Level Objective declaring objective, window, and SLI. |
| `apphealth:ErrorBudget` | `class` | `active` | — | Allowable failure budget derived from SLO objective and window. |
| `apphealth:BurnRate` | `class` | `active` | — | Rate of error budget consumption across fast and slow windows. |
| `apphealth:GoldenSignal` | `class` | `active` | — | Core observability signal category. |
| `apphealth:Latency` | `enum_value` | `active` | `golden_signal` | Request latency distribution (p50/p95/p99). |
| `apphealth:Traffic` | `enum_value` | `active` | `golden_signal` | Request volume / throughput. |
| `apphealth:Errors` | `enum_value` | `active` | `golden_signal` | Technical error rate (distinct from business declined tx). |
| `apphealth:Saturation` | `enum_value` | `active` | `golden_signal` | Resource utilization pressure. |
| `apphealth:Release` | `class` | `active` | — | Software deployment or configuration change record. |
| `apphealth:ReleaseCorrelation` | `class` | `active` | — | Lookback correlation between Finding and Release with confidence. |
| `apphealth:Trace` | `class` | `active` | — | Distributed OpenTelemetry request trace. |
| `apphealth:Span` | `class` | `active` | — | Individual hop inside a distributed trace. |
| `apphealth:ServiceDependency` | `class` | `active` | — | Upstream/downstream runtime dependency between services. |
| `apphealth:Journey` | `class` | `active` | — | End-to-end customer banking journey. |
| `apphealth:JourneyStep` | `class` | `active` | — | Atomic step inside a customer journey. |
| `apphealth:SyntheticProbe` | `class` | `active` | — | Test-identity synthetic journey check tagged to exclude from fraud engines. |
| `apphealth:Regression` | `class` | `active` | — | Post-release degradation versus baseline. |
| `apphealth:FailureClass` | `class` | `active` | — | Closed enum of application failure classifications. |
| `apphealth:CodeDefect` | `enum_value` | `active` | `app_failure_class` | Application failure class: Code Defect. |
| `apphealth:ConfigError` | `enum_value` | `active` | `app_failure_class` | Application failure class: Config Error. |
| `apphealth:DependencyFailure` | `enum_value` | `active` | `app_failure_class` | Application failure class: Dependency Failure. |
| `apphealth:CapacitySaturation` | `enum_value` | `active` | `app_failure_class` | Application failure class: Capacity Saturation. |
| `apphealth:CertificateOrCredential` | `enum_value` | `active` | `app_failure_class` | Application failure class: Certificate Or Credential. |
| `apphealth:DataIssue` | `enum_value` | `active` | `app_failure_class` | Application failure class: Data Issue. |
| `apphealth:InfrastructureFault` | `enum_value` | `active` | `app_failure_class` | Application failure class: Infrastructure Fault. |
| `apphealth:ExternalPartner` | `enum_value` | `active` | `app_failure_class` | Application failure class: External Partner. |
| `apphealth:Unknown` | `enum_value` | `active` | `app_failure_class` | Application failure class: Unknown. |
| `apphealth:Finding` | `class` | `active` | — | Corroborated application health finding exported to remediation/RCA. |
| `apphealth:Corroboration` | `class` | `active` | — | Evidence record proving >= 2 independent signals (unless hard failure). |
| `apphealth:hasSLO` | `object_property` | `active` | — | Service declares SLO objective. |
| `apphealth:measuredBy` | `object_property` | `active` | — | SLO measured by SLI metric. |
| `apphealth:dependsOn` | `object_property` | `active` | — | Service depends on another Service. |
| `apphealth:comprises` | `object_property` | `active` | — | Journey comprises ordered JourneySteps. |
| `apphealth:servedBy` | `object_property` | `active` | — | JourneyStep served by Service. |
| `apphealth:about` | `object_property` | `active` | — | Finding concerns Service. |
| `apphealth:correlatedWith` | `object_property` | `active` | — | Finding correlated with Release (not proven causation). |
| `apphealth:exercises` | `object_property` | `active` | — | SyntheticProbe exercises Journey using test identity. |
| `apphealth:objective` | `data_property` | `active` | — | SLO objective percentage. |
| `apphealth:windowDays` | `data_property` | `active` | — | Rolling SLO window length. |
| `apphealth:burnRate` | `data_property` | `active` | — | Error budget burn multiplier. |
| `apphealth:errorRate` | `data_property` | `active` | — | Error rate percentage. |
| `apphealth:p95LatencyMs` | `data_property` | `active` | — | p95 latency in milliseconds. |
| `apphealth:throughput` | `data_property` | `active` | — | Requests per minute. |
| `apphealth:coveragePct` | `data_property` | `active` | — | Telemetry coverage percentage. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `APP-C01` | `SLO` | `requires_evidence` | **block** | Every SLO must declare objective, window, and SLI definition. |
| `APP-C02` | `Corroboration` | `dependency` | **block** | Findings above Sev3 require >= 2 independent signals unless hard failure. |
| `APP-C03` | `SyntheticProbe` | `dependency` | **block** | SyntheticProbe must use designated test identity tagged X-Synthetic-Probe. |
| `APP-C04` | `FailureClass` | `enum` | **block** | Failure class must be from the closed enum (Unknown allowed). |
| `APP-C05` | `Service` | `dependency` | **block** | Telemetry coverage gap must emit data_gap_flag instead of reporting healthy. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Trace` | OTEL | `OTel-Tracing-SemConv` | `closeMatch` | **proposed** | — |
| `SLO` | SRE | `SRE-SLI-SLO-ErrorBudget` | `closeMatch` | **proposed** | — |
| `Service` | ISO8583 | `ISO8583-CardAuth-Candidate` | `relatedMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-APP-RCA-ALERT` | `apphealth.alert_group` | `rca.alert_group` | `closeMatch` | **approved** |
| `CW-APP-REM-FINDING` | `apphealth.app_finding` | `remediation.app_finding` | `relatedMatch` | **approved** |
| `CW-ORCH-APP-CHANGE` | `orch.change_event` | `apphealth.change_event` | `relatedMatch` | **proposed** |
