import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import type {
  LoadedOntology,
  OntCompetencyQuestion,
  OntConceptDef,
  OntConstraintDef,
  OntCrosswalkEntry,
  OntEdgeDef,
  OntExampleEval,
  OntInterfaceEntry,
  OntLabelEntry,
  OntNamespaceMeta,
  OntologyStateStore,
  OntStandardRef,
} from './types.ts';

const ONT_ROOT = path.resolve(process.cwd(), 'server', 'ontology');
const LIB_DIR = path.join(ONT_ROOT, 'library');
const CROSSWALKS_DIR = path.join(ONT_ROOT, 'crosswalks');
const PRIMITIVES_FILE = path.join(ONT_ROOT, 'primitives', 'datatypes.yaml');
const STATE_FILE = path.resolve(process.cwd(), 'data', 'ontology-state.json');

export const PILOT_NAMESPACES = [
  'orch',
  'recon',
  'scamintake',
  'credit',
  'liquidity',
  'knowledge',
  'rca',
  'atm',
  'threat',
  'apphealth',
  'dbhealth',
  'remediation',
] as const;
export type PilotNamespace = (typeof PILOT_NAMESPACES)[number];
export const RESTRICTED_NAMESPACES = new Set<string>(['threat']);
export const RESTRICTED_WORKFLOW_IDS = new Set<string>(['threat.triage_stream', 'threat']);

let cachedOntologies: Map<string, LoadedOntology> | null = null;
let cachedCrosswalks: OntCrosswalkEntry[] | null = null;
let cachedPrimitives: Record<string, unknown> | null = null;
let cachedState: OntologyStateStore | null = null;

function readYaml<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return (YAML.parse(raw) as T) ?? fallback;
}

function sha256Short(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

export function loadOntologyState(): OntologyStateStore {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')) as Partial<OntologyStateStore>;
      cachedState = {
        label_reviews: parsed.label_reviews ?? {},
        standard_verifications: parsed.standard_verifications ?? {},
        crosswalk_approvals: parsed.crosswalk_approvals ?? {},
        usage_events: parsed.usage_events ?? [],
        unresolved_terms: parsed.unresolved_terms ?? [],
        validation_violations: parsed.validation_violations ?? [],
        crosswalk_failures: parsed.crosswalk_failures ?? [],
        release_history: parsed.release_history ?? [],
      };
      return cachedState;
    }
  } catch {
    // start clean
  }
  cachedState = {
    label_reviews: {},
    standard_verifications: {},
    crosswalk_approvals: {},
    usage_events: [],
    unresolved_terms: [],
    validation_violations: [],
    crosswalk_failures: [],
    release_history: [],
  };
  return cachedState;
}

export function saveOntologyState(state: OntologyStateStore) {
  cachedState = state;
  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // Bound ring buffers so state file stays compact
    if (state.usage_events.length > 400) state.usage_events = state.usage_events.slice(-400);
    if (state.unresolved_terms.length > 200) state.unresolved_terms = state.unresolved_terms.slice(-200);
    if (state.validation_violations.length > 200) state.validation_violations = state.validation_violations.slice(-200);
    if (state.crosswalk_failures.length > 200) state.crosswalk_failures = state.crosswalk_failures.slice(-200);
    const tmp = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmp, STATE_FILE);
  } catch {
    // keep in-memory state
  }
}

export function labelReviewKey(ns: string, label: OntLabelEntry): string {
  return `${ns}:${label.concept}:${label.lang}:${label.label_type}:${label.text}`;
}

export function standardRefKey(ns: string, ref: OntStandardRef): string {
  return `${ns}:${ref.concept}:${ref.standard}:${ref.ref_id}`;
}

export function loadPrimitives(): Record<string, unknown> {
  if (cachedPrimitives) return cachedPrimitives;
  cachedPrimitives = readYaml<Record<string, unknown>>(PRIMITIVES_FILE, {});
  return cachedPrimitives;
}

export function loadAllOntologies(forceReload = false): Map<string, LoadedOntology> {
  if (cachedOntologies && !forceReload) return cachedOntologies;

  const map = new Map<string, LoadedOntology>();
  const state = loadOntologyState();
  const dirs = fs.existsSync(LIB_DIR)
    ? fs.readdirSync(LIB_DIR).filter((d) => fs.statSync(path.join(LIB_DIR, d)).isDirectory())
    : [];

  for (const dirName of dirs) {
    const nsDir = path.join(LIB_DIR, dirName);
    const ontDoc = readYaml<{
      meta: OntNamespaceMeta;
      concepts: OntConceptDef[];
      edges: OntEdgeDef[];
    }>(path.join(nsDir, 'ontology.yaml'), {
      meta: {
        prefix: dirName,
        agent_id: dirName,
        title: dirName,
        base_iri: `https://agenticbank.alta.et/ont/${dirName}#`,
        owner: 'Unassigned',
        technical_owner: 'Platform Architect',
        status: 'draft',
        version: 1,
        description: '',
      },
      concepts: [],
      edges: [],
    });

    const labelsDoc = readYaml<{ labels: OntLabelEntry[] }>(path.join(nsDir, 'labels.yaml'), { labels: [] });
    const constraintsDoc = readYaml<{ constraints: OntConstraintDef[] }>(path.join(nsDir, 'constraints.yaml'), {
      constraints: [],
    });
    const interfaceDoc = readYaml<{ interfaces: OntInterfaceEntry[] }>(path.join(nsDir, 'interface.yaml'), {
      interfaces: [],
    });
    const standardsDoc = readYaml<{ standards: OntStandardRef[] }>(path.join(nsDir, 'standards.yaml'), {
      standards: [],
    });
    const cqDoc = readYaml<{ competency_questions: OntCompetencyQuestion[] }>(path.join(nsDir, 'competency.yaml'), {
      competency_questions: [],
    });
    const examplesDoc = readYaml<{ examples: OntExampleEval[] }>(path.join(nsDir, 'examples.yaml'), { examples: [] });

    const ns = ontDoc.meta.prefix;

    // Apply persisted governance review overrides (strictly separate from YAML seed defaults)
    const labels: OntLabelEntry[] = (labelsDoc.labels ?? []).map((l) => {
      const ov = state.label_reviews[labelReviewKey(ns, l)];
      return ov ? { ...l, review_status: ov.review_status, reviewer: ov.reviewer, reviewed_on: ov.reviewed_on } : l;
    });

    const standards: OntStandardRef[] = (standardsDoc.standards ?? []).map((s) => {
      const ov = state.standard_verifications[standardRefKey(ns, s)];
      return ov
        ? {
            ...s,
            verification: ov.verification,
            verified_by: ov.verified_by,
            verified_on: ov.verified_on,
            standard_version: ov.standard_version ?? s.standard_version,
          }
        : s;
    });

    const payload = {
      meta: ontDoc.meta,
      concepts: ontDoc.concepts ?? [],
      edges: ontDoc.edges ?? [],
      labels,
      constraints: constraintsDoc.constraints ?? [],
      standards,
      interfaces: interfaceDoc.interfaces ?? [],
      competency_questions: cqDoc.competency_questions ?? [],
      examples: examplesDoc.examples ?? [],
    };
    const content_hash = sha256Short(payload);
    const release_id = `${ns}@${ontDoc.meta.version}-${content_hash.slice(0, 8)}`;

    map.set(ns, {
      ...payload,
      release_id,
      content_hash,
      released_at: '2026-12-21T00:00:00.000Z',
    });

    // Record release snapshot once per unique content hash
    if (!state.release_history.some((r) => r.release_id === release_id)) {
      state.release_history.unshift({
        release_id,
        ns,
        version: ontDoc.meta.version,
        content_hash,
        released_at: new Date().toISOString(),
        approved_by: 'YAML Release Loader (PROPOSED)',
        concept_count: payload.concepts.length,
        edge_count: payload.edges.length,
        constraint_count: payload.constraints.length,
        change_note: `Loaded ${ns} v${ontDoc.meta.version} from repository YAML single source of truth.`,
      });
    }
  }

  saveOntologyState(state);
  cachedOntologies = map;
  return map;
}

export function loadAllCrosswalks(forceReload = false): OntCrosswalkEntry[] {
  if (cachedCrosswalks && !forceReload) return cachedCrosswalks;
  const state = loadOntologyState();
  const entries: OntCrosswalkEntry[] = [];
  if (fs.existsSync(CROSSWALKS_DIR)) {
    for (const file of fs.readdirSync(CROSSWALKS_DIR)) {
      if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
      const doc = readYaml<{ crosswalks: OntCrosswalkEntry[] }>(path.join(CROSSWALKS_DIR, file), { crosswalks: [] });
      for (const cw of doc.crosswalks ?? []) {
        const ov = state.crosswalk_approvals[cw.id];
        entries.push(
          ov
            ? { ...cw, status: ov.status, approved_by: ov.approved_by, approved_on: ov.approved_on }
            : cw
        );
      }
    }
  }
  cachedCrosswalks = entries;
  return entries;
}

export function invalidateOntologyCache() {
  cachedOntologies = null;
  cachedCrosswalks = null;
}

export function computeOntologySummary(ns: string) {
  const onts = loadAllOntologies();
  const ont = onts.get(ns);
  if (!ont) return null;
  const langs: ('en' | 'am' | 'om' | 'ti' | 'so')[] = ['en', 'am', 'om', 'ti', 'so'];
  const coreConcepts = ont.concepts.filter((c) => c.kind === 'class' || c.kind === 'enum_value');
  const coverage = Object.fromEntries(
    langs.map((lang) => {
      const langLabels = ont.labels.filter((l) => l.lang === lang);
      const uniqueConcepts = new Set(langLabels.map((l) => l.concept)).size;
      const approvedConcepts = new Set(
        langLabels.filter((l) => l.review_status === 'approved').map((l) => l.concept)
      ).size;
      const draftConcepts = new Set(
        langLabels.filter((l) => l.review_status === 'machine_draft').map((l) => l.concept)
      ).size;
      return [
        lang,
        {
          total: coreConcepts.length,
          labeled: uniqueConcepts,
          approved: approvedConcepts,
          machine_draft: draftConcepts,
          pct: coreConcepts.length ? Math.round((uniqueConcepts / coreConcepts.length) * 100) : 100,
        },
      ];
    })
  );

  return {
    meta: ont.meta,
    release_id: ont.release_id,
    content_hash: ont.content_hash,
    concept_count: ont.concepts.length,
    edge_count: ont.edges.length,
    constraint_count: ont.constraints.length,
    interface_count: ont.interfaces.length,
    cq_count: ont.competency_questions.length,
    standard_ref_count: ont.standards.length,
    verified_standards: ont.standards.filter((s) => s.verification === 'verified').length,
    proposed_standards: ont.standards.filter((s) => s.verification === 'proposed').length,
    coverage,
  };
}
