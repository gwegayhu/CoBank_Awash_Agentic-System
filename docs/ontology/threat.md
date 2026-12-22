# Ontology: Threat Detection & Triage Ontology (12.9 — RESTRICTED) (`threat`)

> **Generated artefact** — single source of truth: `server/ontology/library/threat/*.yaml`. Do not edit by hand.

- **Release ID:** `threat@1-b98c3087`
- **Content Hash:** `b98c3087d1603651`
- **Owner:** Chief Information Security Officer (SOC) (Technical: SOC Detection Engineering)
- **Agent:** `threat`
- **Concepts:** 61 · **Edges:** 9 · **Constraints:** 6 · **Competency Questions:** 8

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `threat:SecurityEvent` | `class` | `active` | — | Normalized OCSF-aligned security event (PROPOSED; restricted classification). |
| `threat:Entity` | `class` | `active` | — | Tracked security principal or infrastructure entity. |
| `threat:UserAccount` | `class` | `active` | — | Security Entity subtype: User Account. |
| `threat:ServiceAccount` | `class` | `active` | — | Security Entity subtype: Service Account. |
| `threat:Host` | `class` | `active` | — | Security Entity subtype: Host. |
| `threat:IPAddress` | `class` | `active` | — | Security Entity subtype: IPAddress. |
| `threat:Domain` | `class` | `active` | — | Security Entity subtype: Domain. |
| `threat:Application` | `class` | `active` | — | Security Entity subtype: Application. |
| `threat:DatabaseAccount` | `class` | `active` | — | Security Entity subtype: Database Account. |
| `threat:DetectionRule` | `class` | `active` | — | Versioned detection rule with tests, owner, review date, and ATT&CK mapping. |
| `threat:Detection` | `class` | `active` | — | Alert match produced by a DetectionRule or UEBA baseline. |
| `threat:EntityBaseline` | `class` | `active` | — | Behavioral UEBA baseline per entity. |
| `threat:RiskScore` | `class` | `active` | — | Decayed, capped additive entity risk score. |
| `threat:Incident` | `class` | `active` | — | Restricted security incident aggregating >= 1 evidence-backed Detection. |
| `threat:AttackTactic` | `class` | `active` | — | MITRE ATT&CK tactic candidate (SME verification required). |
| `threat:AttackTechnique` | `class` | `active` | — | MITRE ATT&CK technique candidate loaded from verified mapping table. |
| `threat:T1110_003` | `individual` | `active` | — | PROPOSED ATT&CK technique candidate: Password Spraying. |
| `threat:T1071_001` | `individual` | `active` | — | PROPOSED ATT&CK technique candidate: Application Layer Protocol. |
| `threat:T1005` | `individual` | `active` | — | PROPOSED ATT&CK technique candidate: Data from Local System. |
| `threat:T1190` | `individual` | `active` | — | PROPOSED ATT&CK technique candidate: Exploit Public-Facing Application. |
| `threat:KillChainStage` | `class` | `active` | — | Estimated attack kill-chain stage. |
| `threat:Indicator` | `class` | `active` | — | Threat indicator carrying type, value, source, TLP, and reliability. |
| `threat:ThreatIntelSource` | `class` | `active` | — | External or internal threat intelligence feed. |
| `threat:AssetCriticality` | `class` | `active` | — | CMDB asset criticality band Tier1..Tier4. |
| `threat:Tier1` | `enum_value` | `active` | `asset_criticality` | Crown-jewel banking system (highest criticality). |
| `threat:Tier2` | `enum_value` | `active` | `asset_criticality` | Important business system. |
| `threat:Tier3` | `enum_value` | `active` | `asset_criticality` | Supporting internal system. |
| `threat:Tier4` | `enum_value` | `active` | `asset_criticality` | Sandbox or low-impact system. |
| `threat:Confidence` | `class` | `active` | — | Evidence strength rating (distinct from Severity impact). |
| `threat:Severity` | `class` | `active` | — | Impact severity of a security incident. |
| `threat:AnalystDecision` | `class` | `active` | — | Mandatory human SOC analyst disposition for high/critical incidents. |
| `threat:TruePositive` | `enum_value` | `active` | `analyst_decision` | Confirmed malicious activity. |
| `threat:FalsePositive` | `enum_value` | `active` | `analyst_decision` | Benign noise triggered incorrectly. |
| `threat:BenignTruePositive` | `enum_value` | `active` | `analyst_decision` | Real matching behavior confirmed as authorized/expected. |
| `threat:NeedsMoreInformation` | `enum_value` | `active` | `analyst_decision` | Awaiting additional analyst evidence. |
| `threat:Escalated` | `enum_value` | `active` | `analyst_decision` | Escalated to senior SOC / CISO / Compliance. |
| `threat:ContainmentOption` | `class` | `active` | — | Manual-only containment option menu entry (executionMode MUST be analystManual per P-SEC-01). |
| `threat:BlockIndicator` | `individual` | `active` | — | Manual analyst containment option: Block Indicator (P-SEC-01). |
| `threat:IsolateHost` | `individual` | `active` | — | Manual analyst containment option: Isolate Host (P-SEC-01). |
| `threat:DisableAccount` | `individual` | `active` | — | Manual analyst containment option: Disable Account (P-SEC-01). |
| `threat:RevokeSession` | `individual` | `active` | — | Manual analyst containment option: Revoke Session (P-SEC-01). |
| `threat:RotateCredential` | `individual` | `active` | — | Manual analyst containment option: Rotate Credential (P-SEC-01). |
| `threat:RestrictNetworkSegment` | `individual` | `active` | — | Manual analyst containment option: Restrict Network Segment (P-SEC-01). |
| `threat:EvidencePreservationItem` | `class` | `active` | — | Forensic log/hash preservation step. |
| `threat:ResponseSLA` | `class` | `active` | — | SOC acknowledgement and containment time SLA. |
| `threat:RedactionRecord` | `class` | `active` | — | Proof that secrets/tokens/PII were redacted prior to any LLM call. |
| `threat:PageEvent` | `class` | `active` | — | Out-of-band SOC paging notification (SMS/voice). |
| `threat:firedBy` | `object_property` | `active` | — | Detection fired by versioned DetectionRule. |
| `threat:about` | `object_property` | `active` | — | Detection concerns tracked Entity. |
| `threat:mapsTo` | `object_property` | `active` | — | Detection maps to verified ATT&CK technique (or unmapped). |
| `threat:forEntity` | `object_property` | `active` | — | RiskScore calculated for Entity. |
| `threat:aggregates` | `object_property` | `active` | — | Incident aggregates >= 1 Detection. |
| `threat:affects` | `object_property` | `active` | — | Incident affects Entity. |
| `threat:hasContainmentOption` | `object_property` | `active` | — | Incident exposes manual-only ContainmentOptions. |
| `threat:matchedOn` | `object_property` | `active` | — | Indicator matched internal Entity. |
| `threat:decidedBy` | `object_property` | `active` | — | Incident closed by human AnalystDecision. |
| `threat:riskValue` | `data_property` | `active` | — | Decayed risk score value. |
| `threat:riskDecayHalfLifeHours` | `data_property` | `active` | — | Risk decay half-life in hours. |
| `threat:tlp` | `data_property` | `active` | — | Traffic Light Protocol sharing label (RED/AMBER/GREEN/CLEAR). |
| `threat:ackSeconds` | `data_property` | `active` | — | Time to acknowledge in seconds. |
| `threat:containSeconds` | `data_property` | `active` | — | Time to analyst-executed containment in seconds. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `THR-C01` | `ContainmentOption` | `dependency` | **block** | P-SEC-01: ContainmentOption.executionMode MUST equal analystManual. |
| `THR-C02` | `Incident` | `cardinality` | **block** | Every Incident requires >= 1 Detection with evidence; never LLM text alone. |
| `THR-C03` | `RedactionRecord` | `dependency` | **block** | Raw events containing secrets or PII may not enter prompts without a RedactionRecord. |
| `THR-C04` | `AnalystDecision` | `dependency` | **block** | High and critical incidents cannot be auto-closed; AnalystDecision required. |
| `THR-C05` | `Indicator` | `dependency` | **block** | External Indicator sharing requires human approval respecting TLP. |
| `THR-C06` | `Incident` | `unit` | **block** | All threat data MUST carry classification = restricted. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `AttackTechnique` | MITRE_ATTACK | `ATT&CK-Enterprise-Candidate` | `closeMatch` | **proposed** | — |
| `SecurityEvent` | OCSF | `OCSF-Event-Schema-Candidate` | `broadMatch` | **proposed** | — |
| `DetectionRule` | SIGMA | `Sigma-Rule-Format-Candidate` | `relatedMatch` | **proposed** | — |
| `Indicator` | STIX_TAXII | `STIX-2.1-IOC-Candidate` | `broadMatch` | **proposed** | — |
| `Incident` | NIST_CSF | `NIST-CSF-2.0-DE.AE` | `relatedMatch` | **proposed** | — |
| `ContainmentOption` | ISO27001 | `ISO27001-Incident-Control-Candidate` | `relatedMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-ATM-THREAT-TAMPER` | `atm.tamper_signal` | `threat.tamper_signal` | `relatedMatch` | **proposed** |
| `CW-THREAT-SCAM-CRED` | `threat.credential_attack_summary` | `scamintake.credential_attack_summary` | `relatedMatch` | **proposed** |
| `CW-THREAT-ORCH-CARD` | `threat.threat_incident_card` | `orch.threat_incident_card` | `relatedMatch` | **proposed** |
