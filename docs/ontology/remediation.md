# Ontology: Remediation & Runbook Ontology (13.9 — Shared) (`remediation`)

> **Generated artefact** — single source of truth: `server/ontology/library/remediation/*.yaml`. Do not edit by hand.

- **Release ID:** `remediation@1-89e5fa7b`
- **Content Hash:** `89e5fa7b9ceaa304`
- **Owner:** Head of Platform Engineering & Change (Technical: Execution Service Team)
- **Agent:** `remediation`
- **Concepts:** 46 · **Edges:** 7 · **Constraints:** 5 · **Competency Questions:** 6

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `remediation:Runbook` | `class` | `active` | — | Signed, approved, versioned YAML Runbook-as-Code procedure. |
| `remediation:RunbookStep` | `class` | `active` | — | Individual step within a signed Runbook. |
| `remediation:DiagnosticStep` | `class` | `active` | — | Read-only diagnostic runbook step. |
| `remediation:GuidanceStep` | `class` | `active` | — | Manual human analyst guidance step. |
| `remediation:ActionStep` | `class` | `active` | — | State-changing action step requiring grant or maker-checker. |
| `remediation:RiskClass` | `class` | `active` | — | Closed risk class enum R0..R3. |
| `remediation:R0` | `enum_value` | `active` | `risk_class` | Read-only diagnostic or safe check. |
| `remediation:R1` | `enum_value` | `active` | `risk_class` | Low-risk reversible pre-approved action (grant-gated). |
| `remediation:R2` | `enum_value` | `active` | `risk_class` | Medium-risk change requiring maker-checker approval. |
| `remediation:R3` | `enum_value` | `active` | `risk_class` | High-risk change requiring CAB reference; manual execution only. |
| `remediation:Category` | `class` | `active` | — | Closed remediation domain category (Security MUST be Manual per P-SEC-01). |
| `remediation:Infrastructure` | `enum_value` | `active` | `rem_category` | Server/storage/DC infrastructure remediation. |
| `remediation:Application` | `enum_value` | `active` | `rem_category` | Application/container/API remediation. |
| `remediation:Database` | `enum_value` | `active` | `rem_category` | Database diagnostic/remediation (read-only P-DB-01). |
| `remediation:Network` | `enum_value` | `active` | `rem_category` | Network/link remediation. |
| `remediation:AtmPos` | `enum_value` | `active` | `rem_category` | ATM/POS allow-listed remediation (P-ATM-01). |
| `remediation:Security` | `enum_value` | `active` | `rem_category` | Cyber/security finding — strictly Manual only (P-SEC-01). |
| `remediation:ExecutionMode` | `class` | `active` | — | Allowed execution mode for a Directive. |
| `remediation:Manual` | `enum_value` | `active` | `exec_mode` | Human executes all steps manually. |
| `remediation:Assisted` | `enum_value` | `active` | `exec_mode` | Guided steps with pre-filled parameters; human triggers. |
| `remediation:AutomatedPreapproved` | `enum_value` | `active` | `exec_mode` | R0/R1 automated via Execution Service under matching AutomationGrant. |
| `remediation:AutomationGrant` | `class` | `active` | — | Scoped, expiring, rate-limited grant authorizing R0/R1 automation. |
| `remediation:Directive` | `class` | `active` | — | Signed ActionDirective instantiated from a Runbook for a Finding. |
| `remediation:Precondition` | `class` | `active` | — | Check that must pass before execution starts. |
| `remediation:Verification` | `class` | `active` | — | Post-execution verification proving desired outcome. |
| `remediation:Rollback` | `class` | `active` | — | Reversal procedure if verification fails. |
| `remediation:BlastRadius` | `class` | `active` | — | Maximum scope limit for a Directive. |
| `remediation:Approval` | `class` | `active` | — | Maker-checker approval from a distinct role. |
| `remediation:ExecutionRun` | `class` | `active` | — | Recorded Execution Service run (MOCK adapter in preview). |
| `remediation:ChangeFreezeCalendar` | `class` | `active` | — | Active freeze windows blocking non-emergency automated execution. |
| `remediation:Ticket` | `class` | `active` | — | Change/ITSM reference. |
| `remediation:Effectiveness` | `class` | `active` | — | Runbook success, rollback, and MTTR learning metrics. |
| `remediation:PolicyDecision` | `class` | `active` | — | Deterministic policy engine verdict (P-SEC-01, P-RB-01..04, P-DB-01, P-ATM-01). |
| `remediation:Trigger` | `class` | `active` | — | Ontology-bound runbook trigger rule. |
| `remediation:appliesTo` | `object_property` | `active` | — | Runbook matches Trigger bound to finding classes. |
| `remediation:hasStep` | `object_property` | `active` | — | Runbook contains ordered RunbookSteps. |
| `remediation:instantiates` | `object_property` | `active` | — | Directive instantiates signed Runbook. |
| `remediation:requiresApproval` | `object_property` | `active` | — | R2 Directive requires maker-checker Approval. |
| `remediation:permits` | `object_property` | `active` | — | AutomationGrant permits R0/R1 execution of Runbook. |
| `remediation:executes` | `object_property` | `active` | — | ExecutionRun runs Directive via Execution Service. |
| `remediation:verifiedBy` | `object_property` | `active` | — | ExecutionRun outcome checked by Verification. |
| `remediation:riskClass` | `data_property` | `active` | — | Highest risk class of any step (R0..R3). |
| `remediation:maxBlastRadius` | `data_property` | `active` | — | Maximum target CIs permitted per run. |
| `remediation:maxRunsPerHour` | `data_property` | `active` | — | Hourly rate cap per grant. |
| `remediation:signatureValid` | `data_property` | `active` | — | HMAC-SHA256 signature verification status. |
| `remediation:reviewDue` | `data_property` | `active` | — | Next mandatory human review date. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `REM-C01` | `Category` | `dependency` | **block** | P-SEC-01: If Category = Security then ExecutionMode MUST be Manual. |
| `REM-C02` | `Runbook` | `dependency` | **block** | AutomatedPreapproved requires valid signature and current review. |
| `REM-C03` | `Approval` | `dependency` | **block** | R2 directives require approved maker-checker Approval from a distinct role. |
| `REM-C04` | `ChangeFreezeCalendar` | `dependency` | **block** | Non-emergency AutomatedPreapproved execution is blocked during change freeze. |
| `REM-C05` | `Directive` | `negative` | **block** | Agents may select signed runbooks only; free-form shell commands are invalid. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Directive` | ITIL | `ITIL4-Change-Enablement-Candidate` | `relatedMatch` | **proposed** | — |
| `Category` | ISO27001 | `ISO27001-ChangeMgmt-Candidate` | `relatedMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-RCA-REM-FINDING` | `rca.root_finding` | `remediation.root_finding` | `relatedMatch` | **approved** |
| `CW-APP-REM-FINDING` | `apphealth.app_finding` | `remediation.app_finding` | `relatedMatch` | **approved** |
| `CW-DB-REM-FINDING` | `dbhealth.db_finding` | `remediation.db_finding` | `relatedMatch` | **approved** |
| `CW-REM-ORCH-RESULT` | `remediation.execution_result` | `orch.execution_result` | `exactMatch` | **approved** |
