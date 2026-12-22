export type OntologyLang = 'en' | 'am' | 'om' | 'ti' | 'so';
export type LabelType = 'pref' | 'alt' | 'hidden';
export type LabelReviewStatus = 'machine_draft' | 'reviewed' | 'approved';
export type ConceptKind =
  | 'class'
  | 'object_property'
  | 'data_property'
  | 'individual'
  | 'enum_value'
  | 'rule';
export type ConceptStatus = 'proposed' | 'active' | 'deprecated' | 'retired';
export type StandardVerification = 'proposed' | 'verified' | 'rejected';
export type ConstraintKind =
  | 'cardinality'
  | 'domain_range'
  | 'enum'
  | 'unit'
  | 'pattern'
  | 'mutual_exclusion'
  | 'requires_evidence'
  | 'state_transition'
  | 'negative'
  | 'dependency'
  | 'range_order'
  | 'cross_field';
export type CrosswalkRelation =
  | 'exactMatch'
  | 'closeMatch'
  | 'broadMatch'
  | 'narrowMatch'
  | 'relatedMatch';
export type CrosswalkStatus = 'proposed' | 'approved' | 'rejected';

export interface OntNamespaceMeta {
  prefix: string;
  agent_id: string;
  title: string;
  base_iri: string;
  owner: string;
  technical_owner: string;
  status: 'draft' | 'active' | 'retired';
  version: number;
  description: string;
}

export interface OntConceptDef {
  local_name: string;
  kind: ConceptKind;
  parent?: string | null;
  status: ConceptStatus;
  valid_from: string;
  valid_to?: string | null;
  replaced_by?: string | null;
  domain?: string | null;
  range?: string | null;
  enum_group?: string | null;
  unit?: string | null;
  scale?: number | null;
  pattern?: string | null;
  definition_en: string;
  source: string;
  not_confused_with?: { concept: string; note: string }[];
  attrs?: Record<string, unknown>;
}

export interface OntEdgeDef {
  subject: string;
  predicate: string;
  object?: string;
  literal?: unknown;
  confidence?: number;
  provenance: string;
}

export interface OntLabelEntry {
  concept: string;
  lang: OntologyLang;
  script: 'Ethi' | 'Latn';
  label_type: LabelType;
  text: string;
  review_status: LabelReviewStatus;
  reviewer?: string | null;
  reviewed_on?: string | null;
}

export interface OntConstraintDef {
  id: string;
  concept: string;
  kind: ConstraintKind;
  spec: Record<string, unknown>;
  severity: 'block' | 'warn';
  message_key: string;
  description: string;
  violating_fixture?: Record<string, unknown>;
}

export interface OntStandardRef {
  concept: string;
  standard:
    | 'BIAN'
    | 'FIBO'
    | 'ISO20022'
    | 'ISO4217'
    | 'ISO639'
    | 'ISO15924'
    | 'ISO8601'
    | 'FATF'
    | 'NBE'
    | 'IFRS9'
    | 'BASEL'
    | 'ITIL'
    | 'OTEL'
    | 'ISO8583'
    | 'PCI_DSS'
    | 'MITRE_ATTACK'
    | 'OCSF'
    | 'SIGMA'
    | 'STIX_TAXII'
    | 'NIST_CSF'
    | 'ISO27001'
    | 'SRE'
    | 'ISO22301';
  ref_id: string;
  standard_version?: string | null;
  match_type: string;
  verification: StandardVerification;
  verified_by?: string | null;
  verified_on?: string | null;
  note?: string;
}

export interface OntInterfaceEntry {
  direction: 'export' | 'import';
  concept: string;
  handoff_field: string;
  counterpart_agent: string;
  required: boolean;
  description: string;
}

export interface OntCompetencyQuestion {
  id: string;
  text: string;
  query_spec: {
    type:
      | 'has_concept'
      | 'not_exists_concept'
      | 'has_individual'
      | 'enum_members'
      | 'has_edge'
      | 'has_constraint'
      | 'has_interface'
      | 'subclasses_of'
      | 'has_label_lang'
      | 'has_standard_ref'
      | 'state_transition_blocks'
      | 'ambiguity_pair';
    concept?: string;
    enum_group?: string;
    predicate?: string;
    object?: string;
    constraint_kind?: ConstraintKind;
    direction?: 'export' | 'import';
    handoff_field?: string;
    lang?: OntologyLang;
    standard?: string;
    from_state?: string;
    to_state?: string;
    pair_with?: string;
    parent?: string;
  };
  expected: {
    ok?: boolean;
    min_count?: number;
    contains?: string[];
    excludes?: string[];
  };
}

export interface OntExampleEval {
  phrase: string;
  lang: OntologyLang;
  expected_concept: string | null;
}

export interface OntCrosswalkEntry {
  id: string;
  source_ns: string;
  source_concept: string;
  source_field: string;
  target_ns: string;
  target_concept: string;
  target_field: string;
  relation: CrosswalkRelation;
  notes?: string;
  transform?: {
    type: 'identity' | 'enum_map' | 'scale' | 'date_format' | 'wrap_object' | 'prefix';
    mapping?: Record<string, string>;
    factor?: number;
    prefix?: string;
  };
  status: CrosswalkStatus;
  approved_by?: string | null;
  approved_on?: string | null;
  test_fixture?: {
    input: unknown;
    expected: unknown;
  };
  edge_fixture?: {
    input: unknown;
    expected?: unknown;
    expect_error?: boolean;
    note?: string;
  };
  unmapped_fixture?: {
    field: string;
    value: unknown;
  };
}

export interface LoadedOntology {
  meta: OntNamespaceMeta;
  release_id: string;
  content_hash: string;
  released_at: string;
  concepts: OntConceptDef[];
  edges: OntEdgeDef[];
  labels: OntLabelEntry[];
  constraints: OntConstraintDef[];
  standards: OntStandardRef[];
  interfaces: OntInterfaceEntry[];
  competency_questions: OntCompetencyQuestion[];
  examples: OntExampleEval[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  gate: 'structural' | 'semantic' | 'language' | 'standards' | 'interface' | 'crosswalk' | 'competency';
  ns: string;
  message: string;
}

export interface OntologyReleaseRecord {
  release_id: string;
  ns: string;
  version: number;
  content_hash: string;
  released_at: string;
  approved_by: string;
  concept_count: number;
  edge_count: number;
  constraint_count: number;
  change_note: string;
}

export interface OntologyStateStore {
  label_reviews: Record<string, { review_status: LabelReviewStatus; reviewer: string; reviewed_on: string }>;
  standard_verifications: Record<
    string,
    { verification: StandardVerification; verified_by: string; verified_on: string; standard_version?: string }
  >;
  crosswalk_approvals: Record<string, { status: CrosswalkStatus; approved_by: string; approved_on: string }>;
  usage_events: {
    event_id: string;
    execution_id: string;
    release_id: string;
    ns: string;
    concept: string;
    use_type: 'resolve' | 'validate' | 'glossary' | 'crosswalk' | 'route' | 'explain' | 'retrieval';
    at: string;
  }[];
  unresolved_terms: {
    ns: string;
    term: string;
    lang: string;
    at: string;
  }[];
  validation_violations: {
    ns: string;
    constraint_id: string;
    severity: 'block' | 'warn';
    at: string;
  }[];
  crosswalk_failures: {
    src_ns: string;
    dst_ns: string;
    field: string;
    reason: string;
    at: string;
  }[];
  release_history: OntologyReleaseRecord[];
}
