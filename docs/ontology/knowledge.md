# Ontology: Knowledge Retrieval Ontology (Domain 9) (`knowledge`)

> **Generated artefact** — single source of truth: `server/ontology/library/knowledge/*.yaml`. Do not edit by hand.

- **Release ID:** `knowledge@2-0a06217e`
- **Content Hash:** `0a06217e07dfd181`
- **Owner:** Compliance & Knowledge Office (Technical: Search & RAG Engineering)
- **Agent:** `knowledge_retrieval`
- **Concepts:** 58 · **Edges:** 12 · **Constraints:** 5 · **Competency Questions:** 12

## Core Concepts
| Concept | Kind | Status | Enum Group | Definition |
|---|---|---|---|---|
| `knowledge:Document` | `class` | `active` | — | Governed knowledge artefact stored in a KnowledgeSpace. |
| `knowledge:Policy` | `class` | `active` | — | Board/executive policy implementing a regulatory directive. |
| `knowledge:Procedure` | `class` | `active` | — | Standard operating procedure (SOP) implementing a Policy. |
| `knowledge:Directive` | `class` | `active` | — | External regulatory directive (e.g. NBE directive, verify numbering). |
| `knowledge:Circular` | `class` | `active` | — | Regulatory or executive circular amendment. |
| `knowledge:Contract` | `class` | `active` | — | Legal agreement or vendor contract. |
| `knowledge:Report` | `class` | `active` | — | Published audit or management report. |
| `knowledge:Form` | `class` | `active` | — | Approved operational form or template. |
| `knowledge:DocumentVersion` | `class` | `active` | — | Immutable version carrying status, effectiveFrom, supersededOn. |
| `knowledge:Draft` | `enum_value` | `active` | `version_status` | Unpublished working draft. |
| `knowledge:InForce` | `enum_value` | `active` | `version_status` | Active authoritative version at asOf. |
| `knowledge:Superseded` | `enum_value` | `active` | `version_status` | Replaced by newer version; historical only. |
| `knowledge:Withdrawn` | `enum_value` | `active` | `version_status` | Formally revoked without replacement. |
| `knowledge:Clause` | `class` | `active` | — | Individual normative clause expressing modality. |
| `knowledge:Obligation` | `enum_value` | `active` | `clause_modality` | Mandatory requirement (maps to credit:Must). |
| `knowledge:Prohibition` | `enum_value` | `active` | `clause_modality` | Forbidden condition (maps to credit:MustNot). |
| `knowledge:Permission` | `enum_value` | `active` | `clause_modality` | Permitted option (maps to credit:May). |
| `knowledge:Recommendation` | `enum_value` | `active` | `clause_modality` | Advisory guidance (maps to credit:Should). |
| `knowledge:Section` | `class` | `active` | — | Structural section inside a DocumentVersion. |
| `knowledge:Chunk` | `class` | `active` | — | Indexed passage belonging to a Section. |
| `knowledge:KnowledgeSpace` | `class` | `active` | — | Access-controlled repository space. |
| `knowledge:AccessPolicy` | `class` | `active` | — | Filter rule applied INSIDE hybrid retrieval queries (never post-filter). |
| `knowledge:ClassificationLevel` | `class` | `active` | — | Document classification tier. |
| `knowledge:Department` | `class` | `active` | — | Owning or consuming bank department. |
| `knowledge:Owner` | `class` | `active` | — | Named document owner accountable for reviews. |
| `knowledge:Language` | `class` | `active` | — | ISO 639 document/query language. |
| `knowledge:Script` | `class` | `active` | — | ISO 15924 script (Ethi / Latn) with Ethiopic variant normalization. |
| `knowledge:Term` | `class` | `active` | — | Controlled banking glossary term. |
| `knowledge:AcronymExpansion` | `class` | `active` | — | Disambiguated expansion of acronyms (LCR, RRN, UETR, NPL, DSCR). |
| `knowledge:AmbiguitySet` | `class` | `active` | — | Acronyms or terms with multiple competing domain expansions. |
| `knowledge:Query` | `class` | `active` | — | Rewritten multilingual search query. |
| `knowledge:AnswerClaim` | `class` | `active` | — | Single factual sentence supported by >= 1 Citation. |
| `knowledge:Citation` | `class` | `active` | — | Resolvable chunk citation with version and page reference. |
| `knowledge:Conflict` | `class` | `active` | — | Detected contradiction between two in-force clauses. |
| `knowledge:ReviewStatus` | `class` | `active` | — | Document review currency status. |
| `knowledge:SourceAuthority` | `class` | `active` | — | Separates OfficialRegulatory from AIInterpretation (never merged). |
| `knowledge:OfficialRegulatory` | `enum_value` | `active` | `source_authority` | Binding official law/directive text. |
| `knowledge:InternalPolicy` | `enum_value` | `active` | `source_authority` | Approved internal bank policy. |
| `knowledge:InternalProcedure` | `enum_value` | `active` | `source_authority` | Approved SOP text. |
| `knowledge:ExternalReference` | `enum_value` | `active` | `source_authority` | External standard or benchmark. |
| `knowledge:AIInterpretation` | `enum_value` | `active` | `source_authority` | Model-generated summary or interpretation (never merged with official text). |
| `knowledge:Answerability` | `class` | `active` | — | Evidence score gate determining answer vs abstain. |
| `knowledge:AnswerWithCitations` | `class` | `active` | — | Verified cited answer payload exported to callers. |
| `knowledge:DocumentVersionRef` | `class` | `active` | — | Version pointer referencing effectiveFrom and status. |
| `knowledge:KnowledgeGap` | `class` | `active` | — | Recorded abstention topic feeding knowledge curation. |
| `knowledge:versionOf` | `object_property` | `active` | — | Links version to parent document. |
| `knowledge:supersedes` | `object_property` | `active` | — | Replaces prior version. |
| `knowledge:amends` | `object_property` | `active` | — | Amends specific clauses of prior version. |
| `knowledge:implements` | `object_property` | `active` | — | Policy satisfying regulatory directive. |
| `knowledge:implementsPolicy` | `object_property` | `active` | — | SOP operationalizing policy. |
| `knowledge:partOf` | `object_property` | `active` | — | Chunk inside section. |
| `knowledge:expresses` | `object_property` | `active` | — | Chunk expressing normative clause. |
| `knowledge:supportedBy` | `object_property` | `active` | — | Claim grounded in chunk. |
| `knowledge:between` | `object_property` | `active` | — | Two clauses in contradiction. |
| `knowledge:inSpace` | `object_property` | `active` | — | Repository space membership. |
| `knowledge:governedBy` | `object_property` | `active` | — | Retrieval access policy. |
| `knowledge:expandsTo` | `object_property` | `active` | — | Acronym expansion link. |
| `knowledge:ambiguousWith` | `object_property` | `active` | — | Competing sense link. |

## Constraints
| ID | Concept | Kind | Severity | Description |
|---|---|---|---|---|
| `KNOW-C01` | `AnswerClaim` | `requires_evidence` | **block** | Every AnswerClaim MUST carry >= 1 resolvable Citation. |
| `KNOW-C02` | `SourceAuthority` | `negative` | **block** | OfficialRegulatory text and AIInterpretation MUST never be merged. |
| `KNOW-C03` | `Clause` | `cross_field` | **block** | Clause modality (Obligation/Prohibition/Permission/Recommendation) must be preserved in answers. |
| `KNOW-C04` | `DocumentVersion` | `enum` | **block** | DocumentVersion.status must be in {Draft, InForce, Superseded, Withdrawn}. |
| `KNOW-C05` | `AccessPolicy` | `dependency` | **block** | Hybrid retrieval MUST apply access filter inside the query (not post-filter). |

## Standards Anchors (Verification Status)
| Concept | Standard | Ref ID | Match Type | Verification | Verified By |
|---|---|---|---|---|---|
| `Directive` | NBE | `NBE-Directive-Numbering-TBD` | `relatedMatch` | **proposed** | — |
| `Language` | ISO639 | `ISO-639-1` | `exactMatch` | **proposed** | — |
| `Script` | ISO15924 | `ISO-15924` | `exactMatch` | **proposed** | — |
| `DocumentVersion` | ISO8601 | `ISO-8601` | `exactMatch` | **proposed** | — |

## Crosswalks
| ID | Source | Target | Relation | Status |
|---|---|---|---|---|
| `CW-KNOW-CREDIT-MODALITY` | `knowledge.clause_modality` | `credit.policy_clause` | `closeMatch` | **approved** |
| `CW-KNOW-LIQ-POLICYREF` | `knowledge.liquidity_clause_ref` | `liquidity.liquidity_policy_ref` | `closeMatch` | **approved** |
| `CW-KNOW-RECON-SOP` | `knowledge.recon_sop_clause` | `recon.recon_sop_clause` | `closeMatch` | **approved** |
| `CW-KNOW-ORCH-CITE` | `knowledge.knowledge_citation_ref` | `orch.knowledge_citation_ref` | `closeMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-INTENT` | `orch.intent` | `knowledge.intent` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-TW` | `orch.time_window_constraint` | `knowledge.time_window_constraint` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-CLASS` | `orch.classification_ceiling` | `knowledge.classification_ceiling` | `exactMatch` | **approved** |
| `CW-ORCH-KNOWLEDGE-CONSTR` | `orch.constraints` | `knowledge.constraints` | `closeMatch` | **approved** |
| `CW-KNOWLEDGE-ORCH-RESULT` | `knowledge.child_result` | `orch.child_result` | `closeMatch` | **approved** |
