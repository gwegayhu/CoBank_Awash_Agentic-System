# Ontology: ATM Fleet Intelligence Ontology (12.4) (`atm`)

> **Generated artefact** — single source of truth: `server/ontology/library/atm/*.yaml`. Do not edit by hand.

- **Release ID:** `atm@1-6813fb82`
- **Content Hash:** `6813fb82bf299305`
- **Owner:** Head of Self-Service Channels (Technical: ATM & Switch Operations Engineering)
- **Agent:** `atm`
- **Concepts:** 70 · **Edges:** 8 · **Constraints:** 6 · **Competency Questions:** 10

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `atm:ATMDevice` | `class` | `active` | — | Self-service cash machine asset managed within the fleet ontology. |
| `atm:ATMModule` | `class` | `active` | — | Hardware or sensor module inside an ATMDevice. |
| `atm:CashDispenser` | `class` | `active` | — | ATM module: Cash Dispenser. |
| `atm:Cassette` | `class` | `active` | — | ATM module: Cassette. |
| `atm:CardReader` | `class` | `active` | — | ATM module: Card Reader. |
| `atm:PinPad` | `class` | `active` | — | ATM module: Pin Pad. |
| `atm:ReceiptPrinter` | `class` | `active` | — | ATM module: Receipt Printer. |
| `atm:DepositModule` | `class` | `active` | — | ATM module: Deposit Module. |
| `atm:DoorSensor` | `class` | `active` | — | ATM module: Door Sensor. |
| `atm:Safe` | `class` | `active` | — | ATM module: Safe. |
| `atm:UPS` | `class` | `active` | — | ATM module: UPS. |
| `atm:NetworkInterface` | `class` | `active` | — | ATM module: Network Interface. |
| `atm:Camera` | `class` | `active` | — | ATM module: Camera. |
| `atm:DeviceStatusEvent` | `class` | `active` | — | Raw telemetry event emitted by an ATM device or monitoring collector. |
| `atm:DeviceState` | `class` | `active` | — | Closed 6-state operational machine; telemetry gaps MUST yield Unknown. |
| `atm:InService` | `enum_value` | `active` | `device_state` | ATM accepting customer transactions normally. |
| `atm:InServiceLimited` | `enum_value` | `active` | `device_state` | ATM serving subset of functions (e.g., balance ok, receipt empty). |
| `atm:OutOfService` | `enum_value` | `active` | `device_state` | ATM reachable but refusing service due to device fault or cash-out. |
| `atm:Offline` | `enum_value` | `active` | `device_state` | ATM unreachable over network. |
| `atm:Maintenance` | `enum_value` | `active` | `device_state` | ATM in scheduled maintenance window excluded from availability denominator. |
| `atm:Unknown` | `enum_value` | `active` | `device_state` | Telemetry feed gap — never assumed OutOfService or PowerLoss without signal. |
| `atm:FailureClass` | `class` | `active` | — | Canonical vendor-neutral ATM failure classification. |
| `atm:CashDispenserFault` | `individual` | `active` | — | Canonical ATM failure class: Cash Dispenser Fault. |
| `atm:CardReaderFault` | `individual` | `active` | — | Canonical ATM failure class: Card Reader Fault. |
| `atm:PinPadFault` | `individual` | `active` | — | Canonical ATM failure class: Pin Pad Fault. |
| `atm:PrinterFault` | `individual` | `active` | — | Canonical ATM failure class: Printer Fault. |
| `atm:NetworkDown` | `individual` | `active` | — | Canonical ATM failure class: Network Down. |
| `atm:HostUnreachable` | `individual` | `active` | — | Canonical ATM failure class: Host Unreachable. |
| `atm:OutOfCash` | `individual` | `active` | — | Canonical ATM failure class: Out Of Cash. |
| `atm:CassetteLow` | `individual` | `active` | — | Canonical ATM failure class: Cassette Low. |
| `atm:PowerLoss` | `individual` | `active` | — | Canonical ATM failure class: Power Loss. |
| `atm:DoorOpenUnscheduled` | `individual` | `active` | — | Canonical ATM failure class: Door Open Unscheduled. |
| `atm:SoftwareHang` | `individual` | `active` | — | Canonical ATM failure class: Software Hang. |
| `atm:HostDeclineSurge` | `individual` | `active` | — | Canonical ATM failure class: Host Decline Surge. |
| `atm:UnknownFault` | `individual` | `active` | — | Canonical ATM failure class: Unknown Fault. |
| `atm:VendorModel` | `class` | `active` | — | Vendor/model catalog entry populated only after SME confirmation. |
| `atm:FirmwareVersion` | `class` | `active` | — | Installed ATM firmware build identifier. |
| `atm:VendorCodeMapping` | `class` | `active` | — | SME-verified mapping from vendor/model/firmware code to canonical FailureClass. |
| `atm:RootCauseSplit` | `class` | `active` | — | Evidence-backed split across power, network, device, host, and decline surge. |
| `atm:AvailabilityMeasure` | `class` | `active` | — | In-service time divided by scheduled service time (maintenance excluded). |
| `atm:ScheduledServiceTime` | `class` | `active` | — | Defined operating window denominator for availability KPI. |
| `atm:ServiceTicket` | `class` | `active` | — | Maintenance ticket proposed for field engineers. |
| `atm:DispatchProposal` | `class` | `active` | — | Batched field-service dispatch route requiring human dispatcher approval. |
| `atm:FieldEngineer` | `class` | `active` | — | Technician assigned to approved dispatch proposals. |
| `atm:SparePart` | `class` | `active` | — | Required replacement part tracked in dispatch proposals. |
| `atm:CashLevel` | `class` | `active` | — | Remaining cash balance with currency, denomination, and cash-out interval. |
| `atm:FailureRisk` | `class` | `active` | — | Predicted module failure risk within a horizon (e.g., 7 days). |
| `atm:TamperIndicator` | `class` | `active` | — | Restricted recommend-only physical or logical tamper signal (never auto-locks device). |
| `atm:DoorOpenUnscheduledInd` | `individual` | `active` | — | Restricted tamper indicator: Door Open Unscheduled Ind. |
| `atm:UnexpectedPeripheralInd` | `individual` | `active` | — | Restricted tamper indicator: Unexpected Peripheral Ind. |
| `atm:AbnormalCommandSequenceInd` | `individual` | `active` | — | Restricted tamper indicator: Abnormal Command Sequence Ind. |
| `atm:CardReaderAnomalyInd` | `individual` | `active` | — | Restricted tamper indicator: Card Reader Anomaly Ind. |
| `atm:Site` | `class` | `active` | — | Physical location hosting one or more ATMs. |
| `atm:Branch` | `class` | `active` | — | Bank branch owning or adjacent to an ATM site. |
| `atm:hasModule` | `object_property` | `active` | — | ATMDevice contains hardware module. |
| `atm:locatedAt` | `object_property` | `active` | — | ATMDevice located at physical Site. |
| `atm:about` | `object_property` | `active` | — | Telemetry event concerns ATMDevice. |
| `atm:mappedTo` | `object_property` | `active` | — | Event mapped via VendorCodeMapping to canonical FailureClass. |
| `atm:forDevice` | `object_property` | `active` | — | ServiceTicket created for ATMDevice. |
| `atm:covers` | `object_property` | `active` | — | DispatchProposal batches one or more ServiceTickets. |
| `atm:predictedFor` | `object_property` | `active` | — | FailureRisk predicted for specific ATMModule. |
| `atm:observedOn` | `object_property` | `active` | — | TamperIndicator observed on ATMDevice (restricted). |
| `atm:availabilityPct` | `data_property` | `active` | — | Availability percentage (in-service / scheduled). |
| `atm:mtbfHours` | `data_property` | `active` | — | Mean time between failures. |
| `atm:mttrHours` | `data_property` | `active` | — | Mean time to repair. |
| `atm:cashAmount` | `data_property` | `active` | — | Remaining cassette cash amount (ISO 4217). |
| `atm:predictedFailureWithinHours` | `data_property` | `active` | — | Predicted failure horizon. |
| `atm:firmwareVersion` | `data_property` | `active` | — | Installed firmware version. |
| `atm:unmappedCodeRate` | `data_property` | `active` | — | Fraction of events with unmapped vendor codes. |
| `atm:AvailabilityFormulaRule` | `rule` | `active` | — | Availability = in-service time / scheduled service time excluding approved maintenance windows. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `ATM-C01` | `DeviceState` | `dependency` | **block** | A telemetry gap MUST yield DeviceState = Unknown, never OutOfService or PowerLoss. |
| `ATM-C02` | `VendorCodeMapping` | `requires_evidence` | **block** | Every mapped vendor code requires verified_by SME attribution. |
| `ATM-C03` | `ATMDevice` | `negative` | **block** | P-ATM-01: Remote ATM commands may never change cash, config, or security settings. |
| `ATM-C04` | `TamperIndicator` | `dependency` | **block** | TamperIndicator handling is recommend-only and restricted; never auto-locks device. |
| `ATM-C05` | `CashLevel` | `unit` | **block** | CashLevel amounts must carry a valid ISO 4217 currency code. |
| `ATM-C06` | `DispatchProposal` | `dependency` | **block** | DispatchProposal requires human dispatcher approval before external field notification. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `FailureClass` | ISO8583 | `ISO8583-ResponseCodes-Candidate` | `broadMatch` | **proposed** | — |
| `TamperIndicator` | PCI_DSS | `PCI-PTS-Tamper-Candidate` | `relatedMatch` | **proposed** | — |
| `CashLevel` | ISO4217 | `ISO-4217` | `exactMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-ATM-LIQ-CASH` | `atm.at_risk_cash_list` | `liquidity.at_risk_cash_list` | `closeMatch` | **proposed** |
| `CW-ATM-THREAT-TAMPER` | `atm.tamper_signal` | `threat.tamper_signal` | `relatedMatch` | **proposed** |
| `CW-ATM-RCA-ALERT` | `atm.alert_group` | `rca.alert_group` | `closeMatch` | **approved** |
| `CW-RCA-ATM-DECLINE` | `rca.host_decline_evidence` | `atm.host_decline_evidence` | `relatedMatch` | **proposed** |
