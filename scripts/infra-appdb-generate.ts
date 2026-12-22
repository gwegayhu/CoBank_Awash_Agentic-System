import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import { writeAllGeneratedArtefacts } from '../server/workflows/compiler.ts';

const ONT_LIB = path.resolve(process.cwd(), 'server', 'ontology', 'library');
const CROSSWALKS_DIR = path.resolve(process.cwd(), 'server', 'ontology', 'crosswalks');
const WF_LIB = path.resolve(process.cwd(), 'server', 'workflows', 'library');

const VALID_FROM = '2026-12-22';

function splitCamel(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
}

function writeYaml(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, YAML.stringify(data), 'utf-8');
}

interface ConceptSeed {
  local_name: string;
  kind: 'class' | 'object_property' | 'data_property' | 'individual' | 'enum_value' | 'rule';
  parent?: string | null;
  enum_group?: string | null;
  domain?: string | null;
  range?: string | null;
  unit?: string | null;
  definition_en: string;
  not_confused_with?: { concept: string; note: string }[];
  attrs?: Record<string, unknown>;
}

function cls(
  local_name: string,
  definition_en: string,
  parent: string | null = null,
  not_confused_with?: { concept: string; note: string }[],
  attrs?: Record<string, unknown>
): ConceptSeed {
  return { local_name, kind: 'class', parent, definition_en, not_confused_with, attrs };
}

function ind(local_name: string, parent: string, definition_en: string, attrs?: Record<string, unknown>): ConceptSeed {
  return { local_name, kind: 'individual', parent, definition_en, attrs };
}

function enVal(
  local_name: string,
  enum_group: string,
  definition_en: string,
  not_confused_with?: { concept: string; note: string }[],
  attrs?: Record<string, unknown>
): ConceptSeed {
  return { local_name, kind: 'enum_value', enum_group, definition_en, not_confused_with, attrs };
}

function objProp(local_name: string, domain: string, range: string, definition_en: string): ConceptSeed {
  return { local_name, kind: 'object_property', domain, range, definition_en };
}

function dataProp(local_name: string, domain: string, range: string, definition_en: string, unit?: string): ConceptSeed {
  return { local_name, kind: 'data_property', domain, range, definition_en, unit };
}

function ruleConcept(local_name: string, definition_en: string, attrs?: Record<string, unknown>): ConceptSeed {
  return { local_name, kind: 'rule', definition_en, attrs };
}

function finalizeConcepts(concepts: ConceptSeed[], source: string) {
  return concepts.map((c) => ({
    local_name: c.local_name,
    kind: c.kind,
    ...(c.parent !== undefined ? { parent: c.parent } : c.kind === 'class' ? { parent: null } : {}),
    status: 'active' as const,
    valid_from: VALID_FROM,
    ...(c.domain ? { domain: c.domain } : {}),
    ...(c.range ? { range: c.range } : {}),
    ...(c.enum_group ? { enum_group: c.enum_group } : {}),
    ...(c.unit ? { unit: c.unit } : {}),
    definition_en: c.definition_en,
    source,
    ...(c.not_confused_with?.length ? { not_confused_with: c.not_confused_with } : {}),
    ...(c.attrs ? { attrs: c.attrs } : {}),
  }));
}

interface LabelSeed {
  concept: string;
  lang: 'en' | 'am' | 'om' | 'ti' | 'so';
  script: 'Ethi' | 'Latn';
  label_type: 'pref' | 'alt' | 'hidden';
  text: string;
  review_status: 'machine_draft' | 'reviewed' | 'approved';
}

function buildLabels(concepts: ConceptSeed[], extraDrafts: LabelSeed[] = []): LabelSeed[] {
  const out: LabelSeed[] = [];
  for (const c of concepts) {
    if (c.kind === 'class' || c.kind === 'enum_value' || c.kind === 'individual' || c.kind === 'rule') {
      out.push({
        concept: c.local_name,
        lang: 'en',
        script: 'Latn',
        label_type: 'pref',
        text: splitCamel(c.local_name),
        review_status: 'approved',
      });
    }
  }
  out.push(...extraDrafts);
  return out;
}

function buildBaseExamples(concepts: ConceptSeed[], extra: { phrase: string; lang: 'en' | 'am' | 'om' | 'ti' | 'so'; expected_concept: string | null }[]) {
  const core = concepts
    .filter((c) => c.kind === 'class' || c.kind === 'enum_value')
    .slice(0, 12)
    .map((c) => ({
      phrase: splitCamel(c.local_name),
      lang: 'en' as const,
      expected_concept: c.local_name,
    }));
  return [
    ...extra,
    ...core,
    { phrase: 'quantum warp telemetry widget zzz99', lang: 'en' as const, expected_concept: null },
    { phrase: 'orbital mars switch protocol xy77', lang: 'en' as const, expected_concept: null },
  ];
}

function writeNamespace(opts: {
  ns: string;
  agent_id: string;
  title: string;
  owner: string;
  technical_owner: string;
  description: string;
  source: string;
  concepts: ConceptSeed[];
  edges: { subject: string; predicate: string; object: string; provenance?: string }[];
  extraLabels?: LabelSeed[];
  constraints: Record<string, unknown>[];
  standards: Record<string, unknown>[];
  interfaces: Record<string, unknown>[];
  competency_questions: Record<string, unknown>[];
  extraExamples?: { phrase: string; lang: 'en' | 'am' | 'om' | 'ti' | 'so'; expected_concept: string | null }[];
}) {
  const dir = path.join(ONT_LIB, opts.ns);
  writeYaml(path.join(dir, 'ontology.yaml'), {
    meta: {
      prefix: opts.ns,
      agent_id: opts.agent_id,
      title: opts.title,
      base_iri: `https://agenticbank.alta.et/ont/${opts.ns}#`,
      owner: opts.owner,
      technical_owner: opts.technical_owner,
      status: 'active',
      version: 1,
      description: opts.description,
    },
    concepts: finalizeConcepts(opts.concepts, opts.source),
    edges: opts.edges.map((e) => ({ ...e, provenance: e.provenance ?? 'infra-appdb-pilot-v1' })),
  });
  writeYaml(path.join(dir, 'labels.yaml'), {
    namespace: opts.ns,
    labels: buildLabels(opts.concepts, opts.extraLabels ?? []),
  });
  writeYaml(path.join(dir, 'constraints.yaml'), {
    namespace: opts.ns,
    constraints: opts.constraints,
  });
  writeYaml(path.join(dir, 'standards.yaml'), {
    namespace: opts.ns,
    standards: opts.standards,
  });
  writeYaml(path.join(dir, 'interface.yaml'), {
    namespace: opts.ns,
    interfaces: opts.interfaces,
  });
  writeYaml(path.join(dir, 'competency.yaml'), {
    namespace: opts.ns,
    competency_questions: opts.competency_questions,
  });
  writeYaml(path.join(dir, 'examples.yaml'), {
    namespace: opts.ns,
    examples: buildBaseExamples(opts.concepts, opts.extraExamples ?? []),
  });
}

// ---------------------------------------------------------------------------
// PART 1: rca (Incident Correlation & Root Cause)
// ---------------------------------------------------------------------------
const rcaConcepts: ConceptSeed[] = [
  cls('Incident', 'Correlated operational incident grouping one or more AlertGroups with impact and lifecycle state.', null, [
    { concept: 'Alert', note: 'Alert is an individual raw signal; Incident groups related AlertGroups.' },
    { concept: 'Problem', note: 'Problem represents a recurring underlying cause across multiple incidents.' },
  ]),
  cls('Problem', 'Recurring root cause pattern linking multiple closed or active incidents.', null, [
    { concept: 'Incident', note: 'Incident is a single service disruption event; Problem tracks systemic recurrence.' },
  ]),
  cls('IncidentState', 'Lifecycle state of an operational incident (Detected -> Triaged -> Mitigating -> Monitoring -> Resolved -> Closed).'),
  enVal('Detected', 'incident_state', 'Incident initially created from ingested AlertGroups.'),
  enVal('Triaged', 'incident_state', 'Incident classified with severity, data quality, and root candidates.'),
  enVal('Mitigating', 'incident_state', 'Recovery actions or directives underway.'),
  enVal('Monitoring', 'incident_state', 'Recovery observed; stability window verification active (mandatory for Sev1/Sev2).'),
  enVal('Resolved', 'incident_state', 'Recovery criteria satisfied across N windows.'),
  enVal('Closed', 'incident_state', 'Verified closure with post-incident review seed recorded.'),
  cls('Severity', 'Operational incident severity tier derived from configured impact rules.'),
  enVal('Sev1', 'severity', 'Critical Tier-0 banking outage or major customer impact.'),
  enVal('Sev2', 'severity', 'High impact degradation requiring Incident Commander acknowledgement.'),
  enVal('Sev3', 'severity', 'Moderate or localized degradation.'),
  enVal('Sev4', 'severity', 'Low-impact or informational operational event.'),
  cls('AlertGroup', 'Deduplicated group of related alerts emitted by an infra, app, or DB agent.'),
  cls('Alert', 'Single raw monitoring alert prior to correlation.', null, [
    { concept: 'Incident', note: 'Alert is raw telemetry; Incident aggregates AlertGroups.' },
  ]),
  cls('Symptom', 'Observed failure or degradation on an asset; distinct from upstream cause.', null, [
    { concept: 'RootCandidate', note: 'Symptom is an observed downstream effect; RootCandidate is an upstream cause candidate.' },
  ]),
  cls('RootCandidate', 'Deepest failing upstream node with dependency path >= 1 to observed symptoms.', null, [
    { concept: 'Symptom', note: 'RootCandidate explains upstream origin; Symptom is downstream manifestation.' },
  ]),
  cls('Hypothesis', 'Ranked causal explanation supported by >= 1 Evidence item.'),
  cls('Evidence', 'Immutable telemetry, log, trace, or change reference supporting a hypothesis.'),
  cls('TimelineEntry', 'Chronological timestamped entry recorded in an incident timeline.'),
  cls('Asset', 'Configuration item monitored in the CMDB dependency graph.'),
  ...['Server', 'VirtualMachine', 'Container', 'GPUNode', 'Switch', 'Router', 'Firewall', 'LoadBalancer', 'Link', 'Storage', 'DatabaseInstance', 'Application', 'Interface', 'ATM', 'POSTerminal', 'Site', 'DataCentre', 'PowerSystem'].map((n) =>
    cls(n, `CMDB Asset subtype: ${splitCamel(n)}.`, 'Asset')
  ),
  cls('BusinessService', 'Banking business service carrying tier, RTO, RPO, and owner attributes.', null, undefined, { attrs: ['tier', 'RTO', 'RPO', 'owner'] }),
  cls('Dependency', 'Directed topological relationship between assets or services.'),
  ...['runsOn', 'dependsOn', 'connectedTo', 'hostedAt', 'replicatesTo', 'routesVia', 'supports'].map((d) =>
    enVal(d, 'dependency_kind', `CMDB dependency edge kind: ${d}.`)
  ),
  cls('BlastRadius', 'Potentially affected services, branches, ATMs, and POS terminals derived from graph traversal.', null, [
    { concept: 'BusinessImpact', note: 'BlastRadius is potentially affected scope; BusinessImpact is measured transaction/value impact.' },
  ]),
  cls('BusinessImpact', 'Measured transaction and value impact with explicit source and method (never LLM-estimated).', null, [
    { concept: 'BlastRadius', note: 'BusinessImpact is measured from payment telemetry; BlastRadius is topological exposure.' },
  ]),
  cls('ChangeEvent', 'Recent deployment, configuration, or database change correlated within a lookback window.'),
  cls('Ticket', 'ITSM incident ticket synchronized via adapter.'),
  cls('RecoveryCriteria', 'Golden-signal and synthetic check baseline windows required to verify resolution.'),
  cls('PostIncidentSeed', 'Pre-populated post-incident review record emitted on closure.'),
  cls('DataQuality', 'Telemetry coverage percentage, clock-skew check, and partial-data flag.'),
  cls('DirectiveRef', 'Reference to a signed ActionDirective requested from remediation.handle_finding.'),
  objProp('groups', 'Incident', 'AlertGroup', 'Incident groups one or more AlertGroups.'),
  objProp('contains', 'AlertGroup', 'Alert', 'AlertGroup contains raw Alerts.'),
  objProp('observedOn', 'Symptom', 'Asset', 'Symptom observed on CMDB Asset.'),
  objProp('isUpstreamOf', 'RootCandidate', 'Symptom', 'RootCandidate has dependency path >= 1 upstream of Symptom.'),
  objProp('explains', 'Hypothesis', 'Symptom', 'Hypothesis explains observed Symptom.'),
  objProp('supportedBy', 'Hypothesis', 'Evidence', 'Hypothesis supported by Evidence item.'),
  objProp('impacts', 'Incident', 'BusinessService', 'Incident impacts BusinessService.'),
  objProp('correlatedWith', 'Incident', 'ChangeEvent', 'Incident correlated with ChangeEvent inside lookback window.'),
  objProp('hasDirective', 'Incident', 'DirectiveRef', 'Incident references remediation DirectiveRef.'),
  objProp('dependsOnServiceAsset', 'BusinessService', 'Asset', 'BusinessService depends on underlying Asset.'),
  dataProp('onsetAt', 'Incident', 'xsd:dateTime', 'Timestamp when disruption began (<= detectedAt).'),
  dataProp('detectedAt', 'Incident', 'xsd:dateTime', 'Timestamp when monitoring detected disruption.'),
  dataProp('confidence', 'Hypothesis', 'xsd:decimal', 'Confidence score in [0,1].'),
  dataProp('lookbackMinutes', 'ChangeEvent', 'xsd:integer', 'Correlation lookback window in minutes.', 'minutes'),
  dataProp('impactedTransactions', 'BusinessImpact', 'xsd:integer', 'Measured count of impacted transactions.'),
  dataProp('impactedValue', 'BusinessImpact', 'xsd:decimal', 'Measured value impact (Decimal + ISO 4217 currency).', 'ETB'),
  dataProp('impactSource', 'BusinessImpact', 'xsd:string', 'Source system providing measured business impact.'),
  dataProp('coveragePct', 'DataQuality', 'xsd:decimal', 'Telemetry coverage percentage.', '%'),
  ruleConcept('SeverityRule', 'Deterministic rule mapping tier, customer impact, and duration to Sev1..Sev4.'),
];

writeNamespace({
  ns: 'rca',
  agent_id: 'rca',
  title: 'Incident Correlation & Root-Cause Ontology (12.6)',
  owner: 'Head of IT Operations & SRE',
  technical_owner: 'AIOps & Observability Engineering',
  description: 'Pilot namespace for rca.manage_incident: AlertGroups, dependency-backed RootCandidates, ChangeEvents, BusinessImpact provenance, and Sev1/Sev2 state-transition guards.',
  source: 'Pilot Workflows & Ontologies Part 1',
  concepts: rcaConcepts,
  edges: [
    { subject: 'Incident', predicate: 'groups', object: 'AlertGroup' },
    { subject: 'AlertGroup', predicate: 'contains', object: 'Alert' },
    { subject: 'Symptom', predicate: 'observedOn', object: 'Asset' },
    { subject: 'RootCandidate', predicate: 'isUpstreamOf', object: 'Symptom' },
    { subject: 'Hypothesis', predicate: 'explains', object: 'Symptom' },
    { subject: 'Hypothesis', predicate: 'supportedBy', object: 'Evidence' },
    { subject: 'Incident', predicate: 'impacts', object: 'BusinessService' },
    { subject: 'Incident', predicate: 'correlatedWith', object: 'ChangeEvent' },
    { subject: 'Incident', predicate: 'hasDirective', object: 'DirectiveRef' },
    { subject: 'BusinessService', predicate: 'dependsOnServiceAsset', object: 'Asset' },
  ],
  extraLabels: [
    { concept: 'Incident', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'አጋጣሚ / መቆራረጥ', review_status: 'machine_draft' },
    { concept: 'RootCandidate', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'ዋና ምክንያት እጩ', review_status: 'machine_draft' },
    { concept: 'Symptom', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'ምልክት', review_status: 'machine_draft' },
    { concept: 'BusinessImpact', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የንግድ ተጽዕኖ', review_status: 'machine_draft' },
    { concept: 'Incident', lang: 'om', script: 'Latn', label_type: 'pref', text: 'Muudannoo tajaajilaa', review_status: 'machine_draft' },
    { concept: 'Incident', lang: 'ti', script: 'Ethi', label_type: 'pref', text: 'ኣጋጣሚ ምቁራጽ', review_status: 'machine_draft' },
    { concept: 'Incident', lang: 'so', script: 'Latn', label_type: 'pref', text: 'Shil adeeg', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'RCA-C01',
      concept: 'RootCandidate',
      kind: 'cardinality',
      severity: 'block',
      message_key: 'rca.root_requires_dep_path',
      description: 'RootCandidate must have a dependency path to >= 1 Symptom asset; otherwise classify as co-occurring.',
      spec: { field: 'symptom_paths', min: 1 },
      violating_fixture: { symptom_paths: [] },
    },
    {
      id: 'RCA-C02',
      concept: 'BusinessImpact',
      kind: 'requires_evidence',
      severity: 'block',
      message_key: 'rca.impact_requires_source',
      description: 'BusinessImpact values require an explicit source and method; never LLM-estimated.',
      spec: { field: 'impact_source' },
      violating_fixture: { impacted_value: 250000, impact_source: '' },
    },
    {
      id: 'RCA-C03',
      concept: 'Hypothesis',
      kind: 'cardinality',
      severity: 'block',
      message_key: 'rca.hypothesis_evidence',
      description: 'Every Hypothesis requires >= 1 Evidence item.',
      spec: { field: 'evidence_ids', min: 1 },
      violating_fixture: { evidence_ids: [] },
    },
    {
      id: 'RCA-C04',
      concept: 'ChangeEvent',
      kind: 'requires_evidence',
      severity: 'block',
      message_key: 'rca.change_lookback_required',
      description: 'Change correlation requires lookback_minutes and stated confidence.',
      spec: { field: 'lookback_minutes' },
      violating_fixture: { change_id: 'CHG-1192' },
    },
    {
      id: 'RCA-C05',
      concept: 'IncidentState',
      kind: 'state_transition',
      severity: 'block',
      message_key: 'rca.invalid_state_transition',
      description: 'IncidentState enforces Detected->Triaged->Mitigating->Monitoring->Resolved->Closed; no skipping Monitoring.',
      spec: {
        allowed: {
          Detected: ['Triaged'],
          Triaged: ['Mitigating'],
          Mitigating: ['Monitoring'],
          Monitoring: ['Resolved', 'Mitigating'],
          Resolved: ['Closed', 'Monitoring'],
          Closed: [],
        },
        terminals: ['Closed'],
      },
      violating_fixture: { from_state: 'Mitigating', to_state: 'Closed' },
    },
    {
      id: 'RCA-C06',
      concept: 'Incident',
      kind: 'range_order',
      severity: 'block',
      message_key: 'rca.onset_before_detected',
      description: 'onset_epoch must be <= detected_epoch for accurate MTTD calculation.',
      spec: { ordered_fields: ['onset_epoch', 'detected_epoch'] },
      violating_fixture: { onset_epoch: 2000, detected_epoch: 1000 },
    },
    {
      id: 'RCA-C07',
      concept: 'DataQuality',
      kind: 'dependency',
      severity: 'block',
      message_key: 'rca.partial_data_flag',
      description: 'Incomplete coverage must mark data_quality=partial.',
      spec: { when_field: 'coverage_gap', when_values: [true], require_field: 'data_quality', require_values: ['partial'] },
      violating_fixture: { coverage_gap: true, data_quality: 'complete' },
    },
  ],
  standards: [
    { concept: 'Incident', standard: 'ITIL', ref_id: 'ITIL4-Incident-Management', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify with IT Service Management lead.' },
    { concept: 'Problem', standard: 'ITIL', ref_id: 'ITIL4-Problem-Management', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify with IT Service Management lead.' },
    { concept: 'Asset', standard: 'OTEL', ref_id: 'OTel-Resource-SemConv', standard_version: null, match_type: 'broadMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — align CMDB resource attributes.' },
    { concept: 'Incident', standard: 'BIAN', ref_id: 'BIAN-Operational-Incident-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify BIAN service domain candidate.' },
    { concept: 'BusinessImpact', standard: 'ISO4217', ref_id: 'ISO-4217', standard_version: null, match_type: 'exactMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — currency code anchoring.' },
  ],
  interfaces: [
    { direction: 'export', concept: 'Incident', handoff_field: 'incident_case', counterpart_agent: 'orchestrator', required: true, description: 'Correlated Incident mapped to orch:Artifact(Case).' },
    { direction: 'export', concept: 'BusinessImpact', handoff_field: 'service_degraded_signal', counterpart_agent: 'orchestrator', required: true, description: 'Service degradation & measured business impact signal.' },
    { direction: 'export', concept: 'RootCandidate', handoff_field: 'root_finding', counterpart_agent: 'remediation', required: true, description: 'Root candidate finding handed to remediation.handle_finding.' },
    { direction: 'import', concept: 'AlertGroup', handoff_field: 'alert_group', counterpart_agent: 'apphealth', required: true, description: 'Inbound AlertGroups from infra/app/db agents.' },
    { direction: 'import', concept: 'ChangeEvent', handoff_field: 'change_event', counterpart_agent: 'release', required: false, description: 'Recent change events for lookback correlation.' },
  ],
  competency_questions: [
    { id: 'RCA-CQ01', text: 'Are all 18 CMDB Asset subtypes defined under Asset?', query_spec: { type: 'subclasses_of', concept: 'Asset' }, expected: { min_count: 18, contains: ['Server', 'GPUNode', 'ATM', 'POSTerminal', 'DatabaseInstance', 'PowerSystem'] } },
    { id: 'RCA-CQ02', text: 'Are all 6 IncidentState enum values defined?', query_spec: { type: 'enum_members', enum_group: 'incident_state' }, expected: { min_count: 6, contains: ['Detected', 'Monitoring', 'Closed'] } },
    { id: 'RCA-CQ03', text: 'Are Sev1..Sev4 severity values defined?', query_spec: { type: 'enum_members', enum_group: 'severity' }, expected: { min_count: 4 } },
    { id: 'RCA-CQ04', text: 'Are all 7 Dependency kinds defined?', query_spec: { type: 'enum_members', enum_group: 'dependency_kind' }, expected: { min_count: 7, contains: ['runsOn', 'dependsOn', 'replicatesTo', 'routesVia'] } },
    { id: 'RCA-CQ05', text: 'Is skipping Monitoring (Mitigating -> Closed) blocked?', query_spec: { type: 'state_transition_blocks', concept: 'IncidentState', from_state: 'Mitigating', to_state: 'Closed' }, expected: { ok: true } },
    { id: 'RCA-CQ06', text: 'Does RootCandidate require a symptom dependency path?', query_spec: { type: 'has_constraint', concept: 'RootCandidate', constraint_kind: 'cardinality' }, expected: { min_count: 1 } },
    { id: 'RCA-CQ07', text: 'Does BusinessImpact require an explicit source?', query_spec: { type: 'has_constraint', concept: 'BusinessImpact', constraint_kind: 'requires_evidence' }, expected: { min_count: 1 } },
    { id: 'RCA-CQ08', text: 'Are Symptom and RootCandidate distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'Symptom', pair_with: 'RootCandidate' }, expected: { ok: true } },
    { id: 'RCA-CQ09', text: 'Are BlastRadius and BusinessImpact distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'BlastRadius', pair_with: 'BusinessImpact' }, expected: { ok: true } },
    { id: 'RCA-CQ10', text: 'Does rca export incident_case to orchestrator?', query_spec: { type: 'has_interface', direction: 'export', handoff_field: 'incident_case' }, expected: { min_count: 1 } },
    { id: 'RCA-CQ11', text: 'Are Amharic draft labels present?', query_spec: { type: 'has_label_lang', lang: 'am' }, expected: { min_count: 4 } },
    { id: 'RCA-CQ12', text: 'Is Incident anchored to ITIL candidate?', query_spec: { type: 'has_standard_ref', concept: 'Incident', standard: 'ITIL' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'root cause candidate', lang: 'en', expected_concept: 'RootCandidate' },
    { phrase: 'business impact', lang: 'en', expected_concept: 'BusinessImpact' },
    { phrase: 'blast radius', lang: 'en', expected_concept: 'BlastRadius' },
    { phrase: 'አጋጣሚ / መቆራረጥ', lang: 'am', expected_concept: 'Incident' },
    { phrase: 'ዋና ምክንያት እጩ', lang: 'am', expected_concept: 'RootCandidate' },
  ],
});

// ---------------------------------------------------------------------------
// PART 2: atm (ATM Fleet Intelligence)
// ---------------------------------------------------------------------------
const atmConcepts: ConceptSeed[] = [
  cls('ATMDevice', 'Self-service cash machine asset managed within the fleet ontology.'),
  cls('ATMModule', 'Hardware or sensor module inside an ATMDevice.'),
  ...['CashDispenser', 'Cassette', 'CardReader', 'PinPad', 'ReceiptPrinter', 'DepositModule', 'DoorSensor', 'Safe', 'UPS', 'NetworkInterface', 'Camera'].map((m) =>
    cls(m, `ATM module: ${splitCamel(m)}.`, 'ATMModule')
  ),
  cls('DeviceStatusEvent', 'Raw telemetry event emitted by an ATM device or monitoring collector.'),
  cls('DeviceState', 'Closed 6-state operational machine; telemetry gaps MUST yield Unknown.'),
  enVal('InService', 'device_state', 'ATM accepting customer transactions normally.'),
  enVal('InServiceLimited', 'device_state', 'ATM serving subset of functions (e.g., balance ok, receipt empty).'),
  enVal('OutOfService', 'device_state', 'ATM reachable but refusing service due to device fault or cash-out.', [
    { concept: 'Offline', note: 'OutOfService means reachable but refusing service; Offline means no connectivity.' },
  ]),
  enVal('Offline', 'device_state', 'ATM unreachable over network.', [
    { concept: 'OutOfService', note: 'Offline means connectivity lost; OutOfService means device fault while reachable.' },
  ]),
  enVal('Maintenance', 'device_state', 'ATM in scheduled maintenance window excluded from availability denominator.'),
  enVal('Unknown', 'device_state', 'Telemetry feed gap — never assumed OutOfService or PowerLoss without signal.'),
  cls('FailureClass', 'Canonical vendor-neutral ATM failure classification.'),
  ...['CashDispenserFault', 'CardReaderFault', 'PinPadFault', 'PrinterFault', 'NetworkDown', 'HostUnreachable', 'OutOfCash', 'CassetteLow', 'PowerLoss', 'DoorOpenUnscheduled', 'SoftwareHang', 'HostDeclineSurge', 'UnknownFault'].map((f) =>
    ind(f, 'FailureClass', `Canonical ATM failure class: ${splitCamel(f)}.`)
  ),
  cls('VendorModel', 'Vendor/model catalog entry populated only after SME confirmation.'),
  cls('FirmwareVersion', 'Installed ATM firmware build identifier.'),
  cls('VendorCodeMapping', 'SME-verified mapping from vendor/model/firmware code to canonical FailureClass.'),
  cls('RootCauseSplit', 'Evidence-backed split across power, network, device, host, and decline surge.'),
  cls('AvailabilityMeasure', 'In-service time divided by scheduled service time (maintenance excluded).'),
  cls('ScheduledServiceTime', 'Defined operating window denominator for availability KPI.'),
  cls('ServiceTicket', 'Maintenance ticket proposed for field engineers.'),
  cls('DispatchProposal', 'Batched field-service dispatch route requiring human dispatcher approval.'),
  cls('FieldEngineer', 'Technician assigned to approved dispatch proposals.'),
  cls('SparePart', 'Required replacement part tracked in dispatch proposals.'),
  cls('CashLevel', 'Remaining cash balance with currency, denomination, and cash-out interval.'),
  cls('FailureRisk', 'Predicted module failure risk within a horizon (e.g., 7 days).'),
  cls('TamperIndicator', 'Restricted recommend-only physical or logical tamper signal (never auto-locks device).'),
  ...['DoorOpenUnscheduledInd', 'UnexpectedPeripheralInd', 'AbnormalCommandSequenceInd', 'CardReaderAnomalyInd'].map((t) =>
    ind(t, 'TamperIndicator', `Restricted tamper indicator: ${splitCamel(t)}.`)
  ),
  cls('Site', 'Physical location hosting one or more ATMs.'),
  cls('Branch', 'Bank branch owning or adjacent to an ATM site.'),
  objProp('hasModule', 'ATMDevice', 'ATMModule', 'ATMDevice contains hardware module.'),
  objProp('locatedAt', 'ATMDevice', 'Site', 'ATMDevice located at physical Site.'),
  objProp('about', 'DeviceStatusEvent', 'ATMDevice', 'Telemetry event concerns ATMDevice.'),
  objProp('mappedTo', 'DeviceStatusEvent', 'FailureClass', 'Event mapped via VendorCodeMapping to canonical FailureClass.'),
  objProp('forDevice', 'ServiceTicket', 'ATMDevice', 'ServiceTicket created for ATMDevice.'),
  objProp('covers', 'DispatchProposal', 'ServiceTicket', 'DispatchProposal batches one or more ServiceTickets.'),
  objProp('predictedFor', 'FailureRisk', 'ATMModule', 'FailureRisk predicted for specific ATMModule.'),
  objProp('observedOn', 'TamperIndicator', 'ATMDevice', 'TamperIndicator observed on ATMDevice (restricted).'),
  dataProp('availabilityPct', 'AvailabilityMeasure', 'xsd:decimal', 'Availability percentage (in-service / scheduled).', '%'),
  dataProp('mtbfHours', 'ATMDevice', 'xsd:decimal', 'Mean time between failures.', 'hours'),
  dataProp('mttrHours', 'ATMDevice', 'xsd:decimal', 'Mean time to repair.', 'hours'),
  dataProp('cashAmount', 'CashLevel', 'xsd:decimal', 'Remaining cassette cash amount (ISO 4217).', 'ETB'),
  dataProp('predictedFailureWithinHours', 'FailureRisk', 'xsd:integer', 'Predicted failure horizon.', 'hours'),
  dataProp('firmwareVersion', 'ATMDevice', 'xsd:string', 'Installed firmware version.'),
  dataProp('unmappedCodeRate', 'VendorCodeMapping', 'xsd:decimal', 'Fraction of events with unmapped vendor codes.', '%'),
  ruleConcept('AvailabilityFormulaRule', 'Availability = in-service time / scheduled service time excluding approved maintenance windows.'),
];

writeNamespace({
  ns: 'atm',
  agent_id: 'atm',
  title: 'ATM Fleet Intelligence Ontology (12.4)',
  owner: 'Head of Self-Service Channels',
  technical_owner: 'ATM & Switch Operations Engineering',
  description: 'Pilot namespace for atm.fleet_cycle: 6-state machine with Unknown telemetry gap rule, vendor-code mapping provenance, restricted recommend-only tamper signals, and P-ATM-01 command allow-list.',
  source: 'Pilot Workflows & Ontologies Part 2',
  concepts: atmConcepts,
  edges: [
    { subject: 'ATMDevice', predicate: 'hasModule', object: 'ATMModule' },
    { subject: 'ATMDevice', predicate: 'locatedAt', object: 'Site' },
    { subject: 'DeviceStatusEvent', predicate: 'about', object: 'ATMDevice' },
    { subject: 'DeviceStatusEvent', predicate: 'mappedTo', object: 'FailureClass' },
    { subject: 'ServiceTicket', predicate: 'forDevice', object: 'ATMDevice' },
    { subject: 'DispatchProposal', predicate: 'covers', object: 'ServiceTicket' },
    { subject: 'FailureRisk', predicate: 'predictedFor', object: 'ATMModule' },
    { subject: 'TamperIndicator', predicate: 'observedOn', object: 'ATMDevice' },
  ],
  extraLabels: [
    { concept: 'OutOfCash', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'ገንዘብ አልቋል', review_status: 'machine_draft' },
    { concept: 'PowerLoss', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የመብራት መቆራረጥ', review_status: 'machine_draft' },
    { concept: 'CashDispenser', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የገንዘብ ማውጫ ክፍል', review_status: 'machine_draft' },
    { concept: 'OutOfCash', lang: 'om', script: 'Latn', label_type: 'pref', text: 'Maallaqni dhumeera', review_status: 'machine_draft' },
    { concept: 'OutOfCash', lang: 'ti', script: 'Ethi', label_type: 'pref', text: 'ገንዘብ ተወዲኡ', review_status: 'machine_draft' },
    { concept: 'OutOfCash', lang: 'so', script: 'Latn', label_type: 'pref', text: 'Lacagtu way dhammaatay', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'ATM-C01',
      concept: 'DeviceState',
      kind: 'dependency',
      severity: 'block',
      message_key: 'atm.gap_must_be_unknown',
      description: 'A telemetry gap MUST yield DeviceState = Unknown, never OutOfService or PowerLoss.',
      spec: { when_field: 'telemetry_gap', when_values: [true], require_field: 'device_state', require_values: ['Unknown'] },
      violating_fixture: { telemetry_gap: true, device_state: 'PowerLoss' },
    },
    {
      id: 'ATM-C02',
      concept: 'VendorCodeMapping',
      kind: 'requires_evidence',
      severity: 'block',
      message_key: 'atm.mapping_verified_by',
      description: 'Every mapped vendor code requires verified_by SME attribution.',
      spec: { field: 'verified_by' },
      violating_fixture: { vendor_code: 'M-04', canonical_class: 'CashDispenserFault' },
    },
    {
      id: 'ATM-C03',
      concept: 'ATMDevice',
      kind: 'negative',
      severity: 'block',
      message_key: 'atm.no_cash_or_security_cmd',
      description: 'P-ATM-01: Remote ATM commands may never change cash, config, or security settings.',
      spec: { field: 'command', forbidden_patterns: ['\\b(dispense|cash_adjust|set_config|reset_pinpad|unlock_safe|disable_alarm)\\b'] },
      violating_fixture: { command: 'unlock_safe' },
    },
    {
      id: 'ATM-C04',
      concept: 'TamperIndicator',
      kind: 'dependency',
      severity: 'block',
      message_key: 'atm.tamper_recommend_only',
      description: 'TamperIndicator handling is recommend-only and restricted; never auto-locks device.',
      spec: { when_field: 'finding_type', when_values: ['TamperIndicator'], require_field: 'execution_mode', require_values: ['analystManual'] },
      violating_fixture: { finding_type: 'TamperIndicator', execution_mode: 'autoLock' },
    },
    {
      id: 'ATM-C05',
      concept: 'CashLevel',
      kind: 'unit',
      severity: 'block',
      message_key: 'atm.cash_currency',
      description: 'CashLevel amounts must carry a valid ISO 4217 currency code.',
      spec: { field: 'currency', allowed_units: ['ETB', 'USD', 'EUR', 'GBP'] },
      violating_fixture: { cash_amount: 185000, currency: 'BIRR_INVALID' },
    },
    {
      id: 'ATM-C06',
      concept: 'DispatchProposal',
      kind: 'dependency',
      severity: 'block',
      message_key: 'atm.dispatch_requires_approval',
      description: 'DispatchProposal requires human dispatcher approval before external field notification.',
      spec: { when_field: 'notify_field_team', when_values: [true], require_field: 'dispatcher_approved', require_values: [true] },
      violating_fixture: { notify_field_team: true, dispatcher_approved: false },
    },
  ],
  standards: [
    { concept: 'FailureClass', standard: 'ISO8583', ref_id: 'ISO8583-ResponseCodes-Candidate', standard_version: null, match_type: 'broadMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify host decline code mapping.' },
    { concept: 'TamperIndicator', standard: 'PCI_DSS', ref_id: 'PCI-PTS-Tamper-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify PCI device security controls.' },
    { concept: 'CashLevel', standard: 'ISO4217', ref_id: 'ISO-4217', standard_version: null, match_type: 'exactMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — ETB denomination rules.' },
  ],
  interfaces: [
    { direction: 'export', concept: 'CashLevel', handoff_field: 'at_risk_cash_list', counterpart_agent: 'liquidity', required: true, description: 'Cash-out forecast handoff to Cash Flow Agent (7.3).' },
    { direction: 'export', concept: 'TamperIndicator', handoff_field: 'tamper_signal', counterpart_agent: 'threat', required: true, description: 'Restricted tamper indicator handoff to Threat agent (12.9).' },
    { direction: 'export', concept: 'ServiceTicket', handoff_field: 'alert_group', counterpart_agent: 'rca', required: false, description: 'Clustered ATM failures forwarded to RCA.' },
    { direction: 'import', concept: 'RootCauseSplit', handoff_field: 'host_decline_evidence', counterpart_agent: 'rca', required: false, description: 'Host decline surge evidence from switch/RCA.' },
  ],
  competency_questions: [
    { id: 'ATM-CQ01', text: 'Are all 11 ATMModule subclasses defined?', query_spec: { type: 'subclasses_of', concept: 'ATMModule' }, expected: { min_count: 11, contains: ['CashDispenser', 'Cassette', 'CardReader', 'PinPad', 'DoorSensor', 'UPS'] } },
    { id: 'ATM-CQ02', text: 'Are all 6 DeviceState enum values defined including Unknown?', query_spec: { type: 'enum_members', enum_group: 'device_state' }, expected: { min_count: 6, contains: ['InService', 'OutOfService', 'Offline', 'Maintenance', 'Unknown'] } },
    { id: 'ATM-CQ03', text: 'Are all 13 canonical FailureClass individuals defined?', query_spec: { type: 'subclasses_of', concept: 'FailureClass' }, expected: { min_count: 13, contains: ['CashDispenserFault', 'OutOfCash', 'PowerLoss', 'UnknownFault'] } },
    { id: 'ATM-CQ04', text: 'Does telemetry gap constraint enforce Unknown state?', query_spec: { type: 'has_constraint', concept: 'DeviceState', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'ATM-CQ05', text: 'Does P-ATM-01 negative constraint block unsafe ATM commands?', query_spec: { type: 'has_constraint', concept: 'ATMDevice', constraint_kind: 'negative' }, expected: { min_count: 1 } },
    { id: 'ATM-CQ06', text: 'Is TamperIndicator restricted to analystManual?', query_spec: { type: 'has_constraint', concept: 'TamperIndicator', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'ATM-CQ07', text: 'Are OutOfService and Offline distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'OutOfService', pair_with: 'Offline' }, expected: { ok: true } },
    { id: 'ATM-CQ08', text: 'Does atm export at_risk_cash_list to Cash Flow (liquidity)?', query_spec: { type: 'has_interface', direction: 'export', handoff_field: 'at_risk_cash_list' }, expected: { min_count: 1 } },
    { id: 'ATM-CQ09', text: 'Are Amharic draft labels present?', query_spec: { type: 'has_label_lang', lang: 'am' }, expected: { min_count: 3 } },
    { id: 'ATM-CQ10', text: 'Is ISO8583 candidate anchor present?', query_spec: { type: 'has_standard_ref', concept: 'FailureClass', standard: 'ISO8583' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'cash dispenser', lang: 'en', expected_concept: 'CashDispenser' },
    { phrase: 'out of service', lang: 'en', expected_concept: 'OutOfService' },
    { phrase: 'tamper indicator', lang: 'en', expected_concept: 'TamperIndicator' },
    { phrase: 'ገንዘብ አልቋል', lang: 'am', expected_concept: 'OutOfCash' },
  ],
});

// ---------------------------------------------------------------------------
// PART 3: threat (Threat Detection & Triage — RESTRICTED, RECOMMEND-ONLY)
// ---------------------------------------------------------------------------
const threatConcepts: ConceptSeed[] = [
  cls('SecurityEvent', 'Normalized OCSF-aligned security event (PROPOSED; restricted classification).', null, [
    { concept: 'Detection', note: 'SecurityEvent is raw input; Detection is a rule/UEBA match.' },
  ]),
  cls('Entity', 'Tracked security principal or infrastructure entity.'),
  ...['UserAccount', 'ServiceAccount', 'Host', 'IPAddress', 'Domain', 'Application', 'DatabaseAccount'].map((e) =>
    cls(e, `Security Entity subtype: ${splitCamel(e)}.`, 'Entity')
  ),
  cls('DetectionRule', 'Versioned detection rule with tests, owner, review date, and ATT&CK mapping.'),
  cls('Detection', 'Alert match produced by a DetectionRule or UEBA baseline.'),
  cls('EntityBaseline', 'Behavioral UEBA baseline per entity.'),
  cls('RiskScore', 'Decayed, capped additive entity risk score.'),
  cls('Incident', 'Restricted security incident aggregating >= 1 evidence-backed Detection.', null, [
    { concept: 'Detection', note: 'Incident aggregates detections; Detection is an individual match.' },
  ]),
  cls('AttackTactic', 'MITRE ATT&CK tactic candidate (SME verification required).'),
  cls('AttackTechnique', 'MITRE ATT&CK technique candidate loaded from verified mapping table.'),
  ind('T1110_003', 'AttackTechnique', 'PROPOSED ATT&CK technique candidate: Password Spraying.'),
  ind('T1071_001', 'AttackTechnique', 'PROPOSED ATT&CK technique candidate: Application Layer Protocol.'),
  ind('T1005', 'AttackTechnique', 'PROPOSED ATT&CK technique candidate: Data from Local System.'),
  ind('T1190', 'AttackTechnique', 'PROPOSED ATT&CK technique candidate: Exploit Public-Facing Application.'),
  cls('KillChainStage', 'Estimated attack kill-chain stage.'),
  cls('Indicator', 'Threat indicator carrying type, value, source, TLP, and reliability.'),
  cls('ThreatIntelSource', 'External or internal threat intelligence feed.'),
  cls('AssetCriticality', 'CMDB asset criticality band Tier1..Tier4.'),
  enVal('Tier1', 'asset_criticality', 'Crown-jewel banking system (highest criticality).'),
  enVal('Tier2', 'asset_criticality', 'Important business system.'),
  enVal('Tier3', 'asset_criticality', 'Supporting internal system.'),
  enVal('Tier4', 'asset_criticality', 'Sandbox or low-impact system.'),
  cls('Confidence', 'Evidence strength rating (distinct from Severity impact).', null, [
    { concept: 'Severity', note: 'Confidence measures evidence strength; Severity measures potential impact.' },
  ]),
  cls('Severity', 'Impact severity of a security incident.', null, [
    { concept: 'Confidence', note: 'Severity is impact magnitude; Confidence is certainty of evidence.' },
  ]),
  cls('AnalystDecision', 'Mandatory human SOC analyst disposition for high/critical incidents.'),
  enVal('TruePositive', 'analyst_decision', 'Confirmed malicious activity.'),
  enVal('FalsePositive', 'analyst_decision', 'Benign noise triggered incorrectly.', [
    { concept: 'BenignTruePositive', note: 'FalsePositive means rule erred; BenignTruePositive means real activity that was authorized.' },
  ]),
  enVal('BenignTruePositive', 'analyst_decision', 'Real matching behavior confirmed as authorized/expected.', [
    { concept: 'FalsePositive', note: 'BenignTruePositive is authorized activity; FalsePositive is an incorrect match.' },
  ]),
  enVal('NeedsMoreInformation', 'analyst_decision', 'Awaiting additional analyst evidence.'),
  enVal('Escalated', 'analyst_decision', 'Escalated to senior SOC / CISO / Compliance.'),
  cls('ContainmentOption', 'Manual-only containment option menu entry (executionMode MUST be analystManual per P-SEC-01).'),
  ...['BlockIndicator', 'IsolateHost', 'DisableAccount', 'RevokeSession', 'RotateCredential', 'RestrictNetworkSegment'].map((o) =>
    ind(o, 'ContainmentOption', `Manual analyst containment option: ${splitCamel(o)} (P-SEC-01).`, { executionMode: 'analystManual' })
  ),
  cls('EvidencePreservationItem', 'Forensic log/hash preservation step.'),
  cls('ResponseSLA', 'SOC acknowledgement and containment time SLA.'),
  cls('RedactionRecord', 'Proof that secrets/tokens/PII were redacted prior to any LLM call.'),
  cls('PageEvent', 'Out-of-band SOC paging notification (SMS/voice).'),
  objProp('firedBy', 'Detection', 'DetectionRule', 'Detection fired by versioned DetectionRule.'),
  objProp('about', 'Detection', 'Entity', 'Detection concerns tracked Entity.'),
  objProp('mapsTo', 'Detection', 'AttackTechnique', 'Detection maps to verified ATT&CK technique (or unmapped).'),
  objProp('forEntity', 'RiskScore', 'Entity', 'RiskScore calculated for Entity.'),
  objProp('aggregates', 'Incident', 'Detection', 'Incident aggregates >= 1 Detection.'),
  objProp('affects', 'Incident', 'Entity', 'Incident affects Entity.'),
  objProp('hasContainmentOption', 'Incident', 'ContainmentOption', 'Incident exposes manual-only ContainmentOptions.'),
  objProp('matchedOn', 'Indicator', 'Entity', 'Indicator matched internal Entity.'),
  objProp('decidedBy', 'Incident', 'AnalystDecision', 'Incident closed by human AnalystDecision.'),
  dataProp('riskValue', 'RiskScore', 'xsd:decimal', 'Decayed risk score value.'),
  dataProp('riskDecayHalfLifeHours', 'RiskScore', 'xsd:decimal', 'Risk decay half-life in hours.', 'hours'),
  dataProp('tlp', 'Indicator', 'xsd:string', 'Traffic Light Protocol sharing label (RED/AMBER/GREEN/CLEAR).'),
  dataProp('ackSeconds', 'ResponseSLA', 'xsd:integer', 'Time to acknowledge in seconds.', 'seconds'),
  dataProp('containSeconds', 'ResponseSLA', 'xsd:integer', 'Time to analyst-executed containment in seconds.', 'seconds'),
];

writeNamespace({
  ns: 'threat',
  agent_id: 'threat',
  title: 'Threat Detection & Triage Ontology (12.9 — RESTRICTED)',
  owner: 'Chief Information Security Officer (SOC)',
  technical_owner: 'SOC Detection Engineering',
  description: 'Strictly restricted, recommend-only ontology for threat.triage_stream. P-SEC-01 blocks any executionMode other than analystManual.',
  source: 'Pilot Workflows & Ontologies Part 3',
  concepts: threatConcepts,
  edges: [
    { subject: 'Detection', predicate: 'firedBy', object: 'DetectionRule' },
    { subject: 'Detection', predicate: 'about', object: 'Entity' },
    { subject: 'Detection', predicate: 'mapsTo', object: 'AttackTechnique' },
    { subject: 'RiskScore', predicate: 'forEntity', object: 'Entity' },
    { subject: 'Incident', predicate: 'aggregates', object: 'Detection' },
    { subject: 'Incident', predicate: 'affects', object: 'Entity' },
    { subject: 'Incident', predicate: 'hasContainmentOption', object: 'ContainmentOption' },
    { subject: 'Indicator', predicate: 'matchedOn', object: 'Entity' },
    { subject: 'Incident', predicate: 'decidedBy', object: 'AnalystDecision' },
  ],
  extraLabels: [
    { concept: 'Incident', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የደህንነት አጋጣሚ', review_status: 'machine_draft' },
    { concept: 'ContainmentOption', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የመቆጣጠሪያ አማራጭ (በሰው ብቻ)', review_status: 'machine_draft' },
    { concept: 'AnalystDecision', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የተንታኝ ውሳኔ', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'THR-C01',
      concept: 'ContainmentOption',
      kind: 'dependency',
      severity: 'block',
      message_key: 'threat.p_sec_01_manual_only',
      description: 'P-SEC-01: ContainmentOption.executionMode MUST equal analystManual.',
      spec: { when_field: 'category', when_values: ['Security', 'ContainmentOption'], require_field: 'execution_mode', require_values: ['analystManual'] },
      violating_fixture: { category: 'Security', execution_mode: 'automated' },
    },
    {
      id: 'THR-C02',
      concept: 'Incident',
      kind: 'cardinality',
      severity: 'block',
      message_key: 'threat.incident_requires_detection',
      description: 'Every Incident requires >= 1 Detection with evidence; never LLM text alone.',
      spec: { field: 'detection_ids', min: 1 },
      violating_fixture: { detection_ids: [] },
    },
    {
      id: 'THR-C03',
      concept: 'RedactionRecord',
      kind: 'dependency',
      severity: 'block',
      message_key: 'threat.redact_before_llm',
      description: 'Raw events containing secrets or PII may not enter prompts without a RedactionRecord.',
      spec: { when_field: 'sent_to_llm', when_values: [true], require_field: 'redaction_record_id' },
      violating_fixture: { sent_to_llm: true, redaction_record_id: '' },
    },
    {
      id: 'THR-C04',
      concept: 'AnalystDecision',
      kind: 'dependency',
      severity: 'block',
      message_key: 'threat.high_crit_no_autoclose',
      description: 'High and critical incidents cannot be auto-closed; AnalystDecision required.',
      spec: { when_field: 'severity', when_values: ['High', 'Critical'], require_field: 'analyst_decision', require_values: ['TruePositive', 'FalsePositive', 'BenignTruePositive', 'NeedsMoreInformation', 'Escalated'] },
      violating_fixture: { severity: 'Critical', analyst_decision: 'autoClosed' },
    },
    {
      id: 'THR-C05',
      concept: 'Indicator',
      kind: 'dependency',
      severity: 'block',
      message_key: 'threat.tlp_approval',
      description: 'External Indicator sharing requires human approval respecting TLP.',
      spec: { when_field: 'share_external', when_values: [true], require_field: 'human_approved', require_values: [true] },
      violating_fixture: { share_external: true, human_approved: false },
    },
    {
      id: 'THR-C06',
      concept: 'Incident',
      kind: 'unit',
      severity: 'block',
      message_key: 'threat.restricted_classification',
      description: 'All threat data MUST carry classification = restricted.',
      spec: { field: 'classification', allowed_units: ['restricted'] },
      violating_fixture: { classification: 'internal' },
    },
  ],
  standards: [
    { concept: 'AttackTechnique', standard: 'MITRE_ATTACK', ref_id: 'ATT&CK-Enterprise-Candidate', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — load SME-verified ATT&CK table.' },
    { concept: 'SecurityEvent', standard: 'OCSF', ref_id: 'OCSF-Event-Schema-Candidate', standard_version: null, match_type: 'broadMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify OCSF event class mapping.' },
    { concept: 'DetectionRule', standard: 'SIGMA', ref_id: 'Sigma-Rule-Format-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — detection rule syntax.' },
    { concept: 'Indicator', standard: 'STIX_TAXII', ref_id: 'STIX-2.1-IOC-Candidate', standard_version: null, match_type: 'broadMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — threat intel sharing.' },
    { concept: 'Incident', standard: 'NIST_CSF', ref_id: 'NIST-CSF-2.0-DE.AE', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — verify compliance mapping.' },
    { concept: 'ContainmentOption', standard: 'ISO27001', ref_id: 'ISO27001-Incident-Control-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — manual control assurance.' },
  ],
  interfaces: [
    { direction: 'export', concept: 'Indicator', handoff_field: 'credential_attack_summary', counterpart_agent: 'scam_intake', required: false, description: 'Minimal restricted summary crossing to ATO guard (11.5).' },
    { direction: 'export', concept: 'Incident', handoff_field: 'threat_incident_card', counterpart_agent: 'orchestrator', required: true, description: 'Restricted SOC incident card.' },
    { direction: 'import', concept: 'Entity', handoff_field: 'tamper_signal', counterpart_agent: 'atm', required: false, description: 'Restricted ATM tamper indicator.' },
  ],
  competency_questions: [
    { id: 'THR-CQ01', text: 'Are all 6 manual-only ContainmentOption individuals defined?', query_spec: { type: 'subclasses_of', concept: 'ContainmentOption' }, expected: { min_count: 6, contains: ['BlockIndicator', 'IsolateHost', 'DisableAccount', 'RevokeSession'] } },
    { id: 'THR-CQ02', text: 'Are all 5 AnalystDecision enum values defined?', query_spec: { type: 'enum_members', enum_group: 'analyst_decision' }, expected: { min_count: 5, contains: ['TruePositive', 'FalsePositive', 'BenignTruePositive', 'Escalated'] } },
    { id: 'THR-CQ03', text: 'Does P-SEC-01 constraint block non-manual ContainmentOption execution?', query_spec: { type: 'has_constraint', concept: 'ContainmentOption', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'THR-CQ04', text: 'Does RedactionRecord block unredacted LLM prompts?', query_spec: { type: 'has_constraint', concept: 'RedactionRecord', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'THR-CQ05', text: 'Are Confidence and Severity distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'Confidence', pair_with: 'Severity' }, expected: { ok: true } },
    { id: 'THR-CQ06', text: 'Are FalsePositive and BenignTruePositive distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'FalsePositive', pair_with: 'BenignTruePositive' }, expected: { ok: true } },
    { id: 'THR-CQ07', text: 'Is threat classification constraint set to restricted?', query_spec: { type: 'has_constraint', concept: 'Incident', constraint_kind: 'unit' }, expected: { min_count: 1 } },
    { id: 'THR-CQ08', text: 'Is AttackTechnique anchored to MITRE_ATTACK (proposed)?', query_spec: { type: 'has_standard_ref', concept: 'AttackTechnique', standard: 'MITRE_ATTACK' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'containment option', lang: 'en', expected_concept: 'ContainmentOption' },
    { phrase: 'analyst decision', lang: 'en', expected_concept: 'AnalystDecision' },
    { phrase: 'redaction record', lang: 'en', expected_concept: 'RedactionRecord' },
  ],
});

// ---------------------------------------------------------------------------
// PART 4: apphealth (Application Health & Performance)
// ---------------------------------------------------------------------------
const appConcepts: ConceptSeed[] = [
  cls('Service', 'Digital or core banking application service carrying tier, owner, and RTO.'),
  cls('SLI', 'Service Level Indicator (availability, latency, correctness).', null, [
    { concept: 'SLO', note: 'SLI is the measured metric; SLO is the declared objective target.' },
  ]),
  cls('SLO', 'Service Level Objective declaring objective, window, and SLI.', null, [
    { concept: 'SLI', note: 'SLO sets the target objective; SLI is the measurement.' },
  ]),
  cls('ErrorBudget', 'Allowable failure budget derived from SLO objective and window.'),
  cls('BurnRate', 'Rate of error budget consumption across fast and slow windows.'),
  cls('GoldenSignal', 'Core observability signal category.'),
  enVal('Latency', 'golden_signal', 'Request latency distribution (p50/p95/p99).'),
  enVal('Traffic', 'golden_signal', 'Request volume / throughput.'),
  enVal('Errors', 'golden_signal', 'Technical error rate (distinct from business declined tx).'),
  enVal('Saturation', 'golden_signal', 'Resource utilization pressure.'),
  cls('Release', 'Software deployment or configuration change record.'),
  cls('ReleaseCorrelation', 'Lookback correlation between Finding and Release with confidence.'),
  cls('Trace', 'Distributed OpenTelemetry request trace.'),
  cls('Span', 'Individual hop inside a distributed trace.'),
  cls('ServiceDependency', 'Upstream/downstream runtime dependency between services.'),
  cls('Journey', 'End-to-end customer banking journey.'),
  cls('JourneyStep', 'Atomic step inside a customer journey.'),
  cls('SyntheticProbe', 'Test-identity synthetic journey check tagged to exclude from fraud engines.'),
  cls('Regression', 'Post-release degradation versus baseline.'),
  cls('FailureClass', 'Closed enum of application failure classifications.'),
  ...['CodeDefect', 'ConfigError', 'DependencyFailure', 'CapacitySaturation', 'CertificateOrCredential', 'DataIssue', 'InfrastructureFault', 'ExternalPartner', 'Unknown'].map((f) =>
    enVal(f, 'app_failure_class', `Application failure class: ${splitCamel(f)}.`)
  ),
  cls('Finding', 'Corroborated application health finding exported to remediation/RCA.'),
  cls('Corroboration', 'Evidence record proving >= 2 independent signals (unless hard failure).'),
  objProp('hasSLO', 'Service', 'SLO', 'Service declares SLO objective.'),
  objProp('measuredBy', 'SLO', 'SLI', 'SLO measured by SLI metric.'),
  objProp('dependsOn', 'Service', 'Service', 'Service depends on another Service.'),
  objProp('comprises', 'Journey', 'JourneyStep', 'Journey comprises ordered JourneySteps.'),
  objProp('servedBy', 'JourneyStep', 'Service', 'JourneyStep served by Service.'),
  objProp('about', 'Finding', 'Service', 'Finding concerns Service.'),
  objProp('correlatedWith', 'Finding', 'Release', 'Finding correlated with Release (not proven causation).'),
  objProp('exercises', 'SyntheticProbe', 'Journey', 'SyntheticProbe exercises Journey using test identity.'),
  dataProp('objective', 'SLO', 'xsd:decimal', 'SLO objective percentage.', '%'),
  dataProp('windowDays', 'SLO', 'xsd:integer', 'Rolling SLO window length.', 'days'),
  dataProp('burnRate', 'BurnRate', 'xsd:decimal', 'Error budget burn multiplier.'),
  dataProp('errorRate', 'GoldenSignal', 'xsd:decimal', 'Error rate percentage.', '%'),
  dataProp('p95LatencyMs', 'GoldenSignal', 'xsd:decimal', 'p95 latency in milliseconds.', 'ms'),
  dataProp('throughput', 'GoldenSignal', 'xsd:decimal', 'Requests per minute.', 'rpm'),
  dataProp('coveragePct', 'Service', 'xsd:decimal', 'Telemetry coverage percentage.', '%'),
];

writeNamespace({
  ns: 'apphealth',
  agent_id: 'apphealth',
  title: 'Application Health & Performance Ontology (13.1)',
  owner: 'Head of Digital Channels & SRE',
  technical_owner: 'Application Observability Team',
  description: 'Pilot namespace for apphealth.evaluate_service: Golden Signals, SLO burn rate, corroboration rules, test-identity synthetic probes, and closed failure taxonomy.',
  source: 'Pilot Workflows & Ontologies Part 4',
  concepts: appConcepts,
  edges: [
    { subject: 'Service', predicate: 'hasSLO', object: 'SLO' },
    { subject: 'SLO', predicate: 'measuredBy', object: 'SLI' },
    { subject: 'Service', predicate: 'dependsOn', object: 'Service' },
    { subject: 'Journey', predicate: 'comprises', object: 'JourneyStep' },
    { subject: 'JourneyStep', predicate: 'servedBy', object: 'Service' },
    { subject: 'Finding', predicate: 'about', object: 'Service' },
    { subject: 'Finding', predicate: 'correlatedWith', object: 'Release' },
    { subject: 'SyntheticProbe', predicate: 'exercises', object: 'Journey' },
  ],
  extraLabels: [
    { concept: 'Service', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የመተግበሪያ አገልግሎት', review_status: 'machine_draft' },
    { concept: 'SyntheticProbe', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የሙከራ ጉዞ ምርመራ', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'APP-C01',
      concept: 'SLO',
      kind: 'requires_evidence',
      severity: 'block',
      message_key: 'app.slo_complete',
      description: 'Every SLO must declare objective, window, and SLI definition.',
      spec: { field: 'sli_definition' },
      violating_fixture: { objective: 99.9, window_days: 30, sli_definition: '' },
    },
    {
      id: 'APP-C02',
      concept: 'Corroboration',
      kind: 'dependency',
      severity: 'block',
      message_key: 'app.corroboration_sev',
      description: 'Findings above Sev3 require >= 2 independent signals unless hard failure.',
      spec: { when_field: 'high_severity_non_hard', when_values: [true], require_field: 'corroborated', require_values: [true] },
      violating_fixture: { high_severity_non_hard: true, corroborated: false },
    },
    {
      id: 'APP-C03',
      concept: 'SyntheticProbe',
      kind: 'dependency',
      severity: 'block',
      message_key: 'app.probe_test_identity',
      description: 'SyntheticProbe must use designated test identity tagged X-Synthetic-Probe.',
      spec: { when_field: 'probe_run', when_values: [true], require_field: 'test_identity', require_values: [true] },
      violating_fixture: { probe_run: true, test_identity: false },
    },
    {
      id: 'APP-C04',
      concept: 'FailureClass',
      kind: 'enum',
      severity: 'block',
      message_key: 'app.closed_failure_enum',
      description: 'Failure class must be from the closed enum (Unknown allowed).',
      spec: { field: 'failure_class', enum_group: 'app_failure_class' },
      violating_fixture: { failure_class: 'MadeUpClass' },
    },
    {
      id: 'APP-C05',
      concept: 'Service',
      kind: 'dependency',
      severity: 'block',
      message_key: 'app.no_data_not_healthy',
      description: 'Telemetry coverage gap must emit data_gap_flag instead of reporting healthy.',
      spec: { when_field: 'coverage_below_threshold', when_values: [true], require_field: 'data_gap_flag', require_values: [true] },
      violating_fixture: { coverage_below_threshold: true, data_gap_flag: false },
    },
  ],
  standards: [
    { concept: 'Trace', standard: 'OTEL', ref_id: 'OTel-Tracing-SemConv', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — align span attributes.' },
    { concept: 'SLO', standard: 'SRE', ref_id: 'SRE-SLI-SLO-ErrorBudget', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — confirm burn-rate windows.' },
    { concept: 'Service', standard: 'ISO8583', ref_id: 'ISO8583-CardAuth-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — card auth service mapping.' },
  ],
  interfaces: [
    { direction: 'export', concept: 'Finding', handoff_field: 'alert_group', counterpart_agent: 'rca', required: true, description: 'Corroborated app AlertGroup sent to RCA.' },
    { direction: 'export', concept: 'Finding', handoff_field: 'app_finding', counterpart_agent: 'remediation', required: true, description: 'Finding triggering remediation.handle_finding.' },
    { direction: 'import', concept: 'Release', handoff_field: 'change_event', counterpart_agent: 'release', required: false, description: 'Recent change events for regression correlation.' },
  ],
  competency_questions: [
    { id: 'APP-CQ01', text: 'Are all 4 GoldenSignal enum values defined?', query_spec: { type: 'enum_members', enum_group: 'golden_signal' }, expected: { min_count: 4, contains: ['Latency', 'Traffic', 'Errors', 'Saturation'] } },
    { id: 'APP-CQ02', text: 'Are all 9 closed FailureClass enum values defined?', query_spec: { type: 'enum_members', enum_group: 'app_failure_class' }, expected: { min_count: 9, contains: ['CodeDefect', 'ConfigError', 'ExternalPartner', 'Unknown'] } },
    { id: 'APP-CQ03', text: 'Are SLI and SLO distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'SLI', pair_with: 'SLO' }, expected: { ok: true } },
    { id: 'APP-CQ04', text: 'Does SyntheticProbe enforce test identity?', query_spec: { type: 'has_constraint', concept: 'SyntheticProbe', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'APP-CQ05', text: 'Does apphealth export alert_group to rca?', query_spec: { type: 'has_interface', direction: 'export', handoff_field: 'alert_group' }, expected: { min_count: 1 } },
    { id: 'APP-CQ06', text: 'Is Trace anchored to OpenTelemetry (proposed)?', query_spec: { type: 'has_standard_ref', concept: 'Trace', standard: 'OTEL' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'burn rate', lang: 'en', expected_concept: 'BurnRate' },
    { phrase: 'error budget', lang: 'en', expected_concept: 'ErrorBudget' },
    { phrase: 'synthetic probe', lang: 'en', expected_concept: 'SyntheticProbe' },
  ],
});

// ---------------------------------------------------------------------------
// PART 5: dbhealth (Database Health & Performance)
// ---------------------------------------------------------------------------
const dbConcepts: ConceptSeed[] = [
  cls('DatabaseInstance', 'Monitored database instance accessed exclusively via read-only adapters (P-DB-01).'),
  cls('PrimaryInstance', 'Read/write primary database instance.', 'DatabaseInstance'),
  cls('ReplicaInstance', 'Standby/DR replica replicating from a primary.', 'DatabaseInstance'),
  cls('Engine', 'Database engine type (individuals added after bank confirmation).'),
  ...['Oracle', 'PostgreSQL', 'SQLServer', 'MySQL'].map((e) => ind(e, 'Engine', `Candidate database engine (PROPOSED): ${e}.`)),
  cls('Session', 'Active database session.'),
  cls('WaitEvent', 'Canonical vendor-neutral database wait event classification.'),
  ...['IOWait', 'LockWait', 'CPUWait', 'NetworkWait', 'CommitWait', 'OtherWait'].map((w) => enVal(w, 'wait_event_class', `Canonical DB wait-event class: ${splitCamel(w)}.`)),
  cls('Lock', 'Row/table/object lock held by a session.'),
  cls('BlockingChain', 'Tree of blocked sessions traceable to a root blocker.'),
  cls('Query', 'Masked SQL fingerprint (literals stripped before any prompt).'),
  cls('Plan', 'Execution plan hash/summary.'),
  cls('PlanRegression', 'Query latency/plan regression compared to baseline.'),
  cls('StorageObject', 'Tablespace, datafile, or filesystem backing a database.'),
  cls('CapacityForecast', 'Storage exhaustion forecast carrying p50/p90 interval and window.'),
  cls('Backup', 'Database backup record (full, incremental, log).', null, [
    { concept: 'RestoreTest', note: 'Backup succeeded is NOT recoverable without a passing RestoreTest.' },
  ]),
  cls('RestoreTest', 'Executed restore verification proving a Backup is recoverable.', null, [
    { concept: 'Backup', note: 'RestoreTest validates actual recoverability of a Backup.' },
  ]),
  cls('ReplicationLink', 'Transport/apply stream from PrimaryInstance to ReplicaInstance.'),
  cls('LagMeasure', 'Measured replication lag with explicit source and unit compared to RPO.'),
  cls('ConnectionPool', 'Application DB connection pool saturation telemetry.'),
  cls('DeadlockEvent', 'Detected mutual blocking deadlock event.'),
  cls('Finding', 'Database health finding exported to remediation/RCA.'),
  cls('DiagnosticCommand', 'Allow-listed R0 read-only diagnostic command (no agent-generated SQL).'),
  cls('RPO', 'Recovery Point Objective target.'),
  cls('RTO', 'Recovery Time Objective target.'),
  cls('AdapterQuery', 'Allow-listed read-only adapter query registered in the DB catalog.'),
  objProp('replicates', 'ReplicaInstance', 'PrimaryInstance', 'ReplicaInstance replicates PrimaryInstance.'),
  objProp('blockedBy', 'Session', 'Session', 'Waiting session blocked by holding session.'),
  objProp('hasRoot', 'BlockingChain', 'Session', 'BlockingChain identifies root blocker session.'),
  objProp('executedBy', 'Query', 'Session', 'Query fingerprint executed by Session.'),
  objProp('affects', 'PlanRegression', 'Query', 'PlanRegression affects fingerprinted Query.'),
  objProp('ofDatabase', 'Backup', 'DatabaseInstance', 'Backup protects DatabaseInstance.'),
  objProp('validates', 'RestoreTest', 'Backup', 'RestoreTest proves recoverability of Backup.'),
  objProp('about', 'Finding', 'DatabaseInstance', 'Finding concerns DatabaseInstance.'),
  dataProp('lagSeconds', 'LagMeasure', 'xsd:decimal', 'Replication lag in seconds.', 'seconds'),
  dataProp('usedPct', 'StorageObject', 'xsd:decimal', 'Storage utilization percentage.', '%'),
  dataProp('daysToExhaustion', 'CapacityForecast', 'xsd:integer', 'Projected days to storage exhaustion (P50).', 'days'),
  dataProp('queryLatencyMs', 'Query', 'xsd:decimal', 'Observed query latency.', 'ms'),
  dataProp('poolUsedPct', 'ConnectionPool', 'xsd:decimal', 'Connection pool usage percentage.', '%'),
  dataProp('backupAgeHours', 'Backup', 'xsd:decimal', 'Hours since last completed backup.', 'hours'),
];

writeNamespace({
  ns: 'dbhealth',
  agent_id: 'dbhealth',
  title: 'Database Health & Performance Ontology (13.5)',
  owner: 'Head of Database Administration',
  technical_owner: 'Core Banking DBA Team',
  description: 'Pilot namespace for dbhealth.evaluate_instances: P-DB-01 read-only allow-list, literal-masked SQL fingerprints, canonical wait events, and Backup vs RestoreTest proof.',
  source: 'Pilot Workflows & Ontologies Part 5',
  concepts: dbConcepts,
  edges: [
    { subject: 'ReplicaInstance', predicate: 'replicates', object: 'PrimaryInstance' },
    { subject: 'Session', predicate: 'blockedBy', object: 'Session' },
    { subject: 'BlockingChain', predicate: 'hasRoot', object: 'Session' },
    { subject: 'Query', predicate: 'executedBy', object: 'Session' },
    { subject: 'PlanRegression', predicate: 'affects', object: 'Query' },
    { subject: 'Backup', predicate: 'ofDatabase', object: 'DatabaseInstance' },
    { subject: 'RestoreTest', predicate: 'validates', object: 'Backup' },
    { subject: 'Finding', predicate: 'about', object: 'DatabaseInstance' },
  ],
  extraLabels: [
    { concept: 'BlockingChain', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የተዘጉ ክፍለ-ጊዜዎች ሰንሰለት', review_status: 'machine_draft' },
    { concept: 'RestoreTest', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የመልሶ ማግኛ ሙከራ', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'DB-C01',
      concept: 'AdapterQuery',
      kind: 'negative',
      severity: 'block',
      message_key: 'db.p_db_01_read_only',
      description: 'P-DB-01: Only allow-listed read statements may run; zero DDL/DML/session-kill SQL.',
      spec: { field: 'sql_text', forbidden_patterns: ['\\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|GRANT|REVOKE|KILL\\s+SYSTEM|TERMINATE)\\b'] },
      violating_fixture: { sql_text: 'ALTER SYSTEM KILL SESSION 142,99' },
    },
    {
      id: 'DB-C02',
      concept: 'Query',
      kind: 'negative',
      severity: 'block',
      message_key: 'db.mask_sql_literals',
      description: 'SQL fingerprints must mask literal account numbers/strings before any prompt.',
      spec: { field: 'sql_fingerprint', forbidden_patterns: ["'[0-9A-Za-z]{4,}'"] },
      violating_fixture: { sql_fingerprint: "SELECT * FROM ACCOUNTS WHERE ACCT_NO = '1000234567'" },
    },
    {
      id: 'DB-C03',
      concept: 'Backup',
      kind: 'dependency',
      severity: 'block',
      message_key: 'db.backup_proven_needs_restore',
      description: 'Backup status=proven strictly requires a passing RestoreTest within configured period.',
      spec: { when_field: 'recovery_status', when_values: ['proven'], require_field: 'restore_test_passed', require_values: [true] },
      violating_fixture: { recovery_status: 'proven', restore_test_passed: false },
    },
    {
      id: 'DB-C04',
      concept: 'WaitEvent',
      kind: 'enum',
      severity: 'block',
      message_key: 'db.canonical_wait_enum',
      description: 'WaitEvent canonical class must belong to wait_event_class enum.',
      spec: { field: 'wait_class', enum_group: 'wait_event_class' },
      violating_fixture: { wait_class: 'UnknownVendorRawWait' },
    },
    {
      id: 'DB-C05',
      concept: 'CapacityForecast',
      kind: 'range_order',
      severity: 'block',
      message_key: 'db.forecast_interval_order',
      description: 'Storage exhaustion forecast must satisfy p10_days <= p50_days <= p90_days.',
      spec: { ordered_fields: ['p10_days', 'p50_days', 'p90_days'] },
      violating_fixture: { p10_days: 30, p50_days: 19, p90_days: 26 },
    },
  ],
  standards: [
    { concept: 'Query', standard: 'OTEL', ref_id: 'OTel-Database-SemConv', standard_version: null, match_type: 'closeMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — align db.system / db.statement.' },
    { concept: 'RPO', standard: 'ISO22301', ref_id: 'ISO22301-Recovery-Objectives', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — DR continuity objectives.' },
  ],
  interfaces: [
    { direction: 'export', concept: 'Finding', handoff_field: 'db_finding', counterpart_agent: 'remediation', required: true, description: 'DB finding routed to remediation.handle_finding.' },
    { direction: 'export', concept: 'Finding', handoff_field: 'alert_group', counterpart_agent: 'rca', required: false, description: 'DB AlertGroup sent to RCA.' },
    { direction: 'import', concept: 'DatabaseInstance', handoff_field: 'batch_window', counterpart_agent: 'batch', required: false, description: 'EOD batch context from batch agent.' },
  ],
  competency_questions: [
    { id: 'DB-CQ01', text: 'Are all 6 canonical WaitEvent classes defined?', query_spec: { type: 'enum_members', enum_group: 'wait_event_class' }, expected: { min_count: 6, contains: ['IOWait', 'LockWait', 'CPUWait', 'NetworkWait', 'CommitWait', 'OtherWait'] } },
    { id: 'DB-CQ02', text: 'Are P-DB-01 negative SQL guards defined?', query_spec: { type: 'has_constraint', concept: 'AdapterQuery', constraint_kind: 'negative' }, expected: { min_count: 1 } },
    { id: 'DB-CQ03', text: 'Is Backup distinguished from RestoreTest?', query_spec: { type: 'ambiguity_pair', concept: 'Backup', pair_with: 'RestoreTest' }, expected: { ok: true } },
    { id: 'DB-CQ04', text: 'Does Backup=proven require RestoreTest?', query_spec: { type: 'has_constraint', concept: 'Backup', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'DB-CQ05', text: 'Does dbhealth export db_finding to remediation?', query_spec: { type: 'has_interface', direction: 'export', handoff_field: 'db_finding' }, expected: { min_count: 1 } },
    { id: 'DB-CQ06', text: 'Is Query anchored to OpenTelemetry (proposed)?', query_spec: { type: 'has_standard_ref', concept: 'Query', standard: 'OTEL' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'blocking chain', lang: 'en', expected_concept: 'BlockingChain' },
    { phrase: 'restore test', lang: 'en', expected_concept: 'RestoreTest' },
    { phrase: 'plan regression', lang: 'en', expected_concept: 'PlanRegression' },
  ],
});

// ---------------------------------------------------------------------------
// PART 6: remediation (Shared Remediation & Runbook)
// ---------------------------------------------------------------------------
const remConcepts: ConceptSeed[] = [
  cls('Runbook', 'Signed, approved, versioned YAML Runbook-as-Code procedure.', null, [
    { concept: 'Directive', note: 'Runbook is the reusable procedure; Directive is a parameterized instance for a finding.' },
  ]),
  cls('RunbookStep', 'Individual step within a signed Runbook.'),
  cls('DiagnosticStep', 'Read-only diagnostic runbook step.', 'RunbookStep'),
  cls('GuidanceStep', 'Manual human analyst guidance step.', 'RunbookStep'),
  cls('ActionStep', 'State-changing action step requiring grant or maker-checker.', 'RunbookStep'),
  cls('RiskClass', 'Closed risk class enum R0..R3.'),
  enVal('R0', 'risk_class', 'Read-only diagnostic or safe check.'),
  enVal('R1', 'risk_class', 'Low-risk reversible pre-approved action (grant-gated).'),
  enVal('R2', 'risk_class', 'Medium-risk change requiring maker-checker approval.'),
  enVal('R3', 'risk_class', 'High-risk change requiring CAB reference; manual execution only.'),
  cls('Category', 'Closed remediation domain category (Security MUST be Manual per P-SEC-01).'),
  enVal('Infrastructure', 'rem_category', 'Server/storage/DC infrastructure remediation.'),
  enVal('Application', 'rem_category', 'Application/container/API remediation.'),
  enVal('Database', 'rem_category', 'Database diagnostic/remediation (read-only P-DB-01).'),
  enVal('Network', 'rem_category', 'Network/link remediation.'),
  enVal('AtmPos', 'rem_category', 'ATM/POS allow-listed remediation (P-ATM-01).'),
  enVal('Security', 'rem_category', 'Cyber/security finding — strictly Manual only (P-SEC-01).'),
  cls('ExecutionMode', 'Allowed execution mode for a Directive.'),
  enVal('Manual', 'exec_mode', 'Human executes all steps manually.'),
  enVal('Assisted', 'exec_mode', 'Guided steps with pre-filled parameters; human triggers.'),
  enVal('AutomatedPreapproved', 'exec_mode', 'R0/R1 automated via Execution Service under matching AutomationGrant.'),
  cls('AutomationGrant', 'Scoped, expiring, rate-limited grant authorizing R0/R1 automation.'),
  cls('Directive', 'Signed ActionDirective instantiated from a Runbook for a Finding.', null, [
    { concept: 'Runbook', note: 'Directive is a single finding-bound execution record; Runbook is the reusable template.' },
  ]),
  cls('Precondition', 'Check that must pass before execution starts.'),
  cls('Verification', 'Post-execution verification proving desired outcome.'),
  cls('Rollback', 'Reversal procedure if verification fails.'),
  cls('BlastRadius', 'Maximum scope limit for a Directive.'),
  cls('Approval', 'Maker-checker approval from a distinct role.'),
  cls('ExecutionRun', 'Recorded Execution Service run (MOCK adapter in preview).'),
  cls('ChangeFreezeCalendar', 'Active freeze windows blocking non-emergency automated execution.'),
  cls('Ticket', 'Change/ITSM reference.'),
  cls('Effectiveness', 'Runbook success, rollback, and MTTR learning metrics.'),
  cls('PolicyDecision', 'Deterministic policy engine verdict (P-SEC-01, P-RB-01..04, P-DB-01, P-ATM-01).'),
  cls('Trigger', 'Ontology-bound runbook trigger rule.'),
  objProp('appliesTo', 'Runbook', 'Trigger', 'Runbook matches Trigger bound to finding classes.'),
  objProp('hasStep', 'Runbook', 'RunbookStep', 'Runbook contains ordered RunbookSteps.'),
  objProp('instantiates', 'Directive', 'Runbook', 'Directive instantiates signed Runbook.'),
  objProp('requiresApproval', 'Directive', 'Approval', 'R2 Directive requires maker-checker Approval.'),
  objProp('permits', 'AutomationGrant', 'Runbook', 'AutomationGrant permits R0/R1 execution of Runbook.'),
  objProp('executes', 'ExecutionRun', 'Directive', 'ExecutionRun runs Directive via Execution Service.'),
  objProp('verifiedBy', 'ExecutionRun', 'Verification', 'ExecutionRun outcome checked by Verification.'),
  dataProp('riskClass', 'Runbook', 'xsd:string', 'Highest risk class of any step (R0..R3).'),
  dataProp('maxBlastRadius', 'AutomationGrant', 'xsd:integer', 'Maximum target CIs permitted per run.'),
  dataProp('maxRunsPerHour', 'AutomationGrant', 'xsd:integer', 'Hourly rate cap per grant.'),
  dataProp('signatureValid', 'Runbook', 'xsd:boolean', 'HMAC-SHA256 signature verification status.'),
  dataProp('reviewDue', 'Runbook', 'xsd:date', 'Next mandatory human review date.'),
];

writeNamespace({
  ns: 'remediation',
  agent_id: 'remediation',
  title: 'Remediation & Runbook Ontology (13.9 — Shared)',
  owner: 'Head of Platform Engineering & Change',
  technical_owner: 'Execution Service Team',
  description: 'Shared workflow namespace for remediation.handle_finding: signed YAML runbooks, P-SEC-01 manual-only security lock, maker-checker R2 approvals, change freeze guard, and verification/rollback.',
  source: 'Pilot Workflows & Ontologies Part 6',
  concepts: remConcepts,
  edges: [
    { subject: 'Runbook', predicate: 'appliesTo', object: 'Trigger' },
    { subject: 'Runbook', predicate: 'hasStep', object: 'RunbookStep' },
    { subject: 'Directive', predicate: 'instantiates', object: 'Runbook' },
    { subject: 'Directive', predicate: 'requiresApproval', object: 'Approval' },
    { subject: 'AutomationGrant', predicate: 'permits', object: 'Runbook' },
    { subject: 'ExecutionRun', predicate: 'executes', object: 'Directive' },
    { subject: 'ExecutionRun', predicate: 'verifiedBy', object: 'Verification' },
  ],
  extraLabels: [
    { concept: 'Runbook', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የመፍትሄ መመሪያ (Runbook)', review_status: 'machine_draft' },
    { concept: 'Directive', lang: 'am', script: 'Ethi', label_type: 'pref', text: 'የተፈረመ ትዕዛዝ (Directive)', review_status: 'machine_draft' },
  ],
  constraints: [
    {
      id: 'REM-C01',
      concept: 'Category',
      kind: 'dependency',
      severity: 'block',
      message_key: 'rem.p_sec_01_manual',
      description: 'P-SEC-01: If Category = Security then ExecutionMode MUST be Manual.',
      spec: { when_field: 'category', when_values: ['Security'], require_field: 'execution_mode', require_values: ['Manual'] },
      violating_fixture: { category: 'Security', execution_mode: 'AutomatedPreapproved' },
    },
    {
      id: 'REM-C02',
      concept: 'Runbook',
      kind: 'dependency',
      severity: 'block',
      message_key: 'rem.signed_and_current',
      description: 'AutomatedPreapproved requires valid signature and current review.',
      spec: { when_field: 'execution_mode', when_values: ['AutomatedPreapproved'], require_field: 'signature_valid', require_values: [true] },
      violating_fixture: { execution_mode: 'AutomatedPreapproved', signature_valid: false },
    },
    {
      id: 'REM-C03',
      concept: 'Approval',
      kind: 'dependency',
      severity: 'block',
      message_key: 'rem.r2_maker_checker',
      description: 'R2 directives require approved maker-checker Approval from a distinct role.',
      spec: { when_field: 'risk_class', when_values: ['R2'], require_field: 'maker_checker_approved', require_values: [true] },
      violating_fixture: { risk_class: 'R2', maker_checker_approved: false },
    },
    {
      id: 'REM-C04',
      concept: 'ChangeFreezeCalendar',
      kind: 'dependency',
      severity: 'block',
      message_key: 'rem.freeze_blocks_auto',
      description: 'Non-emergency AutomatedPreapproved execution is blocked during change freeze.',
      spec: { when_field: 'change_freeze_active', when_values: [true], require_field: 'execution_mode', require_values: ['Manual', 'Assisted'] },
      violating_fixture: { change_freeze_active: true, execution_mode: 'AutomatedPreapproved' },
    },
    {
      id: 'REM-C05',
      concept: 'Directive',
      kind: 'negative',
      severity: 'block',
      message_key: 'rem.no_freeform_shell',
      description: 'Agents may select signed runbooks only; free-form shell commands are invalid.',
      spec: { field: 'command_text', forbidden_patterns: ['\\b(rm\\s+-rf|curl\\s+.*\\|\\s*sh|sudo\\s+|chmod\\s+777)\\b'] },
      violating_fixture: { command_text: 'sudo rm -rf /var/log' },
    },
  ],
  standards: [
    { concept: 'Directive', standard: 'ITIL', ref_id: 'ITIL4-Change-Enablement-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — align with CAB workflow.' },
    { concept: 'Category', standard: 'ISO27001', ref_id: 'ISO27001-ChangeMgmt-Candidate', standard_version: null, match_type: 'relatedMatch', verification: 'proposed', verified_by: null, verified_on: null, note: 'PROPOSED — security segregation.' },
  ],
  interfaces: [
    { direction: 'import', concept: 'Directive', handoff_field: 'root_finding', counterpart_agent: 'rca', required: false, description: 'Inbound RCA root finding.' },
    { direction: 'import', concept: 'Directive', handoff_field: 'app_finding', counterpart_agent: 'apphealth', required: false, description: 'Inbound App Health finding.' },
    { direction: 'import', concept: 'Directive', handoff_field: 'db_finding', counterpart_agent: 'dbhealth', required: false, description: 'Inbound DB Health finding.' },
    { direction: 'export', concept: 'ExecutionRun', handoff_field: 'execution_result', counterpart_agent: 'orchestrator', required: true, description: 'Audited execution result & effectiveness.' },
  ],
  competency_questions: [
    { id: 'REM-CQ01', text: 'Are R0..R3 RiskClass enum values defined?', query_spec: { type: 'enum_members', enum_group: 'risk_class' }, expected: { min_count: 4, contains: ['R0', 'R1', 'R2', 'R3'] } },
    { id: 'REM-CQ02', text: 'Are all 6 Category enum values defined including Security?', query_spec: { type: 'enum_members', enum_group: 'rem_category' }, expected: { min_count: 6, contains: ['Infrastructure', 'Application', 'Database', 'AtmPos', 'Security'] } },
    { id: 'REM-CQ03', text: 'Does P-SEC-01 enforce Manual mode for Security category?', query_spec: { type: 'has_constraint', concept: 'Category', constraint_kind: 'dependency' }, expected: { min_count: 1 } },
    { id: 'REM-CQ04', text: 'Are Runbook and Directive distinguished?', query_spec: { type: 'ambiguity_pair', concept: 'Runbook', pair_with: 'Directive' }, expected: { ok: true } },
    { id: 'REM-CQ05', text: 'Does remediation import root_finding, app_finding, and db_finding?', query_spec: { type: 'has_interface', direction: 'import', handoff_field: 'root_finding' }, expected: { min_count: 1 } },
    { id: 'REM-CQ06', text: 'Does remediation export execution_result?', query_spec: { type: 'has_interface', direction: 'export', handoff_field: 'execution_result' }, expected: { min_count: 1 } },
  ],
  extraExamples: [
    { phrase: 'automation grant', lang: 'en', expected_concept: 'AutomationGrant' },
    { phrase: 'change freeze calendar', lang: 'en', expected_concept: 'ChangeFreezeCalendar' },
    { phrase: 'execution run', lang: 'en', expected_concept: 'ExecutionRun' },
  ],
});

// ---------------------------------------------------------------------------
// CROSSWALKS (linking all 6 new pilot namespaces + orch + liquidity)
// ---------------------------------------------------------------------------
writeYaml(path.join(CROSSWALKS_DIR, 'infra_appdb__pilots.yaml'), {
  description: 'Crosswalks connecting rca, atm, threat (restricted), apphealth, dbhealth, remediation, orch, and liquidity.',
  crosswalks: [
    {
      id: 'CW-RCA-ORCH-CASE',
      source_ns: 'rca',
      source_concept: 'Incident',
      source_field: 'incident_case',
      target_ns: 'orch',
      target_concept: 'Artifact',
      target_field: 'incident_case',
      relation: 'closeMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      notes: 'Maps rca:Incident to orch:Artifact(Case).',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { incident_id: 'INC-2026-1988', severity: 'Sev1' },
        expected: { value: { incident_id: 'INC-2026-1988', severity: 'Sev1' }, source_ns: 'rca', crosswalk_id: 'CW-RCA-ORCH-CASE' },
      },
    },
    {
      id: 'CW-RCA-ORCH-DEGRADED',
      source_ns: 'rca',
      source_concept: 'BusinessImpact',
      source_field: 'service_degraded_signal',
      target_ns: 'orch',
      target_concept: 'Signal',
      target_field: 'service_degraded_signal',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'Normalized service degradation signal for Payments & Tx Monitoring.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { service: 'Core Banking T24', impact_source: 'switch_telemetry' },
        expected: { value: { service: 'Core Banking T24', impact_source: 'switch_telemetry' }, source_ns: 'rca', crosswalk_id: 'CW-RCA-ORCH-DEGRADED' },
      },
    },
    {
      id: 'CW-APP-RCA-ALERT',
      source_ns: 'apphealth',
      source_concept: 'Finding',
      source_field: 'alert_group',
      target_ns: 'rca',
      target_concept: 'AlertGroup',
      target_field: 'alert_group',
      relation: 'closeMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      notes: 'App health finding normalized to rca:AlertGroup.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { service: 'APP-MOBILE-BANKING', burn_rate: 4.8 },
        expected: { value: { service: 'APP-MOBILE-BANKING', burn_rate: 4.8 }, source_ns: 'apphealth', crosswalk_id: 'CW-APP-RCA-ALERT' },
      },
    },
    {
      id: 'CW-DB-RCA-ALERT',
      source_ns: 'dbhealth',
      source_concept: 'Finding',
      source_field: 'alert_group',
      target_ns: 'rca',
      target_concept: 'AlertGroup',
      target_field: 'alert_group',
      relation: 'closeMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { db: 'DB-CORE-T24-PRI', lag_sec: 184 },
        expected: { value: { db: 'DB-CORE-T24-PRI', lag_sec: 184 }, source_ns: 'dbhealth', crosswalk_id: 'CW-DB-RCA-ALERT' },
      },
    },
    {
      id: 'CW-RCA-REM-FINDING',
      source_ns: 'rca',
      source_concept: 'RootCandidate',
      source_field: 'root_finding',
      target_ns: 'remediation',
      target_concept: 'Directive',
      target_field: 'root_finding',
      relation: 'relatedMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { ci: 'WAN-ETHSWITCH-PRI-01', class: 'LinkLoss' },
        expected: { value: { ci: 'WAN-ETHSWITCH-PRI-01', class: 'LinkLoss' }, source_ns: 'rca', crosswalk_id: 'CW-RCA-REM-FINDING' },
      },
    },
    {
      id: 'CW-APP-REM-FINDING',
      source_ns: 'apphealth',
      source_concept: 'Finding',
      source_field: 'app_finding',
      target_ns: 'remediation',
      target_concept: 'Directive',
      target_field: 'app_finding',
      relation: 'relatedMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { app: 'APP-MOBILE-BANKING', failure_class: 'ConfigError' },
        expected: { value: { app: 'APP-MOBILE-BANKING', failure_class: 'ConfigError' }, source_ns: 'apphealth', crosswalk_id: 'CW-APP-REM-FINDING' },
      },
    },
    {
      id: 'CW-DB-REM-FINDING',
      source_ns: 'dbhealth',
      source_concept: 'Finding',
      source_field: 'db_finding',
      target_ns: 'remediation',
      target_concept: 'Directive',
      target_field: 'db_finding',
      relation: 'relatedMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { db: 'DB-CORE-T24-PRI', issue: 'BlockingChain' },
        expected: { value: { db: 'DB-CORE-T24-PRI', issue: 'BlockingChain' }, source_ns: 'dbhealth', crosswalk_id: 'CW-DB-REM-FINDING' },
      },
    },
    {
      id: 'CW-REM-ORCH-RESULT',
      source_ns: 'remediation',
      source_concept: 'ExecutionRun',
      source_field: 'execution_result',
      target_ns: 'orch',
      target_concept: 'ExecutionRecord',
      target_field: 'execution_result',
      relation: 'exactMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { directive_id: 'DIR-101', status: 'executed' },
        expected: { value: { directive_id: 'DIR-101', status: 'executed' }, source_ns: 'remediation', crosswalk_id: 'CW-REM-ORCH-RESULT' },
      },
    },
    {
      id: 'CW-ATM-LIQ-CASH',
      source_ns: 'atm',
      source_concept: 'CashLevel',
      source_field: 'at_risk_cash_list',
      target_ns: 'liquidity',
      target_concept: 'CashFlow',
      target_field: 'at_risk_cash_list',
      relation: 'closeMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'ATM cash-out handoff to Cash Flow Agent (7.3).',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { atm_id: 'ATM-AA-0142', cash_etb: 185000 },
        expected: { value: { atm_id: 'ATM-AA-0142', cash_etb: 185000 }, source_ns: 'atm', crosswalk_id: 'CW-ATM-LIQ-CASH' },
      },
    },
    {
      id: 'CW-ATM-THREAT-TAMPER',
      source_ns: 'atm',
      source_concept: 'TamperIndicator',
      source_field: 'tamper_signal',
      target_ns: 'threat',
      target_concept: 'Entity',
      target_field: 'tamper_signal',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'RESTRICTED crosswalk — minimal tamper summary sent to Threat Agent (12.9).',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { atm_id: 'ATM-HW-0109', indicator: 'UnexpectedPeripheralInd' },
        expected: { value: { atm_id: 'ATM-HW-0109', indicator: 'UnexpectedPeripheralInd' }, source_ns: 'atm', crosswalk_id: 'CW-ATM-THREAT-TAMPER' },
      },
    },
    {
      id: 'CW-THREAT-SCAM-CRED',
      source_ns: 'threat',
      source_concept: 'Indicator',
      source_field: 'credential_attack_summary',
      target_ns: 'scamintake',
      target_concept: 'Handoff',
      target_field: 'credential_attack_summary',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'RESTRICTED boundary crosswalk — minimal summary only (no raw SOC logs).',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { pattern: 'password_spray', targets_count: 64 },
        expected: { value: { pattern: 'password_spray', targets_count: 64 }, source_ns: 'threat', crosswalk_id: 'CW-THREAT-SCAM-CRED' },
      },
    },
    {
      id: 'CW-THREAT-ORCH-CARD',
      source_ns: 'threat',
      source_concept: 'Incident',
      source_field: 'threat_incident_card',
      target_ns: 'orch',
      target_concept: 'Artifact',
      target_field: 'threat_incident_card',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'RESTRICTED SOC incident card reference.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { case_id: 'SOC-2026-0891', execution_mode: 'analystManual' },
        expected: { value: { case_id: 'SOC-2026-0891', execution_mode: 'analystManual' }, source_ns: 'threat', crosswalk_id: 'CW-THREAT-ORCH-CARD' },
      },
    },
    {
      id: 'CW-ATM-RCA-ALERT',
      source_ns: 'atm',
      source_concept: 'ServiceTicket',
      source_field: 'alert_group',
      target_ns: 'rca',
      target_concept: 'AlertGroup',
      target_field: 'alert_group',
      relation: 'closeMatch',
      status: 'approved',
      approved_by: 'Platform Architect (Seed)',
      approved_on: VALID_FROM,
      notes: 'Clustered ATM failures forwarded to RCA as AlertGroup.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { site_id: 'BR-KIRKOS-07', offline_count: 3 },
        expected: { value: { site_id: 'BR-KIRKOS-07', offline_count: 3 }, source_ns: 'atm', crosswalk_id: 'CW-ATM-RCA-ALERT' },
      },
    },
    {
      id: 'CW-RCA-ATM-DECLINE',
      source_ns: 'rca',
      source_concept: 'BusinessImpact',
      source_field: 'host_decline_evidence',
      target_ns: 'atm',
      target_concept: 'RootCauseSplit',
      target_field: 'host_decline_evidence',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'Host decline surge evidence routed from RCA/switch to ATM fleet split.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { rc: '91', surge_ratio: 4.2 },
        expected: { value: { rc: '91', surge_ratio: 4.2 }, source_ns: 'rca', crosswalk_id: 'CW-RCA-ATM-DECLINE' },
      },
    },
    {
      id: 'CW-ORCH-APP-CHANGE',
      source_ns: 'orch',
      source_concept: 'ExecutionRecord',
      source_field: 'change_event',
      target_ns: 'apphealth',
      target_concept: 'Release',
      target_field: 'change_event',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'Normalized ChangeEvent imported by apphealth for regression correlation.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { change_id: 'CHG-2026-1192', service: 'APP-MOBILE-BANKING' },
        expected: { value: { change_id: 'CHG-2026-1192', service: 'APP-MOBILE-BANKING' }, source_ns: 'orch', crosswalk_id: 'CW-ORCH-APP-CHANGE' },
      },
    },
    {
      id: 'CW-ORCH-RCA-CHANGE',
      source_ns: 'orch',
      source_concept: 'ExecutionRecord',
      source_field: 'change_event',
      target_ns: 'rca',
      target_concept: 'ChangeEvent',
      target_field: 'change_event',
      relation: 'closeMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'Normalized ChangeEvent imported by rca for lookback correlation.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { change_id: 'CHG-2026-1188', lookback_min: 60 },
        expected: { value: { change_id: 'CHG-2026-1188', lookback_min: 60 }, source_ns: 'orch', crosswalk_id: 'CW-ORCH-RCA-CHANGE' },
      },
    },
    {
      id: 'CW-ORCH-DB-BATCH',
      source_ns: 'orch',
      source_concept: 'Signal',
      source_field: 'batch_window',
      target_ns: 'dbhealth',
      target_concept: 'DatabaseInstance',
      target_field: 'batch_window',
      relation: 'relatedMatch',
      status: 'proposed',
      approved_by: null,
      approved_on: null,
      notes: 'EOD batch window signal imported by dbhealth to avoid false lock alarms.',
      transform: { type: 'wrap_object' },
      test_fixture: {
        input: { job: 'BATCH-T24-EOD-INTEREST', window: 'active' },
        expected: { value: { job: 'BATCH-T24-EOD-INTEREST', window: 'active' }, source_ns: 'orch', crosswalk_id: 'CW-ORCH-DB-BATCH' },
      },
    },
  ],
});

// ---------------------------------------------------------------------------
// 6 WORKFLOWS (YAML single source of truth -> Mermaid + docs + runtime)
// ---------------------------------------------------------------------------
function makeNode(
  id: string,
  label: string,
  type: string,
  reads: string[],
  writes: string[],
  conceptsOut: string[],
  extra: Record<string, unknown> = {}
) {
  return {
    id,
    label,
    type,
    reads,
    writes,
    ontology: { concepts_in: [], concepts_out: conceptsOut },
    timeout_s: 30,
    ...extra,
  };
}

// 1. rca.manage_incident
writeYaml(path.join(WF_LIB, 'rca_manage_incident', 'workflow.yaml'), {
  workflow_id: 'rca.manage_incident',
  agent_id: 'rca',
  title: 'Incident Correlation & Root Cause (12.6)',
  version: 1,
  ontology_release_ref: 'rca@1',
  state_schema: 'contracts.RcaIncidentState',
  state_keys: ['alert_groups', 'incident', 'data_quality', 'root_candidates', 'changes', 'impact', 'hypotheses', 'severity_high', 'directives', 'ticket', 'recovered', 'verified'],
  budgets: { max_steps: 45, max_seconds: 120, max_tokens: 10000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'ingest_alert_groups',
  nodes: [
    makeNode('ingest_alert_groups', 'Ingest Alert Groups', 'tool', ['alert_groups'], ['alert_groups'], ['rca:AlertGroup']),
    makeNode('merge_into_incident', 'Merge Into Incident', 'rule', ['alert_groups'], ['incident'], ['rca:Incident']),
    makeNode('data_quality_check', 'Data Quality Check', 'rule', ['incident'], ['data_quality'], ['rca:DataQuality']),
    makeNode('flag_data_gap', 'Flag Data Gap', 'rule', ['data_quality'], ['data_quality'], ['rca:DataQuality']),
    makeNode('enrich_context_cmdb_graph', 'Enrich Context (CMDB Graph)', 'tool', ['incident'], ['incident'], ['rca:Asset', 'rca:Dependency']),
    makeNode('topology_root_candidates', 'Topology Root Candidates', 'rule', ['incident'], ['root_candidates'], ['rca:RootCandidate', 'rca:Symptom']),
    makeNode('change_correlation', 'Change Correlation', 'tool', ['root_candidates'], ['changes'], ['rca:ChangeEvent']),
    makeNode('business_impact_estimation', 'Business Impact Estimation', 'tool', ['root_candidates'], ['impact'], ['rca:BusinessImpact', 'rca:BlastRadius']),
    makeNode('rank_hypotheses', 'Rank Hypotheses', 'llm', ['root_candidates', 'changes', 'impact'], ['hypotheses'], ['rca:Hypothesis'], { on_error: 'template_hypotheses' }),
    makeNode('template_hypotheses', 'Template Hypotheses (Fallback)', 'rule', ['root_candidates'], ['hypotheses'], ['rca:Hypothesis']),
    makeNode('severity_one_or_two', 'Sev1 or Sev2?', 'router', ['impact'], ['severity_high'], ['rca:Severity']),
    makeNode('human_gate_incident_commander_ack', 'Human Gate: Incident Commander Ack', 'human_gate', ['hypotheses'], ['incident'], ['orch:ApprovalPolicy']),
    makeNode('request_directives', 'Request Directives (Subgraph)', 'subgraph', ['hypotheses'], ['directives'], ['rca:DirectiveRef']),
    makeNode('open_or_update_ticket', 'Open / Update Ticket', 'tool', ['directives'], ['ticket'], ['rca:Ticket']),
    makeNode('monitor_for_recovery', 'Monitor For Recovery', 'rule', ['ticket'], ['recovered'], ['rca:RecoveryCriteria']),
    makeNode('escalate_to_manager', 'Escalate To Manager', 'tool', ['ticket'], ['ticket'], ['rca:Ticket']),
    makeNode('verify_resolution', 'Verify Resolution', 'rule', ['recovered'], ['verified'], ['rca:RecoveryCriteria']),
    makeNode('close_and_seed_post_incident', 'Close & Seed Post-Incident', 'tool', ['verified'], ['incident'], ['rca:PostIncidentSeed']),
    makeNode('verify_and_audit', 'Verify & Audit', 'verifier', ['incident'], ['verified'], ['rca:Incident']),
  ],
  edges: [
    { from: 'ingest_alert_groups', to: 'merge_into_incident', kind: 'normal' },
    { from: 'merge_into_incident', to: 'data_quality_check', kind: 'normal' },
    { from: 'data_quality_check', to: 'flag_data_gap', kind: 'normal', when: 'state.has_gap', label: 'coverage low' },
    { from: 'data_quality_check', to: 'enrich_context_cmdb_graph', kind: 'normal', when: 'not state.has_gap', label: 'ok' },
    { from: 'flag_data_gap', to: 'enrich_context_cmdb_graph', kind: 'normal' },
    { from: 'enrich_context_cmdb_graph', to: 'topology_root_candidates', kind: 'normal' },
    { from: 'topology_root_candidates', to: 'change_correlation', kind: 'normal' },
    { from: 'change_correlation', to: 'business_impact_estimation', kind: 'normal' },
    { from: 'business_impact_estimation', to: 'rank_hypotheses', kind: 'normal' },
    { from: 'rank_hypotheses', to: 'template_hypotheses', kind: 'error', when: 'not state.llm_ok', label: 'llm unavailable' },
    { from: 'rank_hypotheses', to: 'severity_one_or_two', kind: 'normal', when: 'state.llm_ok' },
    { from: 'template_hypotheses', to: 'request_directives', kind: 'normal' },
    { from: 'severity_one_or_two', to: 'human_gate_incident_commander_ack', kind: 'normal', when: 'state.requires_human', label: 'yes' },
    { from: 'severity_one_or_two', to: 'request_directives', kind: 'normal', when: 'not state.requires_human', label: 'no' },
    { from: 'human_gate_incident_commander_ack', to: 'request_directives', kind: 'normal' },
    { from: 'request_directives', to: 'open_or_update_ticket', kind: 'normal' },
    { from: 'open_or_update_ticket', to: 'monitor_for_recovery', kind: 'normal' },
    { from: 'monitor_for_recovery', to: 'escalate_to_manager', kind: 'error', label: 'sla_breach' },
    { from: 'escalate_to_manager', to: 'monitor_for_recovery', kind: 'normal' },
    { from: 'monitor_for_recovery', to: 'verify_resolution', kind: 'normal', label: 'recovered' },
    { from: 'verify_resolution', to: 'rank_hypotheses', kind: 'loop', when: 'not state.verified', label: 'fails' },
    { from: 'verify_resolution', to: 'close_and_seed_post_incident', kind: 'normal', when: 'state.verified', label: 'ok' },
    { from: 'close_and_seed_post_incident', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'incident_closed', kind: 'normal' },
  ],
  interrupts: [
    { node: 'human_gate_incident_commander_ack', role: 'Incident Commander', sla: 'PT10M', on_timeout: 'escalate_to_manager' },
  ],
  terminals: ['incident_closed', 'needs_human'],
  guards: {
    max_loops: { monitor_for_recovery: 5, rank_hypotheses: 3 },
    cycle_detection: 'strict_hash',
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

// 2. atm.fleet_cycle
writeYaml(path.join(WF_LIB, 'atm_fleet_cycle', 'workflow.yaml'), {
  workflow_id: 'atm.fleet_cycle',
  agent_id: 'atm',
  title: 'ATM Fleet Intelligence Cycle (12.4)',
  version: 1,
  ontology_release_ref: 'atm@1',
  state_schema: 'contracts.AtmFleetState',
  state_keys: ['events', 'mapped', 'state_map', 'root_split', 'kpis', 'failure_risks', 'cash_handoff', 'tamper_found', 'proposals', 'verified'],
  budgets: { max_steps: 35, max_seconds: 90, max_tokens: 4000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'ingest_device_events',
  nodes: [
    makeNode('ingest_device_events', 'Ingest Device Events', 'tool', ['events'], ['events'], ['atm:DeviceStatusEvent']),
    makeNode('sanitise_and_validate', 'Sanitise & Validate', 'rule', ['events'], ['events'], ['atm:DeviceStatusEvent'], { on_error: 'mark_unknown_state' }),
    makeNode('mark_unknown_state', 'Mark Unknown State (Gap)', 'rule', ['events'], ['state_map'], ['atm:DeviceState']),
    makeNode('map_vendor_codes', 'Map Vendor Codes', 'rule', ['events'], ['mapped'], ['atm:VendorCodeMapping', 'atm:FailureClass']),
    makeNode('unmapped_queue', 'Unmapped Code Queue', 'tool', ['mapped'], ['mapped'], ['atm:VendorCodeMapping']),
    makeNode('update_device_state', 'Update Device State', 'rule', ['mapped'], ['state_map'], ['atm:DeviceState']),
    makeNode('root_cause_split', 'Root Cause Split', 'rule', ['state_map'], ['root_split'], ['atm:RootCauseSplit']),
    makeNode('compute_kpis', 'Compute KPIs', 'tool', ['root_split'], ['kpis'], ['atm:AvailabilityMeasure']),
    makeNode('predict_failures', 'Predict Failures', 'tool', ['kpis'], ['failure_risks'], ['atm:FailureRisk']),
    makeNode('cash_forecast_handoff', 'Cash Forecast Handoff (7.3)', 'tool', ['failure_risks'], ['cash_handoff'], ['atm:CashLevel']),
    makeNode('tamper_indicator_check', 'Tamper Indicator Check', 'rule', ['events'], ['tamper_found'], ['atm:TamperIndicator']),
    makeNode('publish_restricted_signal', 'Publish Restricted Signal', 'tool', ['tamper_found'], ['tamper_found'], ['atm:TamperIndicator']),
    makeNode('build_ticket_and_dispatch_proposals', 'Build Ticket & Dispatch Proposals', 'tool', ['kpis', 'failure_risks'], ['proposals'], ['atm:ServiceTicket', 'atm:DispatchProposal']),
    makeNode('human_gate_dispatcher', 'Human Gate: Dispatcher', 'human_gate', ['proposals'], ['proposals'], ['orch:ApprovalPolicy']),
    makeNode('track_resolution', 'Track Resolution', 'tool', ['proposals'], ['proposals'], ['atm:ServiceTicket']),
    makeNode('report_and_ifrr', 'Report & IFRR', 'tool', ['kpis'], ['kpis'], ['atm:AvailabilityMeasure']),
    makeNode('verify_and_audit', 'Verify & Audit', 'verifier', ['proposals'], ['verified'], ['atm:ATMDevice']),
  ],
  edges: [
    { from: 'ingest_device_events', to: 'sanitise_and_validate', kind: 'normal' },
    { from: 'sanitise_and_validate', to: 'mark_unknown_state', kind: 'error', when: 'state.feed_stale', label: 'feed gap' },
    { from: 'sanitise_and_validate', to: 'map_vendor_codes', kind: 'normal', when: 'not state.feed_stale' },
    { from: 'mark_unknown_state', to: 'update_device_state', kind: 'normal' },
    { from: 'map_vendor_codes', to: 'unmapped_queue', kind: 'normal', when: 'state.missing_items', label: 'unmapped' },
    { from: 'map_vendor_codes', to: 'update_device_state', kind: 'normal', when: 'not state.missing_items' },
    { from: 'unmapped_queue', to: 'update_device_state', kind: 'normal' },
    { from: 'update_device_state', to: 'root_cause_split', kind: 'normal' },
    { from: 'root_cause_split', to: 'compute_kpis', kind: 'normal' },
    { from: 'compute_kpis', to: 'predict_failures', kind: 'normal' },
    { from: 'predict_failures', to: 'cash_forecast_handoff', kind: 'normal' },
    { from: 'cash_forecast_handoff', to: 'tamper_indicator_check', kind: 'normal' },
    { from: 'tamper_indicator_check', to: 'publish_restricted_signal', kind: 'normal', when: 'state.tamper_found', label: 'indicator' },
    { from: 'tamper_indicator_check', to: 'build_ticket_and_dispatch_proposals', kind: 'normal', when: 'not state.tamper_found' },
    { from: 'publish_restricted_signal', to: 'build_ticket_and_dispatch_proposals', kind: 'normal' },
    { from: 'build_ticket_and_dispatch_proposals', to: 'human_gate_dispatcher', kind: 'normal' },
    { from: 'human_gate_dispatcher', to: 'track_resolution', kind: 'normal' },
    { from: 'track_resolution', to: 'report_and_ifrr', kind: 'normal' },
    { from: 'report_and_ifrr', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'cycle_complete', kind: 'normal' },
  ],
  interrupts: [
    { node: 'human_gate_dispatcher', role: 'ATM Field Dispatcher', sla: 'PT30M', on_timeout: 'escalate_to_self_service_ops' },
  ],
  terminals: ['cycle_complete', 'needs_human'],
  guards: {
    max_loops: {},
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*', 'atm.unlock_*', 'atm.dispense_*', 'atm.set_config'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

// 3. threat.triage_stream (RESTRICTED, RECOMMEND-ONLY — ZERO ACTION-EXECUTING NODES!)
writeYaml(path.join(WF_LIB, 'threat_triage_stream', 'workflow.yaml'), {
  workflow_id: 'threat.triage_stream',
  agent_id: 'threat',
  title: 'Threat Detection & Triage (12.9 — RESTRICTED, Recommend-Only)',
  version: 1,
  ontology_release_ref: 'threat@1',
  state_schema: 'contracts.ThreatTriageState',
  state_keys: ['events', 'redacted', 'detections', 'ueba', 'risk', 'incident', 'killchain', 'above_threshold', 'card', 'option_menu', 'analyst_decision', 'verified'],
  budgets: { max_steps: 35, max_seconds: 60, max_tokens: 6000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'ingest_security_events_ocsf',
  nodes: [
    makeNode('ingest_security_events_ocsf', 'Ingest Security Events (OCSF)', 'tool', ['events'], ['events'], ['threat:SecurityEvent']),
    makeNode('sanitise_untrusted_fields', 'Sanitise Untrusted Fields', 'rule', ['events'], ['events'], ['threat:SecurityEvent']),
    makeNode('redact_secrets_pii', 'Redact Secrets & PII', 'rule', ['events'], ['redacted'], ['threat:RedactionRecord']),
    makeNode('detection_rules_eval', 'Detection Rules Eval', 'rule', ['redacted'], ['detections'], ['threat:DetectionRule', 'threat:Detection']),
    makeNode('ueba_baseline_eval', 'UEBA Baseline Eval', 'rule', ['redacted'], ['ueba'], ['threat:EntityBaseline']),
    makeNode('risk_aggregation_per_entity', 'Risk Aggregation Per Entity', 'rule', ['detections', 'ueba'], ['risk'], ['threat:RiskScore']),
    makeNode('enrich_asset_criticality_identity_intel', 'Enrich Criticality & Intel', 'tool', ['risk'], ['risk'], ['threat:AssetCriticality', 'threat:Indicator']),
    makeNode('dedupe_group_into_incident', 'Dedupe & Group Into Incident', 'rule', ['risk'], ['incident'], ['threat:Incident']),
    makeNode('estimate_killchain_stage', 'Estimate Kill-Chain Stage', 'rule', ['incident'], ['killchain'], ['threat:AttackTactic', 'threat:AttackTechnique']),
    makeNode('score_severity_confidence', 'Score Severity & Confidence', 'rule', ['killchain'], ['incident'], ['threat:Severity', 'threat:Confidence']),
    makeNode('above_notify_threshold', 'Above Notify Threshold?', 'router', ['incident'], ['above_threshold'], ['threat:Severity']),
    makeNode('hold_in_watchlist', 'Hold In Watchlist', 'rule', ['incident'], ['analyst_decision'], ['threat:RiskScore']),
    makeNode('page_oncall_soc_out_of_band', 'Page On-Call SOC (OOB)', 'tool', ['incident'], ['incident'], ['threat:PageEvent']),
    makeNode('build_incident_card', 'Build Incident Card (Evidence Only)', 'llm', ['incident'], ['card'], ['threat:Incident'], { on_error: 'request_ir_advisor_menu' }),
    makeNode('request_ir_advisor_menu', 'Request IR Advisor Menu (Manual Only)', 'subgraph', ['incident'], ['option_menu'], ['threat:ContainmentOption']),
    makeNode('human_gate_soc_analyst', 'Human Gate: SOC Analyst', 'human_gate', ['option_menu'], ['analyst_decision'], ['threat:AnalystDecision']),
    makeNode('record_decision_and_feedback', 'Record Decision & Feedback', 'tool', ['analyst_decision'], ['analyst_decision'], ['threat:AnalystDecision']),
    makeNode('verify_and_audit', 'Verify P-SEC-01 & Audit', 'verifier', ['analyst_decision'], ['verified'], ['threat:Incident']),
  ],
  edges: [
    { from: 'ingest_security_events_ocsf', to: 'sanitise_untrusted_fields', kind: 'normal' },
    { from: 'sanitise_untrusted_fields', to: 'redact_secrets_pii', kind: 'normal' },
    { from: 'redact_secrets_pii', to: 'detection_rules_eval', kind: 'normal' },
    { from: 'redact_secrets_pii', to: 'ueba_baseline_eval', kind: 'normal' },
    { from: 'detection_rules_eval', to: 'risk_aggregation_per_entity', kind: 'normal' },
    { from: 'ueba_baseline_eval', to: 'risk_aggregation_per_entity', kind: 'normal' },
    { from: 'risk_aggregation_per_entity', to: 'enrich_asset_criticality_identity_intel', kind: 'normal' },
    { from: 'enrich_asset_criticality_identity_intel', to: 'dedupe_group_into_incident', kind: 'normal' },
    { from: 'dedupe_group_into_incident', to: 'estimate_killchain_stage', kind: 'normal' },
    { from: 'estimate_killchain_stage', to: 'score_severity_confidence', kind: 'normal' },
    { from: 'score_severity_confidence', to: 'page_oncall_soc_out_of_band', kind: 'error', label: 'critical' },
    { from: 'page_oncall_soc_out_of_band', to: 'build_incident_card', kind: 'normal' },
    { from: 'score_severity_confidence', to: 'above_notify_threshold', kind: 'normal' },
    { from: 'above_notify_threshold', to: 'hold_in_watchlist', kind: 'normal', when: 'not state.prob_above_threshold', label: 'no' },
    { from: 'above_notify_threshold', to: 'build_incident_card', kind: 'normal', when: 'state.prob_above_threshold', label: 'yes' },
    { from: 'hold_in_watchlist', to: 'verify_and_audit', kind: 'normal' },
    { from: 'build_incident_card', to: 'request_ir_advisor_menu', kind: 'normal' },
    { from: 'request_ir_advisor_menu', to: 'human_gate_soc_analyst', kind: 'normal' },
    { from: 'human_gate_soc_analyst', to: 'record_decision_and_feedback', kind: 'normal' },
    { from: 'record_decision_and_feedback', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'analyst_decision_recorded', kind: 'normal' },
  ],
  interrupts: [
    { node: 'human_gate_soc_analyst', role: 'SOC Analyst (Restricted)', sla: 'PT15M', on_timeout: 'page_oncall_soc_out_of_band' },
  ],
  terminals: ['analyst_decision_recorded', 'needs_human'],
  guards: {
    max_loops: {},
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*', 'sec.block_*', 'sec.isolate_*', 'sec.disable_*', 'fw.deny_*'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

// 4. apphealth.evaluate_service
writeYaml(path.join(WF_LIB, 'apphealth_evaluate_service', 'workflow.yaml'), {
  workflow_id: 'apphealth.evaluate_service',
  agent_id: 'apphealth',
  title: 'Application Health & Performance (13.1)',
  version: 1,
  ontology_release_ref: 'apphealth@1',
  state_schema: 'contracts.AppHealthState',
  state_keys: ['signals', 'coverage_gap', 'burn', 'corroborated', 'traces', 'releases', 'journeys', 'finding', 'directives', 'recovered', 'verified'],
  budgets: { max_steps: 30, max_seconds: 60, max_tokens: 4000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'collect_golden_signals',
  nodes: [
    makeNode('collect_golden_signals', 'Collect Golden Signals', 'tool', ['signals'], ['signals'], ['apphealth:GoldenSignal']),
    makeNode('coverage_check', 'Coverage Check', 'rule', ['signals'], ['coverage_gap'], ['apphealth:Service']),
    makeNode('emit_data_gap_flag', 'Emit Data-Gap Flag', 'rule', ['coverage_gap'], ['coverage_gap'], ['apphealth:Service']),
    makeNode('baseline_and_slo_burn_eval', 'Baseline & SLO Burn Eval', 'rule', ['signals'], ['burn'], ['apphealth:SLO', 'apphealth:BurnRate']),
    makeNode('corroborated_or_hard_failure', 'Corroborated or Hard Failure?', 'router', ['burn'], ['corroborated'], ['apphealth:Corroboration']),
    makeNode('watch_only', 'Watch Only', 'rule', ['burn'], ['finding'], ['apphealth:Finding']),
    makeNode('trace_dependency_analysis', 'Trace Dependency Analysis', 'tool', ['burn'], ['traces'], ['apphealth:Trace', 'apphealth:Span']),
    makeNode('release_change_correlation', 'Release Change Correlation', 'tool', ['traces'], ['releases'], ['apphealth:ReleaseCorrelation']),
    makeNode('journey_impact_check', 'Journey Impact Check', 'tool', ['releases'], ['journeys'], ['apphealth:Journey', 'apphealth:SyntheticProbe']),
    makeNode('classify_failure', 'Classify Failure', 'rule', ['traces', 'releases', 'journeys'], ['finding'], ['apphealth:FailureClass']),
    makeNode('request_directives_subgraph', 'Request Directives (Subgraph)', 'subgraph', ['finding'], ['directives'], ['apphealth:Finding']),
    makeNode('notify_owner_and_ticket', 'Notify Owner & Ticket', 'human_gate', ['directives'], ['directives'], ['orch:ApprovalPolicy']),
    makeNode('monitor_recovery', 'Monitor Recovery', 'rule', ['directives'], ['recovered'], ['apphealth:SLO']),
    makeNode('verify_and_audit', 'Verify & Audit', 'verifier', ['finding'], ['verified'], ['apphealth:Service']),
  ],
  edges: [
    { from: 'collect_golden_signals', to: 'coverage_check', kind: 'normal' },
    { from: 'coverage_check', to: 'emit_data_gap_flag', kind: 'normal', when: 'state.has_gap', label: 'gap' },
    { from: 'coverage_check', to: 'baseline_and_slo_burn_eval', kind: 'normal', when: 'not state.has_gap' },
    { from: 'emit_data_gap_flag', to: 'baseline_and_slo_burn_eval', kind: 'normal' },
    { from: 'baseline_and_slo_burn_eval', to: 'corroborated_or_hard_failure', kind: 'normal' },
    { from: 'corroborated_or_hard_failure', to: 'watch_only', kind: 'normal', when: 'not state.prob_above_threshold', label: 'no' },
    { from: 'corroborated_or_hard_failure', to: 'trace_dependency_analysis', kind: 'normal', when: 'state.prob_above_threshold', label: 'yes' },
    { from: 'trace_dependency_analysis', to: 'release_change_correlation', kind: 'normal' },
    { from: 'release_change_correlation', to: 'journey_impact_check', kind: 'normal' },
    { from: 'journey_impact_check', to: 'classify_failure', kind: 'normal' },
    { from: 'classify_failure', to: 'request_directives_subgraph', kind: 'normal' },
    { from: 'request_directives_subgraph', to: 'notify_owner_and_ticket', kind: 'normal' },
    { from: 'notify_owner_and_ticket', to: 'monitor_recovery', kind: 'normal' },
    { from: 'monitor_recovery', to: 'trace_dependency_analysis', kind: 'loop', when: 'not state.verified', label: 'not recovered' },
    { from: 'monitor_recovery', to: 'verify_and_audit', kind: 'normal', when: 'state.verified', label: 'recovered' },
    { from: 'watch_only', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'service_evaluation_done', kind: 'normal' },
  ],
  interrupts: [
    { node: 'notify_owner_and_ticket', role: 'Digital SRE Owner', sla: 'PT20M', on_timeout: 'escalate_to_sre_lead' },
  ],
  terminals: ['service_evaluation_done', 'needs_human'],
  guards: {
    max_loops: { trace_dependency_analysis: 3 },
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

// 5. dbhealth.evaluate_instances
writeYaml(path.join(WF_LIB, 'dbhealth_evaluate_instances', 'workflow.yaml'), {
  workflow_id: 'dbhealth.evaluate_instances',
  agent_id: 'dbhealth',
  title: 'Database Health & Performance (13.5)',
  version: 1,
  ontology_release_ref: 'dbhealth@1',
  state_schema: 'contracts.DbHealthState',
  state_keys: ['stats', 'findings', 'storage', 'locks', 'lag', 'backup', 'queries', 'pool', 'directives', 'r0_granted', 'verified'],
  budgets: { max_steps: 35, max_seconds: 90, max_tokens: 4000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'collect_stats_read_only',
  nodes: [
    makeNode('collect_stats_read_only', 'Collect Stats (Read-Only)', 'tool', ['stats'], ['stats'], ['dbhealth:DatabaseInstance', 'dbhealth:AdapterQuery']),
    makeNode('coverage_check', 'Coverage Check', 'rule', ['stats'], ['stats'], ['dbhealth:DatabaseInstance']),
    makeNode('evaluate_rules_fanout', 'Evaluate Rules Fanout', 'parallel_fanout', ['stats'], ['stats'], ['dbhealth:DatabaseInstance']),
    makeNode('storage_forecast', 'Storage Forecast', 'tool', ['stats'], ['storage'], ['dbhealth:CapacityForecast']),
    makeNode('locks_and_blocking', 'Locks & Blocking Chains', 'rule', ['stats'], ['locks'], ['dbhealth:BlockingChain']),
    makeNode('replication_lag', 'Replication Lag vs RPO', 'rule', ['stats'], ['lag'], ['dbhealth:LagMeasure']),
    makeNode('backup_and_restore_proof', 'Backup & Restore Proof', 'rule', ['stats'], ['backup'], ['dbhealth:Backup', 'dbhealth:RestoreTest']),
    makeNode('slow_query_and_plan_regression', 'Slow Query & Plan Regression', 'rule', ['stats'], ['queries'], ['dbhealth:Query', 'dbhealth:PlanRegression']),
    makeNode('connection_pool_saturation', 'Connection Pool Saturation', 'rule', ['stats'], ['pool'], ['dbhealth:ConnectionPool']),
    makeNode('join_findings', 'Join Findings', 'join', ['storage', 'locks', 'lag', 'backup', 'queries', 'pool'], ['findings'], ['dbhealth:Finding']),
    makeNode('correlate_with_app_and_batch', 'Correlate App & Batch', 'tool', ['findings'], ['findings'], ['dbhealth:Finding']),
    makeNode('classify_and_prioritise', 'Classify & Prioritise', 'rule', ['findings'], ['findings'], ['dbhealth:Finding']),
    makeNode('request_directives_subgraph', 'Request Directives (Subgraph)', 'subgraph', ['findings'], ['directives'], ['dbhealth:Finding']),
    makeNode('r0_diagnostics_granted', 'R0 Diagnostics Granted?', 'router', ['directives'], ['r0_granted'], ['dbhealth:DiagnosticCommand']),
    makeNode('run_diagnostics_via_execution_service', 'Run R0 Diagnostics (Exec Svc)', 'tool', ['directives'], ['directives'], ['dbhealth:DiagnosticCommand']),
    makeNode('guided_steps_only', 'Guided Steps Only', 'rule', ['directives'], ['directives'], ['dbhealth:DiagnosticCommand']),
    makeNode('human_gate_dba_review', 'Human Gate: DBA Review', 'human_gate', ['directives'], ['directives'], ['orch:ApprovalPolicy']),
    makeNode('verify_outcome', 'Verify Outcome', 'rule', ['directives'], ['verified'], ['dbhealth:Finding']),
    makeNode('verify_and_audit', 'Verify P-DB-01 & Audit', 'verifier', ['verified'], ['verified'], ['dbhealth:DatabaseInstance']),
  ],
  edges: [
    { from: 'collect_stats_read_only', to: 'coverage_check', kind: 'normal' },
    { from: 'coverage_check', to: 'evaluate_rules_fanout', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'storage_forecast', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'locks_and_blocking', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'replication_lag', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'backup_and_restore_proof', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'slow_query_and_plan_regression', kind: 'normal' },
    { from: 'evaluate_rules_fanout', to: 'connection_pool_saturation', kind: 'normal' },
    { from: 'storage_forecast', to: 'join_findings', kind: 'normal' },
    { from: 'locks_and_blocking', to: 'join_findings', kind: 'normal' },
    { from: 'replication_lag', to: 'join_findings', kind: 'normal' },
    { from: 'backup_and_restore_proof', to: 'join_findings', kind: 'normal' },
    { from: 'slow_query_and_plan_regression', to: 'join_findings', kind: 'normal' },
    { from: 'connection_pool_saturation', to: 'join_findings', kind: 'normal' },
    { from: 'join_findings', to: 'correlate_with_app_and_batch', kind: 'normal' },
    { from: 'correlate_with_app_and_batch', to: 'classify_and_prioritise', kind: 'normal' },
    { from: 'classify_and_prioritise', to: 'request_directives_subgraph', kind: 'normal' },
    { from: 'request_directives_subgraph', to: 'r0_diagnostics_granted', kind: 'normal' },
    { from: 'r0_diagnostics_granted', to: 'run_diagnostics_via_execution_service', kind: 'normal', when: 'state.r0_granted', label: 'yes' },
    { from: 'r0_diagnostics_granted', to: 'guided_steps_only', kind: 'normal', when: 'not state.r0_granted', label: 'no' },
    { from: 'run_diagnostics_via_execution_service', to: 'human_gate_dba_review', kind: 'normal' },
    { from: 'guided_steps_only', to: 'human_gate_dba_review', kind: 'normal' },
    { from: 'human_gate_dba_review', to: 'verify_outcome', kind: 'normal' },
    { from: 'verify_outcome', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'db_evaluation_done', kind: 'normal' },
  ],
  interrupts: [
    { node: 'human_gate_dba_review', role: 'Lead DBA', sla: 'PT20M', on_timeout: 'escalate_to_dba_manager' },
  ],
  terminals: ['db_evaluation_done', 'needs_human'],
  guards: {
    max_loops: {},
    max_children: 6,
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*', 'db.kill_*', 'db.ddl_*', 'db.failover_*'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

// 6. remediation.handle_finding (Shared)
writeYaml(path.join(WF_LIB, 'remediation_handle_finding', 'workflow.yaml'), {
  workflow_id: 'remediation.handle_finding',
  agent_id: 'remediation',
  title: 'Remediation & Signed Runbook (13.9 — Shared)',
  version: 1,
  ontology_release_ref: 'remediation@1',
  state_schema: 'contracts.RemediationState',
  state_keys: ['finding', 'runbooks', 'params', 'category', 'risk_class', 'policy_ok', 'exec_run', 'verified', 'effectiveness'],
  budgets: { max_steps: 35, max_seconds: 90, max_tokens: 2000, max_cost: 'CONFIG' },
  checkpoint: 'postgres',
  entry: 'receive_finding',
  nodes: [
    makeNode('receive_finding', 'Receive Finding', 'tool', ['finding'], ['finding'], ['remediation:Trigger']),
    makeNode('select_candidate_runbooks', 'Select Signed Runbooks', 'rule', ['finding'], ['runbooks'], ['remediation:Runbook', 'remediation:Trigger']),
    makeNode('open_missing_runbook_task', 'Open Missing-Runbook Task', 'tool', ['finding'], ['effectiveness'], ['remediation:Ticket']),
    makeNode('parameterise_from_evidence', 'Parameterise From Evidence', 'rule', ['runbooks'], ['params'], ['remediation:Directive']),
    makeNode('classify_category_and_risk', 'Classify Category & Risk', 'rule', ['params'], ['category', 'risk_class'], ['remediation:RiskClass', 'remediation:Category']),
    makeNode('policy_checks', 'Policy Engine Checks (P-SEC-01/RB/DB/ATM)', 'rule', ['category', 'risk_class'], ['policy_ok'], ['remediation:PolicyDecision']),
    makeNode('downgrade_to_guidance_only', 'Downgrade To Guidance Only', 'rule', ['policy_ok'], ['params'], ['remediation:GuidanceStep']),
    makeNode('category_is_security', 'Category == Security?', 'router', ['category'], ['category'], ['remediation:Category']),
    makeNode('manual_analyst_guidance_only', 'Manual Analyst Guidance Only (P-SEC-01)', 'rule', ['category'], ['params'], ['remediation:GuidanceStep']),
    makeNode('risk_class_router', 'Risk Class Router', 'router', ['risk_class'], ['risk_class'], ['remediation:RiskClass']),
    makeNode('human_gate_maker_checker', 'Human Gate: Maker-Checker (R2)', 'human_gate', ['params'], ['params'], ['orch:ApprovalPolicy']),
    makeNode('guided_manual_with_cab_reference', 'Guided Manual (R3 CAB)', 'rule', ['params'], ['params'], ['remediation:GuidanceStep']),
    makeNode('submit_to_execution_service', 'Submit Signed Directive (Exec Svc)', 'tool', ['params'], ['exec_run'], ['remediation:ExecutionRun']),
    makeNode('track_execution', 'Track Execution', 'tool', ['exec_run'], ['exec_run'], ['remediation:ExecutionRun']),
    makeNode('verify_outcome', 'Verify Outcome', 'rule', ['exec_run'], ['verified'], ['remediation:Verification']),
    makeNode('rollback_per_runbook', 'Rollback Per Runbook', 'compensate', ['exec_run'], ['exec_run'], ['remediation:Rollback']),
    makeNode('escalate_to_owner', 'Escalate To Owner', 'tool', ['exec_run'], ['exec_run'], ['remediation:Ticket']),
    makeNode('close_directive', 'Close Directive', 'tool', ['verified'], ['exec_run'], ['remediation:Directive']),
    makeNode('present_guided_steps', 'Present Guided Steps', 'rule', ['params'], ['exec_run'], ['remediation:GuidanceStep']),
    makeNode('record_manual_outcome', 'Record Manual Outcome', 'tool', ['exec_run'], ['exec_run'], ['remediation:Effectiveness']),
    makeNode('learn_and_update_effectiveness', 'Learn & Update Effectiveness', 'rule', ['exec_run'], ['effectiveness'], ['remediation:Effectiveness']),
    makeNode('verify_and_audit', 'Verify & Audit', 'verifier', ['effectiveness'], ['verified'], ['remediation:Directive']),
  ],
  edges: [
    { from: 'receive_finding', to: 'select_candidate_runbooks', kind: 'normal' },
    { from: 'select_candidate_runbooks', to: 'open_missing_runbook_task', kind: 'normal', when: 'state.missing_items', label: 'none found' },
    { from: 'open_missing_runbook_task', to: 'manual_handling_needed', kind: 'normal' },
    { from: 'select_candidate_runbooks', to: 'parameterise_from_evidence', kind: 'normal', when: 'not state.missing_items' },
    { from: 'parameterise_from_evidence', to: 'classify_category_and_risk', kind: 'normal' },
    { from: 'classify_category_and_risk', to: 'policy_checks', kind: 'normal' },
    { from: 'policy_checks', to: 'downgrade_to_guidance_only', kind: 'normal', when: 'not state.policy_ok', label: 'denied' },
    { from: 'policy_checks', to: 'category_is_security', kind: 'normal', when: 'state.policy_ok' },
    { from: 'downgrade_to_guidance_only', to: 'present_guided_steps', kind: 'normal' },
    { from: 'category_is_security', to: 'manual_analyst_guidance_only', kind: 'normal', when: "state.category == 'Security'", label: 'yes' },
    { from: 'category_is_security', to: 'risk_class_router', kind: 'normal', when: "state.category != 'Security'", label: 'no' },
    { from: 'manual_analyst_guidance_only', to: 'present_guided_steps', kind: 'normal' },
    { from: 'risk_class_router', to: 'submit_to_execution_service', kind: 'normal', when: "state.risk_class == 'R0' or state.risk_class == 'R1'", label: 'R0/R1 grant' },
    { from: 'risk_class_router', to: 'human_gate_maker_checker', kind: 'normal', when: "state.risk_class == 'R2'", label: 'R2' },
    { from: 'risk_class_router', to: 'guided_manual_with_cab_reference', kind: 'normal', when: "state.risk_class == 'R3'", label: 'R3' },
    { from: 'human_gate_maker_checker', to: 'submit_to_execution_service', kind: 'normal' },
    { from: 'guided_manual_with_cab_reference', to: 'present_guided_steps', kind: 'normal' },
    { from: 'submit_to_execution_service', to: 'track_execution', kind: 'normal' },
    { from: 'track_execution', to: 'verify_outcome', kind: 'normal' },
    { from: 'verify_outcome', to: 'rollback_per_runbook', kind: 'compensation', when: 'not state.verified', label: 'failed' },
    { from: 'verify_outcome', to: 'close_directive', kind: 'normal', when: 'state.verified', label: 'ok' },
    { from: 'rollback_per_runbook', to: 'escalate_to_owner', kind: 'normal' },
    { from: 'escalate_to_owner', to: 'learn_and_update_effectiveness', kind: 'normal' },
    { from: 'close_directive', to: 'learn_and_update_effectiveness', kind: 'normal' },
    { from: 'present_guided_steps', to: 'record_manual_outcome', kind: 'normal' },
    { from: 'record_manual_outcome', to: 'learn_and_update_effectiveness', kind: 'normal' },
    { from: 'learn_and_update_effectiveness', to: 'verify_and_audit', kind: 'normal' },
    { from: 'verify_and_audit', to: 'directive_closed', kind: 'normal' },
  ],
  interrupts: [
    { node: 'human_gate_maker_checker', role: 'Operations Checker (Distinct Role)', sla: 'PT30M', on_timeout: 'escalate_to_owner' },
  ],
  terminals: ['directive_closed', 'manual_handling_needed'],
  guards: {
    max_loops: {},
    kill_switch_every_node: true,
    forbid_tools: ['action.execute_*', 'runbook.author_*', 'sec.contain_*'],
  },
  audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
});

const generated = writeAllGeneratedArtefacts();
console.log(`Generated ${generated.length} Mermaid & Markdown artefacts across all namespaces and workflows.`);
