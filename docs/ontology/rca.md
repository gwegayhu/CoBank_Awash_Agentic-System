# Ontology: Incident Correlation & Root-Cause Ontology (12.6) (`rca`)

> **Generated artefact** — single source of truth: `server/ontology/library/rca/*.yaml`. Do not edit by hand.

- **Release ID:** `rca@1-f68ec86d`
- **Content Hash:** `f68ec86d175a3dbb`
- **Owner:** Head of IT Operations & SRE (Technical: AIOps & Observability Engineering)
- **Agent:** `rca`
- **Concepts:** 76 · **Edges:** 10 · **Constraints:** 7 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `rca:Incident` | `class` | `active` | — | Correlated operational incident grouping one or more AlertGroups with impact and lifecycle state. |
| `rca:Problem` | `class` | `active` | — | Recurring root cause pattern linking multiple closed or active incidents. |
| `rca:IncidentState` | `class` | `active` | — | Lifecycle state of an operational incident (Detected -> Triaged -> Mitigating -> Monitoring -> Resolved -> Closed). |
| `rca:Detected` | `enum_value` | `active` | `incident_state` | Incident initially created from ingested AlertGroups. |
| `rca:Triaged` | `enum_value` | `active` | `incident_state` | Incident classified with severity, data quality, and root candidates. |
| `rca:Mitigating` | `enum_value` | `active` | `incident_state` | Recovery actions or directives underway. |
| `rca:Monitoring` | `enum_value` | `active` | `incident_state` | Recovery observed; stability window verification active (mandatory for Sev1/Sev2). |
| `rca:Resolved` | `enum_value` | `active` | `incident_state` | Recovery criteria satisfied across N windows. |
| `rca:Closed` | `enum_value` | `active` | `incident_state` | Verified closure with post-incident review seed recorded. |
| `rca:Severity` | `class` | `active` | — | Operational incident severity tier derived from configured impact rules. |
| `rca:Sev1` | `enum_value` | `active` | `severity` | Critical Tier-0 banking outage or major customer impact. |
| `rca:Sev2` | `enum_value` | `active` | `severity` | High impact degradation requiring Incident Commander acknowledgement. |
| `rca:Sev3` | `enum_value` | `active` | `severity` | Moderate or localized degradation. |
| `rca:Sev4` | `enum_value` | `active` | `severity` | Low-impact or informational operational event. |
| `rca:AlertGroup` | `class` | `active` | — | Deduplicated group of related alerts emitted by an infra, app, or DB agent. |
| `rca:Alert` | `class` | `active` | — | Single raw monitoring alert prior to correlation. |
| `rca:Symptom` | `class` | `active` | — | Observed failure or degradation on an asset; distinct from upstream cause. |
| `rca:RootCandidate` | `class` | `active` | — | Deepest failing upstream node with dependency path >= 1 to observed symptoms. |
| `rca:Hypothesis` | `class` | `active` | — | Ranked causal explanation supported by >= 1 Evidence item. |
| `rca:Evidence` | `class` | `active` | — | Immutable telemetry, log, trace, or change reference supporting a hypothesis. |
| `rca:TimelineEntry` | `class` | `active` | — | Chronological timestamped entry recorded in an incident timeline. |
| `rca:Asset` | `class` | `active` | — | Configuration item monitored in the CMDB dependency graph. |
| `rca:Server` | `class` | `active` | — | CMDB Asset subtype: Server. |
| `rca:VirtualMachine` | `class` | `active` | — | CMDB Asset subtype: Virtual Machine. |
| `rca:Container` | `class` | `active` | — | CMDB Asset subtype: Container. |
| `rca:GPUNode` | `class` | `active` | — | CMDB Asset subtype: GPUNode. |
| `rca:Switch` | `class` | `active` | — | CMDB Asset subtype: Switch. |
| `rca:Router` | `class` | `active` | — | CMDB Asset subtype: Router. |
| `rca:Firewall` | `class` | `active` | — | CMDB Asset subtype: Firewall. |
| `rca:LoadBalancer` | `class` | `active` | — | CMDB Asset subtype: Load Balancer. |
| `rca:Link` | `class` | `active` | — | CMDB Asset subtype: Link. |
| `rca:Storage` | `class` | `active` | — | CMDB Asset subtype: Storage. |
| `rca:DatabaseInstance` | `class` | `active` | — | CMDB Asset subtype: Database Instance. |
| `rca:Application` | `class` | `active` | — | CMDB Asset subtype: Application. |
| `rca:Interface` | `class` | `active` | — | CMDB Asset subtype: Interface. |
| `rca:ATM` | `class` | `active` | — | CMDB Asset subtype: ATM. |
| `rca:POSTerminal` | `class` | `active` | — | CMDB Asset subtype: POSTerminal. |
| `rca:Site` | `class` | `active` | — | CMDB Asset subtype: Site. |
| `rca:DataCentre` | `class` | `active` | — | CMDB Asset subtype: Data Centre. |
| `rca:PowerSystem` | `class` | `active` | — | CMDB Asset subtype: Power System. |
| `rca:BusinessService` | `class` | `active` | — | Banking business service carrying tier, RTO, RPO, and owner attributes. |
| `rca:Dependency` | `class` | `active` | — | Directed topological relationship between assets or services. |
| `rca:runsOn` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: runsOn. |
| `rca:dependsOn` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: dependsOn. |
| `rca:connectedTo` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: connectedTo. |
| `rca:hostedAt` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: hostedAt. |
| `rca:replicatesTo` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: replicatesTo. |
| `rca:routesVia` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: routesVia. |
| `rca:supports` | `enum_value` | `active` | `dependency_kind` | CMDB dependency edge kind: supports. |
| `rca:BlastRadius` | `class` | `active` | — | Potentially affected services, branches, ATMs, and POS terminals derived from graph traversal. |
| `rca:BusinessImpact` | `class` | `active` | — | Measured transaction and value impact with explicit source and method (never LLM-estimated). |
| `rca:ChangeEvent` | `class` | `active` | — | Recent deployment, configuration, or database change correlated within a lookback window. |
| `rca:Ticket` | `class` | `active` | — | ITSM incident ticket synchronized via adapter. |
| `rca:RecoveryCriteria` | `class` | `active` | — | Golden-signal and synthetic check baseline windows required to verify resolution. |
| `rca:PostIncidentSeed` | `class` | `active` | — | Pre-populated post-incident review record emitted on closure. |
| `rca:DataQuality` | `class` | `active` | — | Telemetry coverage percentage, clock-skew check, and partial-data flag. |
| `rca:DirectiveRef` | `class` | `active` | — | Reference to a signed ActionDirective requested from remediation.handle_finding. |
| `rca:groups` | `object_property` | `active` | — | Incident groups one or more AlertGroups. |
| `rca:contains` | `object_property` | `active` | — | AlertGroup contains raw Alerts. |
| `rca:observedOn` | `object_property` | `active` | — | Symptom observed on CMDB Asset. |
| `rca:isUpstreamOf` | `object_property` | `active` | — | RootCandidate has dependency path >= 1 upstream of Symptom. |
| `rca:explains` | `object_property` | `active` | — | Hypothesis explains observed Symptom. |
| `rca:supportedBy` | `object_property` | `active` | — | Hypothesis supported by Evidence item. |
| `rca:impacts` | `object_property` | `active` | — | Incident impacts BusinessService. |
| `rca:correlatedWith` | `object_property` | `active` | — | Incident correlated with ChangeEvent inside lookback window. |
| `rca:hasDirective` | `object_property` | `active` | — | Incident references remediation DirectiveRef. |
| `rca:dependsOnServiceAsset` | `object_property` | `active` | — | BusinessService depends on underlying Asset. |
| `rca:onsetAt` | `data_property` | `active` | — | Timestamp when disruption began (<= detectedAt). |
| `rca:detectedAt` | `data_property` | `active` | — | Timestamp when monitoring detected disruption. |
| `rca:confidence` | `data_property` | `active` | — | Confidence score in [0,1]. |
| `rca:lookbackMinutes` | `data_property` | `active` | — | Correlation lookback window in minutes. |
| `rca:impactedTransactions` | `data_property` | `active` | — | Measured count of impacted transactions. |
| `rca:impactedValue` | `data_property` | `active` | — | Measured value impact (Decimal + ISO 4217 currency). |
| `rca:impactSource` | `data_property` | `active` | — | Source system providing measured business impact. |
| `rca:coveragePct` | `data_property` | `active` | — | Telemetry coverage percentage. |
| `rca:SeverityRule` | `rule` | `active` | — | Deterministic rule mapping tier, customer impact, and duration to Sev1..Sev4. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `RCA-C01` | `RootCandidate` | `cardinality` | **block** | RootCandidate must have a dependency path to >= 1 Symptom asset; otherwise classify as co-occurring. |
| `RCA-C02` | `BusinessImpact` | `requires_evidence` | **block** | BusinessImpact values require an explicit source and method; never LLM-estimated. |
| `RCA-C03` | `Hypothesis` | `cardinality` | **block** | Every Hypothesis requires >= 1 Evidence item. |
| `RCA-C04` | `ChangeEvent` | `requires_evidence` | **block** | Change correlation requires lookback_minutes and stated confidence. |
| `RCA-C05` | `IncidentState` | `state_transition` | **block** | IncidentState enforces Detected->Triaged->Mitigating->Monitoring->Resolved->Closed; no skipping Monitoring. |
| `RCA-C06` | `Incident` | `range_order` | **block** | onset_epoch must be <= detected_epoch for accurate MTTD calculation. |
| `RCA-C07` | `DataQuality` | `dependency` | **block** | Incomplete coverage must mark data_quality=partial. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Incident` | ITIL | `ITIL4-Incident-Management` | `closeMatch` | **proposed** | — |
| `Problem` | ITIL | `ITIL4-Problem-Management` | `closeMatch` | **proposed** | — |
| `Asset` | OTEL | `OTel-Resource-SemConv` | `broadMatch` | **proposed** | — |
| `Incident` | BIAN | `BIAN-Operational-Incident-Candidate` | `relatedMatch` | **proposed** | — |
| `BusinessImpact` | ISO4217 | `ISO-4217` | `exactMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-RCA-ORCH-CASE` | `rca.incident_case` | `orch.incident_case` | `closeMatch` | **approved** |
| `CW-RCA-ORCH-DEGRADED` | `rca.service_degraded_signal` | `orch.service_degraded_signal` | `relatedMatch` | **proposed** |
| `CW-APP-RCA-ALERT` | `apphealth.alert_group` | `rca.alert_group` | `closeMatch` | **approved** |
| `CW-DB-RCA-ALERT` | `dbhealth.alert_group` | `rca.alert_group` | `closeMatch` | **proposed** |
| `CW-RCA-REM-FINDING` | `rca.root_finding` | `remediation.root_finding` | `relatedMatch` | **approved** |
| `CW-ATM-RCA-ALERT` | `atm.alert_group` | `rca.alert_group` | `closeMatch` | **approved** |
| `CW-RCA-ATM-DECLINE` | `rca.host_decline_evidence` | `atm.host_decline_evidence` | `relatedMatch` | **proposed** |
| `CW-ORCH-RCA-CHANGE` | `orch.change_event` | `rca.change_event` | `closeMatch` | **proposed** |
