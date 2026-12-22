# Ontology: Scam Intake & Triage Ontology (Domain 11) (`scamintake`)

> **Generated artefact** — single source of truth: `server/ontology/library/scamintake/*.yaml`. Do not edit by hand.

- **Release ID:** `scamintake@2-169c79e4`
- **Content Hash:** `169c79e41e54b853`
- **Owner:** Head of Customer Protection (Technical: Fraud & Scam Engineering)
- **Agent:** `scam_intake`
- **Concepts:** 85 · **Edges:** 10 · **Constraints:** 6 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `scamintake:ScamReport` | `class` | `active` | — | Customer or staff report describing suspected scam activity. |
| `scamintake:ReportText` | `class` | `active` | — | Sanitised untrusted message body isolated before analysis. |
| `scamintake:ReportChannel` | `class` | `active` | — | Intake channel through which a scam report arrived. |
| `scamintake:App` | `individual` | `active` | — | Mobile banking application. |
| `scamintake:USSD` | `individual` | `active` | — | USSD fixed-menu channel (short length limit). |
| `scamintake:SMS` | `individual` | `active` | — | SMS channel. |
| `scamintake:CallCentre` | `individual` | `active` | — | Inbound call centre. |
| `scamintake:Branch` | `individual` | `active` | — | Physical branch counter. |
| `scamintake:AgentOutlet` | `individual` | `active` | — | Banking/mobile-money agent outlet. |
| `scamintake:ChatBot` | `individual` | `active` | — | Automated chat intake channel. |
| `scamintake:ReportState` | `class` | `active` | — | Mandatory closed urgency state of a scam report. |
| `scamintake:FundsMovingNow` | `enum_value` | `active` | `scam_state` | Funds actively leaving account; P1 containment SLA. |
| `scamintake:FundsSentRecently` | `enum_value` | `active` | `scam_state` | Funds already sent within recent recovery window. |
| `scamintake:NoMoneyLost` | `enum_value` | `active` | `scam_state` | Suspicious contact with no monetary transfer yet. |
| `scamintake:CredentialsShared` | `enum_value` | `active` | `scam_state` | OTP/PIN/password compromised; P1 containment SLA. |
| `scamintake:DeviceCompromised` | `enum_value` | `active` | `scam_state` | SIM swap or remote-access malware suspected. |
| `scamintake:Typology` | `class` | `active` | — | Suspected scam pattern (unknown allowed; validate against bank cases). |
| `scamintake:BankImpersonation` | `individual` | `active` | — | Scam typology: BankImpersonation (validate against bank cases). |
| `scamintake:MobileMoneyImpersonation` | `individual` | `active` | — | Scam typology: MobileMoneyImpersonation (validate against bank cases). |
| `scamintake:OTPHarvesting` | `individual` | `active` | — | Scam typology: OTPHarvesting (validate against bank cases). |
| `scamintake:WrongTransferReturn` | `individual` | `active` | — | Scam typology: WrongTransferReturn (validate against bank cases). |
| `scamintake:SIMSwap` | `individual` | `active` | — | Scam typology: SIMSwap (validate against bank cases). |
| `scamintake:FakeAgent` | `individual` | `active` | — | Scam typology: FakeAgent (validate against bank cases). |
| `scamintake:InvestmentScam` | `individual` | `active` | — | Scam typology: InvestmentScam (validate against bank cases). |
| `scamintake:LoanFeeScam` | `individual` | `active` | — | Scam typology: LoanFeeScam (validate against bank cases). |
| `scamintake:JobScam` | `individual` | `active` | — | Scam typology: JobScam (validate against bank cases). |
| `scamintake:RomanceScam` | `individual` | `active` | — | Scam typology: RomanceScam (validate against bank cases). |
| `scamintake:PhishingLink` | `individual` | `active` | — | Scam typology: PhishingLink (validate against bank cases). |
| `scamintake:RemoteAccessApp` | `individual` | `active` | — | Scam typology: RemoteAccessApp (validate against bank cases). |
| `scamintake:FakeApp` | `individual` | `active` | — | Scam typology: FakeApp (validate against bank cases). |
| `scamintake:EmployeeImpersonation` | `individual` | `active` | — | Scam typology: EmployeeImpersonation (validate against bank cases). |
| `scamintake:MuleRecruitment` | `individual` | `active` | — | Scam typology: MuleRecruitment (validate against bank cases). |
| `scamintake:PressureTactic` | `class` | `active` | — | Social-engineering manipulation tactic observed in report. |
| `scamintake:Authority` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: Authority. |
| `scamintake:Urgency` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: Urgency. |
| `scamintake:Fear` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: Fear. |
| `scamintake:Greed` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: Greed. |
| `scamintake:TrustReciprocity` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: TrustReciprocity. |
| `scamintake:Secrecy` | `enum_value` | `active` | `pressure_tactic` | Social-engineering pressure tactic: Secrecy. |
| `scamintake:Indicator` | `class` | `active` | — | Extracted fraud indicator validated by pattern. |
| `scamintake:PhoneNumber` | `class` | `active` | — | Phone number indicator (E.164 / Ethiopian format). |
| `scamintake:URL` | `class` | `active` | — | Suspicious URL or phishing host. |
| `scamintake:AccountNumber` | `class` | `active` | — | Beneficiary/mule account number. |
| `scamintake:WalletId` | `class` | `active` | — | Mobile wallet identifier. |
| `scamintake:SenderId` | `class` | `active` | — | SMS sender header or short code. |
| `scamintake:AppId` | `class` | `active` | — | APK or malicious mobile app ID. |
| `scamintake:ScriptPhrase` | `class` | `active` | — | Repeated scam script snippet. |
| `scamintake:EvidenceItem` | `class` | `active` | — | Supporting artefact submitted by victim or analyst. |
| `scamintake:Screenshot` | `class` | `active` | — | Image screenshot evidence. |
| `scamintake:Transcript` | `class` | `active` | — | Chat or SMS transcript. |
| `scamintake:CallLog` | `class` | `active` | — | Call metadata log. |
| `scamintake:Customer` | `class` | `active` | — | Bank customer record. |
| `scamintake:Victim` | `class` | `active` | — | Customer reporting harm (note: a mule can also be a victim). |
| `scamintake:Payee` | `class` | `active` | — | Destination account/wallet holder. |
| `scamintake:Payment` | `class` | `active` | — | Disputed payment transaction. |
| `scamintake:Case` | `class` | `active` | — | Trackable scam investigation case. |
| `scamintake:Campaign` | `class` | `active` | — | Linked cluster of cases sharing indicators in 24h. |
| `scamintake:PriorityLevel` | `class` | `active` | — | Case priority tier P1..P4. |
| `scamintake:P1` | `enum_value` | `active` | `priority_level` | Case triage priority P1. |
| `scamintake:P2` | `enum_value` | `active` | `priority_level` | Case triage priority P2. |
| `scamintake:P3` | `enum_value` | `active` | `priority_level` | Case triage priority P3. |
| `scamintake:P4` | `enum_value` | `active` | `priority_level` | Case triage priority P4. |
| `scamintake:ContainmentAction` | `class` | `active` | — | Protective action taken or proposed. |
| `scamintake:StepUpPrompt` | `enum_value` | `active` | `containment_action` | Additional customer step-up authentication challenge. |
| `scamintake:CallbackRequest` | `enum_value` | `active` | `containment_action` | Verified outbound call-back request. |
| `scamintake:ChannelFreezeRequest` | `enum_value` | `active` | `containment_action` | Proposed channel freeze (requires authenticated verification). |
| `scamintake:PaymentHold` | `enum_value` | `active` | `containment_action` | Proposed payment hold (requires authenticated verification). |
| `scamintake:VerificationMethod` | `class` | `active` | — | Authenticated verification channel required before holds/freezes. |
| `scamintake:VulnerabilityFlag` | `class` | `active` | — | Flag triggering human call-back support (never restricts access). |
| `scamintake:ApprovedTemplate` | `class` | `active` | — | Native-reviewed customer-facing response template. |
| `scamintake:QuestionTemplate` | `class` | `active` | — | Guided one-question-at-a-time evidence intake question. |
| `scamintake:Language` | `class` | `active` | — | ISO 639 intake language. |
| `scamintake:Script` | `class` | `active` | — | ISO 15924 script (Ethi / Latn) with code-mix detection. |
| `scamintake:Playbook` | `class` | `active` | — | Containment and escalation playbook. |
| `scamintake:Handoff` | `class` | `active` | — | Downstream signal handoff payload via orch:Signal. |
| `scamintake:hasState` | `object_property` | `active` | — | Assigns mandatory urgency state. |
| `scamintake:viaChannel` | `object_property` | `active` | — | Intake channel used. |
| `scamintake:mentionsIndicator` | `object_property` | `active` | — | Extracted fraud indicator. |
| `scamintake:suggestsTypology` | `object_property` | `active` | — | Candidate typology with confidence. |
| `scamintake:usesPressure` | `object_property` | `active` | — | Observed social-engineering tactic. |
| `scamintake:linkedToCase` | `object_property` | `active` | — | Aggregating investigation case. |
| `scamintake:partOfCampaign` | `object_property` | `active` | — | Linked campaign cluster. |
| `scamintake:requiresVerification` | `object_property` | `active` | — | Required auth method before restriction. |
| `scamintake:inLanguage` | `object_property` | `active` | — | Template language. |
| `scamintake:forTypology` | `object_property` | `active` | — | Template typology binding. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `SCAM-C01` | `ReportState` | `dependency` | **block** | FundsMovingNow or CredentialsShared MUST assign PriorityLevel = P1. |
| `SCAM-C02` | `ContainmentAction` | `dependency` | **block** | ChannelFreezeRequest and PaymentHold require an authenticated VerificationMethod. |
| `SCAM-C03` | `ApprovedTemplate` | `negative` | **block** | Outgoing customer messages MUST NEVER request PIN, OTP, Password, or full card number. |
| `SCAM-C04` | `Typology` | `negative` | **block** | Scam intake must never emit a flat "safe" guarantee verdict. |
| `SCAM-C05` | `PhoneNumber` | `pattern` | **block** | Phone indicators must match E.164 or Ethiopian mobile pattern. |
| `SCAM-C06` | `ApprovedTemplate` | `dependency` | **block** | Customer-facing messages must only use approved label review status. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Typology` | FATF | `FATF-Scam-Typologies-Candidate` | `broadMatch` | **proposed** | — |
| `ScamReport` | BIAN | `BIAN-CustomerCase-FraudDetection` | `broadMatch` | **proposed** | — |
| `Language` | ISO639 | `ISO-639-1` | `exactMatch` | **proposed** | — |
| `Script` | ISO15924 | `ISO-15924` | `exactMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-THREAT-SCAM-CRED` | `threat.credential_attack_summary` | `scamintake.credential_attack_summary` | `relatedMatch` | **proposed** |
| `CW-ORCH-SCAMINTAKE-INTENT` | `orch.intent` | `scamintake.intent` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-TW` | `orch.time_window_constraint` | `scamintake.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-CLASS` | `orch.classification_ceiling` | `scamintake.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-SCAMINTAKE-CONSTR` | `orch.constraints` | `scamintake.constraints` | `closeMatch` | **approved** |
| `CW-SCAMINTAKE-ORCH-RESULT` | `scamintake.child_result` | `orch.child_result` | `closeMatch` | **approved** |
| `CW-SCAM-ORCH-SIGNAL` | `scamintake.scam_signal` | `orch.scam_signal` | `relatedMatch` | **proposed** |
| `CW-SCAM-ORCH-STATE` | `scamintake.scam_state` | `orch.scam_state` | `exactMatch` | **approved** |
