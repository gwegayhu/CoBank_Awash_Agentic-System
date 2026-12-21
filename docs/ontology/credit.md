# Ontology: Credit Assessment Ontology (Domain 6) (`credit`)

> **Generated artefact** — single source of truth: `server/ontology/library/credit/*.yaml`. Do not edit by hand.

- **Release ID:** `credit@2-8209d8e9`
- **Content Hash:** `8209d8e954c69b28`
- **Owner:** Chief Credit Officer (Technical: Credit Risk Engineering)
- **Agent:** `credit_assessment`
- **Concepts:** 81 · **Edges:** 13 · **Constraints:** 7 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `credit:Application` | `class` | `active` | — | Submitted credit application package for advisory assessment. |
| `credit:Applicant` | `class` | `active` | — | Borrower entity applying for credit. |
| `credit:IndividualApplicant` | `class` | `active` | — | Retail/individual applicant. |
| `credit:CorporateApplicant` | `class` | `active` | — | Corporate/SME applicant. |
| `credit:GroupMember` | `class` | `active` | — | Connected group borrowing entity. |
| `credit:Facility` | `class` | `active` | — | Requested credit facility (align to bank product catalogue). |
| `credit:TermLoan` | `individual` | `active` | — | Facility type: TermLoan. |
| `credit:Overdraft` | `individual` | `active` | — | Facility type: Overdraft. |
| `credit:TradeFinance` | `individual` | `active` | — | Facility type: TradeFinance. |
| `credit:WorkingCapitalLine` | `individual` | `active` | — | Facility type: WorkingCapitalLine. |
| `credit:FinancialStatement` | `class` | `active` | — | Parsed financial statement from audited or management accounts. |
| `credit:BalanceSheet` | `class` | `active` | — | Assets, liabilities, and equity statement. |
| `credit:IncomeStatement` | `class` | `active` | — | Revenue, cost, and profit statement. |
| `credit:CashFlowStatement` | `class` | `active` | — | Operating, investing, and financing cash flows. |
| `credit:StatementPeriod` | `class` | `active` | — | Accounting period carrying fiscalYearBasis (Gregorian/Ethiopian). |
| `credit:LineItem` | `class` | `active` | — | Raw extracted line item from a financial statement. |
| `credit:MappedLineItem` | `class` | `active` | — | Line item mapped into a standard spreading template. |
| `credit:SpreadingTemplate` | `class` | `active` | — | Standardized financial spreading dictionary. |
| `credit:Unit` | `class` | `active` | — | Scale unit for monetary figures (Units, Thousands, Millions). |
| `credit:Units` | `enum_value` | `active` | `scale_unit` | Exact monetary units. |
| `credit:Thousands` | `enum_value` | `active` | `scale_unit` | Figures expressed in thousands. |
| `credit:Millions` | `enum_value` | `active` | `scale_unit` | Figures expressed in millions. |
| `credit:Currency` | `class` | `active` | — | ISO 4217 currency code. |
| `credit:ValidationCheck` | `class` | `active` | — | Deterministic accounting quality check. |
| `credit:FootingCheck` | `class` | `active` | — | Sum of sub-items equals reported total. |
| `credit:BalanceEquationCheck` | `class` | `active` | — | Assets equals Liabilities + Equity within tolerance. |
| `credit:PeriodContinuityCheck` | `class` | `active` | — | Opening balance equals prior closing balance. |
| `credit:RetainedEarningsRollforwardCheck` | `class` | `active` | — | Retained earnings reconcile across periods. |
| `credit:CashFlowToBalanceCashCheck` | `class` | `active` | — | Net cash flow reconciles to balance sheet cash delta. |
| `credit:Ratio` | `class` | `active` | — | Calculated financial ratio with explicit formula and inputs. |
| `credit:LiquidityRatio` | `class` | `active` | — | Current/quick ratio. |
| `credit:LeverageRatio` | `class` | `active` | — | Debt-to-equity / gearing. |
| `credit:CoverageRatio` | `class` | `active` | — | DSCR and ICR coverage ratios. |
| `credit:ProfitabilityRatio` | `class` | `active` | — | EBITDA / net margin / ROE. |
| `credit:EfficiencyRatio` | `class` | `active` | — | Working capital turnover days. |
| `credit:DSCR` | `individual` | `active` | — | Debt Service Coverage Ratio (cash flow vs principal+interest). |
| `credit:ICR` | `individual` | `active` | — | Interest Coverage Ratio (EBIT vs interest expense only). |
| `credit:Document` | `class` | `active` | — | Supporting document in an application pack. |
| `credit:BankStatementDoc` | `class` | `active` | — | Bank account statement evidence. |
| `credit:TaxCertificate` | `class` | `active` | — | Tax clearance/TIN certificate (confirm fields with credit team). |
| `credit:TradeLicence` | `class` | `active` | — | Commercial trade licence document. |
| `credit:AuditedAccounts` | `class` | `active` | — | Externally audited financial statements. |
| `credit:CollateralDoc` | `class` | `active` | — | Collateral title/valuation document. |
| `credit:IdentityDoc` | `class` | `active` | — | Applicant identity/KYC document. |
| `credit:DocumentRequirement` | `class` | `active` | — | Checklist requirement per facility product. |
| `credit:ConfidenceScore` | `class` | `active` | — | Per-field OCR/extraction confidence score. |
| `credit:PolicyClause` | `class` | `active` | — | Credit policy clause carrying modality (Must/Should/May/MustNot) and version. |
| `credit:Must` | `enum_value` | `active` | `clause_modality` | Mandatory credit policy obligation (from knowledge Obligation). |
| `credit:Should` | `enum_value` | `active` | `clause_modality` | Credit policy recommendation (from knowledge Recommendation). |
| `credit:May` | `enum_value` | `active` | `clause_modality` | Permitted credit policy option (from knowledge Permission). |
| `credit:MustNot` | `enum_value` | `active` | `clause_modality` | Prohibited credit policy condition (from knowledge Prohibition). |
| `credit:PolicyRule` | `class` | `active` | — | Executable rule derived from a PolicyClause. |
| `credit:Deviation` | `class` | `active` | — | Documented variance against a PolicyRule requiring delegated escalation. |
| `credit:Collateral` | `class` | `active` | — | Security pledged against a facility (requires valuationDate, currency, valuer). |
| `credit:Guarantor` | `class` | `active` | — | Third party guaranteeing repayment. |
| `credit:StressScenario` | `class` | `active` | — | Adverse macro/cash-flow scenario testing DSCR and LTV. |
| `credit:RiskRating` | `class` | `active` | — | ADVISORY-only internal credit risk rating (never approves or declines). |
| `credit:CreditMemo` | `class` | `active` | — | Drafted advisory credit memorandum; terminal is memo_ready. |
| `credit:MemoSection` | `class` | `active` | — | Evidence-linked section of a CreditMemo. |
| `credit:DelegationAuthority` | `class` | `active` | — | Approval matrix tier receiving memo_ready output. |
| `credit:RelatedPartyTransaction` | `class` | `active` | — | Transaction with connected/related party requiring disclosure. |
| `credit:CashflowObservation` | `class` | `active` | — | Bank statement credit turnover and counterparty analytics. |
| `credit:FacilityOption` | `class` | `active` | — | Alternative structured option with computed DSCR/LTV. |
| `credit:ExposureSummary` | `class` | `active` | — | Aggregated borrower/group exposure summary. |
| `credit:RatioSet` | `class` | `active` | — | Set of computed ratios attached to CreditMemo. |
| `credit:clause_pass` | `enum_value` | `active` | `clause_verdict` | Policy clause passed. |
| `credit:clause_exception` | `enum_value` | `active` | `clause_verdict` | Policy clause requires exception approval. |
| `credit:clause_fail` | `enum_value` | `active` | `clause_verdict` | Policy clause failed. |
| `credit:forApplicant` | `object_property` | `active` | — | Applicant owning the application. |
| `credit:requests` | `object_property` | `active` | — | Requested credit facility. |
| `credit:hasDocument` | `object_property` | `active` | — | Document supplied in pack. |
| `credit:yieldsStatement` | `object_property` | `active` | — | Statement extracted from document. |
| `credit:hasPeriod` | `object_property` | `active` | — | Accounting period metadata. |
| `credit:hasLineItem` | `object_property` | `active` | — | Raw line item. |
| `credit:mappedTo` | `object_property` | `active` | — | Normalized line item mapping. |
| `credit:computedFrom` | `object_property` | `active` | — | Ratio input lineage. |
| `credit:derivedFrom` | `object_property` | `active` | — | Clause source of rule. |
| `credit:violates` | `object_property` | `active` | — | Rule breached by deviation. |
| `credit:cites` | `object_property` | `active` | — | Clause cited with version and effective date. |
| `credit:includes` | `object_property` | `active` | — | Structured memo section. |
| `credit:securedBy` | `object_property` | `active` | — | Collateral securing facility. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `CREDIT-C01` | `FinancialStatement` | `cross_field` | **block** | All line items in a FinancialStatement must share one Unit and Currency. |
| `CREDIT-C02` | `BalanceEquationCheck` | `cross_field` | **block** | Balance sheet must satisfy Assets = Liabilities + Equity within tolerance. |
| `CREDIT-C03` | `CreditMemo` | `requires_evidence` | **block** | Every CreditMemo claim must carry >= 1 evidence ID. |
| `CREDIT-C04` | `RiskRating` | `negative` | **block** | Credit agent output is ADVISORY ONLY — Approved/Declined decisions are prohibited. |
| `CREDIT-C05` | `Collateral` | `requires_evidence` | **block** | Collateral requires valuationDate. |
| `CREDIT-C06` | `RelatedPartyTransaction` | `dependency` | **block** | Detected RelatedPartyTransaction MUST be disclosed in CreditMemo. |
| `CREDIT-C07` | `PolicyClause` | `enum` | **block** | PolicyClause modality must be in {Must, Should, May, MustNot}. |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Facility` | FIBO | `FIBO-Loan-Facility-Candidate` | `broadMatch` | **proposed** | — |
| `Collateral` | FIBO | `FIBO-SecurityCollateral-Candidate` | `closeMatch` | **proposed** | — |
| `RiskRating` | IFRS9 | `IFRS9-Staging-Concept` | `relatedMatch` | **proposed** | — |
| `Currency` | ISO4217 | `ISO-4217` | `exactMatch` | **proposed** | — |
| `PolicyClause` | NBE | `NBE-Credit-Directive-TBD` | `relatedMatch` | **proposed** | — |
| `Application` | BIAN | `BIAN-CreditAssessment-Candidate` | `broadMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-CREDIT-ORCH-MEMO` | `credit.credit_memo_ref` | `orch.credit_memo_ref` | `closeMatch` | **approved** |
| `CW-CREDIT-ORCH-VERDICT` | `credit.credit_policy_verdict` | `orch.credit_policy_verdict` | `exactMatch` | **approved** |
| `CW-KNOW-CREDIT-MODALITY` | `knowledge.clause_modality` | `credit.policy_clause` | `closeMatch` | **approved** |
| `CW-ORCH-CREDIT-INTENT` | `orch.intent` | `credit.intent` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-TW` | `orch.time_window_constraint` | `credit.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-CLASS` | `orch.classification_ceiling` | `credit.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-CREDIT-CONSTR` | `orch.constraints` | `credit.constraints` | `closeMatch` | **approved** |
| `CW-CREDIT-ORCH-RESULT` | `credit.child_result` | `orch.child_result` | `closeMatch` | **approved** |
