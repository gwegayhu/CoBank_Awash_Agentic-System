import crypto from 'crypto';
import { ethiopianToGregorian, gregorianToEthiopian } from './calendar.ts';
import {
  invalidateOntologyCache,
  labelReviewKey,
  loadAllCrosswalks,
  loadAllOntologies,
  loadOntologyState,
  saveOntologyState,
  standardRefKey,
} from './loader.ts';
import type {
  CrosswalkStatus,
  LabelReviewStatus,
  OntConceptDef,
  OntEdgeDef,
  OntologyLang,
  StandardVerification,
} from './types.ts';

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ');
}

function charTrigrams(text: string): Set<string> {
  const padded = `  ${normalizeText(text)}  `;
  const grams = new Set<string>();
  for (let i = 0; i <= padded.length - 3; i++) {
    grams.add(padded.slice(i, i + 3));
  }
  return grams;
}

function trigramSimilarity(a: string, b: string): number {
  const ga = charTrigrams(a);
  const gb = charTrigrams(b);
  if (ga.size === 0 || gb.size === 0) return 0;
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter++;
  return inter / (ga.size + gb.size - inter);
}

export function recordUsageEvent(params: {
  execution_id: string;
  release_id: string;
  ns: string;
  concept: string;
  use_type: 'resolve' | 'validate' | 'glossary' | 'crosswalk' | 'route' | 'explain' | 'retrieval';
}) {
  const state = loadOntologyState();
  state.usage_events.push({
    event_id: `ONT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    ...params,
    at: new Date().toISOString(),
  });
  saveOntologyState(state);
}

/**
 * Resolve natural-language term inside ONE isolated namespace (with optional lang hint).
 * Uses exact label, normalized match, and character trigram similarity.
 * Abstains cleanly below threshold (0.45) and records unresolved term for IFRR OT-01.
 */
export function resolveTerm(params: {
  text: string;
  ns: string;
  lang?: OntologyLang;
  threshold?: number;
  execution_id?: string;
}) {
  const started = performance.now();
  const ont = loadAllOntologies().get(params.ns);
  if (!ont) return { ok: false, error: `Unknown ontology namespace '${params.ns}'.`, candidates: [], abstained: true };

  const threshold = params.threshold ?? 0.45;
  const qNorm = normalizeText(params.text);
  const bestByConcept = new Map<
    string,
    { concept: OntConceptDef; matchedLabel: string; lang: OntologyLang; review_status: string; score: number }
  >();

  for (const lbl of ont.labels) {
    const lNorm = normalizeText(lbl.text);
    let score = 0;
    if (lNorm === qNorm && qNorm.length > 0) score = 1.0;
    else if (qNorm.length >= 3 && (lNorm.includes(qNorm) || qNorm.includes(lNorm))) score = 0.78;
    else score = trigramSimilarity(qNorm, lNorm);

    // Slight boost for matching requested language
    if (params.lang && lbl.lang === params.lang && score > 0.3) {
      score = Math.min(1.0, score + 0.08);
    }

    const prev = bestByConcept.get(lbl.concept);
    if (!prev || score > prev.score) {
      const c = ont.concepts.find((item) => item.local_name === lbl.concept);
      if (c) {
        bestByConcept.set(lbl.concept, {
          concept: c,
          matchedLabel: lbl.text,
          lang: lbl.lang,
          review_status: lbl.review_status,
          score: Number(score.toFixed(3)),
        });
      }
    }
  }

  const candidates = Array.from(bestByConcept.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((item) => ({
      concept_id: `${params.ns}:${item.concept.local_name}`,
      local_name: item.concept.local_name,
      kind: item.concept.kind,
      status: item.concept.status,
      definition_en: item.concept.definition_en,
      not_confused_with: item.concept.not_confused_with ?? [],
      matched_label: item.matchedLabel,
      matched_lang: item.lang,
      label_review_status: item.review_status,
      confidence: item.score,
      constraints: ont.constraints
        .filter((c) => c.concept === item.concept.local_name)
        .map((c) => ({ id: c.id, kind: c.kind, severity: c.severity, description: c.description })),
    }));

  const top = candidates[0];
  const abstained = !top || top.confidence < threshold;

  if (abstained) {
    const state = loadOntologyState();
    state.unresolved_terms.push({
      ns: params.ns,
      term: params.text.slice(0, 100),
      lang: params.lang ?? 'auto',
      at: new Date().toISOString(),
    });
    saveOntologyState(state);
  } else if (params.execution_id) {
    recordUsageEvent({
      execution_id: params.execution_id,
      release_id: ont.release_id,
      ns: params.ns,
      concept: top.local_name,
      use_type: 'resolve',
    });
  }

  return {
    ok: true,
    ns: params.ns,
    release_id: ont.release_id,
    query: params.text,
    abstained,
    threshold,
    latency_ms: Number((performance.now() - started).toFixed(2)),
    candidates,
  };
}

/**
 * Retrieve a single concept strictly within its namespace (enforces namespace isolation).
 */
export function getConcept(ns: string, localName: string) {
  const ont = loadAllOntologies().get(ns);
  if (!ont) return null;
  const concept = ont.concepts.find((c) => c.local_name === localName);
  if (!concept) return null;
  return {
    ns,
    release_id: ont.release_id,
    concept,
    labels: ont.labels.filter((l) => l.concept === localName),
    constraints: ont.constraints.filter((c) => c.concept === localName),
    standards: ont.standards.filter((s) => s.concept === localName),
    interfaces: ont.interfaces.filter((i) => i.concept === localName),
    outgoing_edges: ont.edges.filter((e) => e.subject === localName),
    incoming_edges: ont.edges.filter((e) => e.object === localName),
  };
}

/**
 * Bounded BFS subgraph traversal inside a single namespace.
 */
export function getSubgraph(ns: string, rootConcept?: string, maxDepth = 2) {
  const depth = Math.max(1, Math.min(4, maxDepth));
  const ont = loadAllOntologies().get(ns);
  if (!ont) return null;

  if (!rootConcept) {
    return {
      ns,
      release_id: ont.release_id,
      nodes: ont.concepts.map((c) => ({
        id: c.local_name,
        kind: c.kind,
        status: c.status,
        parent: c.parent ?? null,
        enum_group: c.enum_group ?? null,
        definition_en: c.definition_en,
      })),
      edges: ont.edges.map((e) => ({
        subject: e.subject,
        predicate: e.predicate,
        object: e.object ?? null,
        literal: e.literal ?? null,
      })),
    };
  }

  const visited = new Set<string>([rootConcept]);
  let frontier = [rootConcept];
  const subEdges: OntEdgeDef[] = [];

  for (let d = 0; d < depth && frontier.length > 0; d++) {
    const next: string[] = [];
    for (const node of frontier) {
      for (const e of ont.edges) {
        if (e.subject === node && e.object) {
          subEdges.push(e);
          if (!visited.has(e.object)) {
            visited.add(e.object);
            next.push(e.object);
          }
        } else if (e.object === node) {
          subEdges.push(e);
          if (!visited.has(e.subject)) {
            visited.add(e.subject);
            next.push(e.subject);
          }
        }
      }
    }
    frontier = next;
  }

  return {
    ns,
    release_id: ont.release_id,
    root: rootConcept,
    depth,
    nodes: ont.concepts
      .filter((c) => visited.has(c.local_name))
      .map((c) => ({
        id: c.local_name,
        kind: c.kind,
        status: c.status,
        parent: c.parent ?? null,
        enum_group: c.enum_group ?? null,
        definition_en: c.definition_en,
      })),
    edges: subEdges,
  };
}

/**
 * Customer-facing safe label lookup.
 * Strictly returns ONLY `approved` labels for customer_facing purpose; falls back to English + flag.
 */
export function getLabel(params: {
  ns: string;
  concept: string;
  lang: OntologyLang;
  purpose: 'internal' | 'customer_facing';
}) {
  const ont = loadAllOntologies().get(params.ns);
  if (!ont) return { text: params.concept, lang: 'en' as OntologyLang, approved: false, fallback_used: true, reason: 'namespace_not_found' };

  const matches = ont.labels.filter((l) => l.concept === params.concept && l.lang === params.lang && l.label_type === 'pref');
  const approvedMatch = matches.find((m) => m.review_status === 'approved');
  if (params.purpose === 'customer_facing') {
    if (approvedMatch) {
      return { text: approvedMatch.text, lang: params.lang, approved: true, fallback_used: false, reason: 'approved_label' };
    }
    const enPref = ont.labels.find((l) => l.concept === params.concept && l.lang === 'en' && l.label_type === 'pref');
    return {
      text: enPref?.text ?? params.concept,
      lang: 'en' as OntologyLang,
      approved: enPref?.review_status === 'approved',
      fallback_used: true,
      reason: `no_approved_${params.lang}_label_blocked_machine_draft`,
    };
  }

  const anyPref = matches[0] ?? ont.labels.find((l) => l.concept === params.concept && l.lang === 'en' && l.label_type === 'pref');
  return {
    text: anyPref?.text ?? params.concept,
    lang: anyPref?.lang ?? 'en',
    approved: anyPref?.review_status === 'approved',
    fallback_used: anyPref?.lang !== params.lang,
    reason: anyPref ? anyPref.review_status : 'concept_local_name_fallback',
  };
}

/**
 * State-machine transition validator driven by ontology `state_transition` constraints.
 */
export function validateTransition(ns: string, concept: string, fromState: string, toState: string) {
  const ont = loadAllOntologies().get(ns);
  if (!ont) return { allowed: false, reason: `Unknown namespace '${ns}'.`, constraint_id: null };

  const constraint = ont.constraints.find((c) => c.kind === 'state_transition' && c.concept === concept);
  if (!constraint) return { allowed: true, reason: 'No state_transition constraint declared.', constraint_id: null };

  const allowedMap = (constraint.spec?.allowed ?? {}) as Record<string, string[]>;
  const targets = allowedMap[fromState];
  if (!targets) {
    return {
      allowed: false,
      reason: `Unknown source state '${fromState}' for ${ns}:${concept}.`,
      constraint_id: constraint.id,
    };
  }
  const ok = targets.includes(toState);
  return {
    allowed: ok,
    constraint_id: constraint.id,
    severity: constraint.severity,
    reason: ok
      ? `Transition ${fromState} → ${toState} permitted.`
      : `BLOCKED by ${constraint.id}: '${fromState}' cannot transition to '${toState}'. Allowed: [${targets.join(', ') || 'none (terminal)'}].`,
  };
}

/**
 * Runtime payload validator checking enum membership, required evidence, units, patterns,
 * negative constraints (e.g. no OTP/PIN request, no "safe" claim), and state transitions.
 */
export function validateOutput(ns: string, payload: Record<string, unknown>, executionId?: string) {
  const ont = loadAllOntologies().get(ns);
  if (!ont) {
    return { valid: false, ns, release_id: null, violations: [{ constraint_id: 'NS_MISSING', severity: 'block' as const, message: `Unknown namespace '${ns}'` }] };
  }

  const violations: { constraint_id: string; concept: string; kind: string; severity: 'block' | 'warn'; message: string }[] = [];

  for (const con of ont.constraints) {
    const spec = con.spec ?? {};
    const field = typeof spec.field === 'string' ? spec.field : null;
    const val = field ? payload[field] : undefined;

    if (con.kind === 'enum' && field && val !== undefined) {
      const enumGroup = String(spec.enum_group ?? '');
      const allowed = ont.concepts
        .filter((c) => c.kind === 'enum_value' && c.enum_group === enumGroup)
        .map((c) => c.local_name);
      if (!allowed.includes(String(val))) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `Invalid enum value '${String(val)}' for '${field}'. Expected one of [${allowed.join(', ')}].`,
        });
      }
    }

    if (con.kind === 'requires_evidence' && field) {
      const hasField = Array.isArray(val) ? val.length > 0 : Boolean(val);
      if (!hasField) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: con.description || `Required evidence field '${field}' is missing or empty.`,
        });
      }
    }

    if (con.kind === 'negative') {
      const textToScan = field ? String(val ?? '') : JSON.stringify(payload);
      const forbidden = Array.isArray(spec.forbidden_patterns) ? (spec.forbidden_patterns as string[]) : [];
      for (const pat of forbidden) {
        const re = new RegExp(pat, 'i');
        if (re.test(textToScan)) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (matched forbidden pattern: /${pat}/i).`,
          });
        }
      }
    }

    if (con.kind === 'pattern' && field && val !== undefined) {
      const regex = new RegExp(String(spec.pattern ?? '.*'));
      if (!regex.test(String(val))) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `Field '${field}' value '${String(val)}' failed pattern ${String(spec.pattern)}.`,
        });
      }
    }

    if (con.kind === 'unit' && field && val !== undefined) {
      const allowedUnits = Array.isArray(spec.allowed_units) ? (spec.allowed_units as string[]) : [];
      if (allowedUnits.length && !allowedUnits.includes(String(val))) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `Unit '${String(val)}' not in allowed set [${allowedUnits.join(', ')}].`,
        });
      }
    }

    if (con.kind === 'state_transition' && payload.from_state && payload.to_state) {
      const tr = validateTransition(ns, con.concept, String(payload.from_state), String(payload.to_state));
      if (!tr.allowed) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: tr.reason,
        });
      }
    }

    if (con.kind === 'range_order') {
      const maxField = typeof spec.max === 'number' ? spec.max : undefined;
      if (field && val !== undefined && maxField !== undefined && Number(val) > maxField) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `${con.description} (got ${String(val)} > max ${maxField}).`,
        });
      }
      const order = Array.isArray(spec.ordered_fields) ? (spec.ordered_fields as string[]) : [];
      if (order.length >= 2 && order.every((k) => payload[k] !== undefined)) {
        for (let i = 0; i < order.length - 1; i++) {
          const a = Number(payload[order[i]]);
          const b = Number(payload[order[i + 1]]);
          if (Number.isFinite(a) && Number.isFinite(b) && a > b) {
            violations.push({
              constraint_id: con.id,
              concept: con.concept,
              kind: con.kind,
              severity: con.severity,
              message: `${con.description} (${order[i]}=${a} > ${order[i + 1]}=${b}).`,
            });
          }
        }
      }
    }

    if (con.kind === 'cardinality' && field) {
      const minItems = typeof spec.min === 'number' ? spec.min : 1;
      const count = Array.isArray(val) ? val.length : val !== undefined && val !== null ? 1 : 0;
      if (count < minItems) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `${con.description} (expected >= ${minItems}, got ${count}).`,
        });
      }
    }

    if (con.kind === 'dependency') {
      const whenField = typeof spec.when_field === 'string' ? spec.when_field : null;
      const whenValues = Array.isArray(spec.when_values) ? (spec.when_values as unknown[]) : [];
      const requireField = typeof spec.require_field === 'string' ? spec.require_field : null;
      const requireValues = Array.isArray(spec.require_values) ? (spec.require_values as unknown[]) : null;
      if (whenField && requireField && whenValues.includes(payload[whenField])) {
        const rv = payload[requireField];
        const ok = requireValues ? requireValues.includes(rv) : Boolean(rv);
        if (!ok) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (${whenField}=${String(payload[whenField])} requires ${requireField}${requireValues ? ` in [${requireValues.join(', ')}]` : ''}).`,
          });
        }
      }
    }

    if (con.kind === 'cross_field') {
      if (spec.rule === 'balanced_journal' && payload.debits !== undefined && payload.credits !== undefined) {
        if (Math.abs(Number(payload.debits) - Number(payload.credits)) > Number(spec.tolerance ?? 0.01)) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (debits=${String(payload.debits)} != credits=${String(payload.credits)}).`,
          });
        }
      }
      if (spec.rule === 'balance_equation' && payload.assets !== undefined && payload.liabilities !== undefined && payload.equity !== undefined) {
        const diff = Math.abs(Number(payload.assets) - (Number(payload.liabilities) + Number(payload.equity)));
        if (diff > Number(spec.tolerance ?? 0.01)) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (balance diff=${diff}).`,
          });
        }
      }
      if (spec.rule === 'different_reference_types_blocked' && payload.left_ref_type && payload.right_ref_type) {
        if (String(payload.left_ref_type) !== String(payload.right_ref_type)) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (${String(payload.left_ref_type)} vs ${String(payload.right_ref_type)}).`,
          });
        }
      }
      if (spec.rule === 'constraint_echo_subset' && Array.isArray(payload.request_constraints)) {
        const echoed = Array.isArray(payload.echoed_constraints) ? payload.echoed_constraints.map(String) : [];
        const missing = payload.request_constraints.map(String).filter((c) => !echoed.includes(c));
        if (missing.length > 0) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (missing echoed constraints: ${missing.join(', ')}).`,
          });
        }
      }
      if (spec.rule === 'single_unit_currency' && Array.isArray(payload.line_items)) {
        const pairs = new Set(
          (payload.line_items as Record<string, unknown>[]).map((li) => `${String(li.unit)}|${String(li.currency)}`)
        );
        if (pairs.size > 1) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (mixed unit/currency pairs: ${Array.from(pairs).join(', ')}).`,
          });
        }
      }
      if (spec.rule === 'unknown_not_zero' && payload.feed_status === 'Unknown' && payload.amount === 0) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `${con.description} (Unknown feed encoded as 0).`,
        });
      }
      if (spec.rule === 'modality_preserved' && payload.source_modality && payload.answer_modality) {
        if (String(payload.source_modality) !== String(payload.answer_modality)) {
          violations.push({
            constraint_id: con.id,
            concept: con.concept,
            kind: con.kind,
            severity: con.severity,
            message: `${con.description} (${String(payload.source_modality)} altered to ${String(payload.answer_modality)}).`,
          });
        }
      }
    }

    if (con.kind === 'mutual_exclusion') {
      const fields = Array.isArray(spec.fields) ? (spec.fields as string[]) : [];
      const present = fields.filter((k) => Boolean(payload[k]));
      if (present.length > 1) {
        violations.push({
          constraint_id: con.id,
          concept: con.concept,
          kind: con.kind,
          severity: con.severity,
          message: `${con.description} (conflicting fields present: ${present.join(', ')}).`,
        });
      }
    }
  }

  // Persist block violations for IFRR rule OT-02
  if (violations.length > 0) {
    const state = loadOntologyState();
    for (const v of violations) {
      state.validation_violations.push({
        ns,
        constraint_id: v.constraint_id,
        severity: v.severity,
        at: new Date().toISOString(),
      });
    }
    saveOntologyState(state);
  }

  if (executionId) {
    recordUsageEvent({
      execution_id: executionId,
      release_id: ont.release_id,
      ns,
      concept: ont.concepts[0]?.local_name ?? ns,
      use_type: 'validate',
    });
  }

  const hasBlock = violations.some((v) => v.severity === 'block');
  return {
    valid: !hasBlock,
    ns,
    release_id: ont.release_id,
    violations,
  };
}

/**
 * Compact token-bounded glossary slice for injecting into LLM workflow nodes.
 */
export function glossarySlice(ns: string, concepts: string[], maxChars = 1400) {
  const ont = loadAllOntologies().get(ns);
  if (!ont) return { ns, release_id: null, entries: [], formatted: '', truncated: false };

  const selected = ont.concepts.filter((c) => concepts.includes(c.local_name));
  const entries = selected.map((c) => ({
    id: `${ns}:${c.local_name}`,
    kind: c.kind,
    definition: c.definition_en,
    unit: c.unit ?? undefined,
    not_confused_with: c.not_confused_with?.map((p) => `${p.concept}: ${p.note}`),
  }));

  let formatted = `ONTOLOGY_GLOSSARY [${ont.release_id}]:\n`;
  let truncated = false;
  for (const e of entries) {
    const line = `- ${e.id} (${e.kind}${e.unit ? `, ${e.unit}` : ''}): ${e.definition}\n`;
    if (formatted.length + line.length > maxChars) {
      truncated = true;
      break;
    }
    formatted += line;
  }

  return { ns, release_id: ont.release_id, entries, formatted: formatted.trim(), truncated };
}

/**
 * Governed crosswalk translation between two separate namespaces.
 * Fail-closed: any unmapped or unapproved field causes explicit rejection and logs OT-03 failure.
 */
export function crosswalkTranslate(
  srcNs: string,
  dstNs: string,
  payload: Record<string, unknown>,
  options?: { allowProposed?: boolean }
) {
  const all = loadAllCrosswalks();
  const applicable = all.filter((cw) => cw.source_ns === srcNs && cw.target_ns === dstNs);
  const translated: Record<string, unknown> = {};
  const mappedFields: { source_field: string; target_field: string; relation: string; status: string; crosswalk_id: string }[] = [];
  const failures: { field: string; reason: string }[] = [];

  for (const [key, value] of Object.entries(payload)) {
    const cw = applicable.find((c) => c.source_field === key);
    if (!cw) {
      failures.push({ field: key, reason: `UNMAPPED_FIELD: No crosswalk from ${srcNs}.${key} to ${dstNs}.` });
      continue;
    }
    if (cw.status !== 'approved' && !options?.allowProposed) {
      failures.push({
        field: key,
        reason: `UNAPPROVED_CROSSWALK: Crosswalk ${cw.id} is '${cw.status}'. Approved status required at runtime.`,
      });
      continue;
    }

    let nextValue: unknown = value;
    if (cw.transform?.type === 'enum_map' && cw.transform.mapping) {
      const mapped = cw.transform.mapping[String(value)];
      if (mapped === undefined) {
        failures.push({ field: key, reason: `TRANSFORM_ENUM_UNMAPPED: '${String(value)}' missing from ${cw.id} mapping.` });
        continue;
      }
      nextValue = mapped;
    } else if (cw.transform?.type === 'scale' && typeof cw.transform.factor === 'number') {
      nextValue = Number(value) * cw.transform.factor;
    } else if (cw.transform?.type === 'prefix' && cw.transform.prefix) {
      nextValue = `${cw.transform.prefix}${String(value)}`;
    } else if (cw.transform?.type === 'wrap_object') {
      nextValue = { value, source_ns: srcNs, crosswalk_id: cw.id };
    } else if (cw.transform?.type === 'date_format' && value && typeof value === 'object') {
      const rec = value as Record<string, unknown>;
      if (rec.calendar === 'EC' && rec.year && rec.month && rec.day) {
        const iso = ethiopianToGregorian(Number(rec.year), Number(rec.month), Number(rec.day));
        nextValue = { iso, original_calendar: 'EC', original: rec };
      } else if (typeof rec.iso === 'string') {
        const conv = gregorianToEthiopian(rec.iso);
        nextValue = { iso: rec.iso, ethiopian: conv.ethiopian, efy: `${conv.fiscalYear} ${conv.fiscalQuarter}` };
      }
    } else if (cw.transform?.type === 'date_format' && typeof value === 'string') {
      const conv = gregorianToEthiopian(value);
      nextValue = { iso: value, ethiopian: conv.ethiopian, efy: `${conv.fiscalYear} ${conv.fiscalQuarter}` };
    }

    translated[cw.target_field] = nextValue;
    mappedFields.push({
      source_field: cw.source_field,
      target_field: cw.target_field,
      relation: cw.relation,
      status: cw.status,
      crosswalk_id: cw.id,
    });
  }

  if (failures.length > 0) {
    const state = loadOntologyState();
    for (const f of failures) {
      state.crosswalk_failures.push({
        src_ns: srcNs,
        dst_ns: dstNs,
        field: f.field,
        reason: f.reason,
        at: new Date().toISOString(),
      });
    }
    saveOntologyState(state);
  }

  return {
    ok: failures.length === 0,
    src_ns: srcNs,
    dst_ns: dstNs,
    translated,
    mapped_fields: mappedFields,
    failures,
  };
}

/**
 * Orchestrator-only routing query over the `orch` ontology.
 */
export function routeIntentFromOntology(prompt: string, executionId?: string) {
  const orch = loadAllOntologies().get('orch');
  if (!orch) return null;

  const q = prompt.toLowerCase();
  let intent = 'intent_live_data';
  let domain = 'domain_strategic';
  let planTemplate = 'plan_monthly_management_briefing';
  let targetAgents = ['agent_reconciliation', 'agent_knowledge_retrieval'];

  if (/liquid|lcr|nsfr|fx|jpy|treasury|cash|survival/.test(q)) {
    intent = 'intent_live_data';
    domain = 'domain_treasury';
    planTemplate = 'plan_liquidity_deterioration';
    targetAgents = ['agent_liquidity_forecasting', 'agent_reconciliation', 'agent_knowledge_retrieval'];
  } else if (/recon|exception|ethswitch|rtgs|month-end|close|break/.test(q)) {
    intent = 'intent_live_data';
    domain = 'domain_operations';
    planTemplate = 'plan_month_end_close';
    targetAgents = ['agent_reconciliation', 'agent_knowledge_retrieval'];
  } else if (/scam|phish|sim|mule|otp|impersonat|fraud/.test(q)) {
    intent = 'intent_scam_report';
    domain = 'domain_scam_defense';
    planTemplate = 'plan_scam_surge_response';
    targetAgents = ['agent_scam_intake', 'agent_knowledge_retrieval'];
  } else if (/credit|loan|npl|dscr|ltv|borrower|collateral|cp-4\.2/.test(q)) {
    intent = 'intent_live_data';
    domain = 'domain_credit';
    planTemplate = 'plan_npl_increase_analysis';
    targetAgents = ['agent_credit_assessment', 'agent_knowledge_retrieval'];
  } else if (/policy|directive|nbe|sop|regulation|manual|ifrs|basel/.test(q)) {
    intent = 'intent_document_policy';
    domain = 'domain_knowledge';
    planTemplate = 'plan_policy_lookup';
    targetAgents = ['agent_knowledge_retrieval'];
  } else if (/approve|freeze|hold|post|submit|limit/.test(q)) {
    intent = 'intent_action_proposal';
  }

  if (executionId) {
    recordUsageEvent({
      execution_id: executionId,
      release_id: orch.release_id,
      ns: 'orch',
      concept: planTemplate,
      use_type: 'route',
    });
  }

  return {
    release_id: orch.release_id,
    intent,
    domain,
    plan_template: planTemplate,
    target_agents: targetAgents,
    mandatory_constraints: ['no_direct_financial_write', 'verify_before_respond', 'classification_enforced'],
  };
}

export function retrievalTagsForQuery(query: string) {
  const res = resolveTerm({ text: query, ns: 'knowledge', threshold: 0.35 });
  const terms = query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  const acronymMap: Record<string, string> = {
    lcr: 'Liquidity Coverage Ratio (Basel III / NBE liquidity directive)',
    nsfr: 'Net Stable Funding Ratio',
    npl: 'Non-Performing Loan (Stage 3 / >90 DPD)',
    dscr: 'Debt Service Coverage Ratio',
    ltv: 'Loan-to-Value Ratio',
    nbe: 'National Bank of Ethiopia',
    rrn: 'Retrieval Reference Number (EthSwitch)',
    uetr: 'Unique End-to-End Transaction Reference (ISO 20022 / RTGS)',
    bec: 'Business Email Compromise',
  };
  const disambiguated = terms
    .filter((t) => acronymMap[t])
    .map((t) => ({ acronym: t.toUpperCase(), meaning: acronymMap[t] }));

  return {
    concepts: res.candidates.map((c) => c.concept_id),
    disambiguated_acronyms: disambiguated,
  };
}

export function explainExecution(executionId: string) {
  const state = loadOntologyState();
  const events = state.usage_events.filter((e) => e.execution_id === executionId);
  return {
    execution_id: executionId,
    event_count: events.length,
    releases_used: Array.from(new Set(events.map((e) => e.release_id))),
    concepts_used: Array.from(new Set(events.map((e) => `${e.ns}:${e.concept}`))),
    events,
  };
}

// ── Governance Mutations (Label Review, Standards Verification, Crosswalk Approval) ──
export function reviewLabel(params: {
  ns: string;
  concept: string;
  lang: OntologyLang;
  label_type: 'pref' | 'alt' | 'hidden';
  text: string;
  next_status: LabelReviewStatus;
  reviewer: string;
}) {
  const ont = loadAllOntologies().get(params.ns);
  const lbl = ont?.labels.find(
    (l) => l.concept === params.concept && l.lang === params.lang && l.label_type === params.label_type && l.text === params.text
  );
  if (!ont || !lbl) return { ok: false, error: 'Label not found.' };

  const state = loadOntologyState();
  const key = labelReviewKey(params.ns, lbl);
  state.label_reviews[key] = {
    review_status: params.next_status,
    reviewer: params.reviewer,
    reviewed_on: new Date().toISOString().slice(0, 10),
  };
  saveOntologyState(state);
  invalidateOntologyCache();
  return { ok: true, key, ...state.label_reviews[key] };
}

export function verifyStandardRef(params: {
  ns: string;
  concept: string;
  standard: string;
  ref_id: string;
  verification: StandardVerification;
  verified_by: string;
  standard_version?: string;
}) {
  const ont = loadAllOntologies().get(params.ns);
  const ref = ont?.standards.find(
    (s) => s.concept === params.concept && s.standard === params.standard && s.ref_id === params.ref_id
  );
  if (!ont || !ref) return { ok: false, error: 'Standard reference not found.' };
  if (params.verification === 'verified' && !params.verified_by.trim()) {
    return { ok: false, error: 'Named SME verified_by is required to mark a standard reference verified.' };
  }

  const state = loadOntologyState();
  const key = standardRefKey(params.ns, ref);
  state.standard_verifications[key] = {
    verification: params.verification,
    verified_by: params.verified_by,
    verified_on: new Date().toISOString().slice(0, 10),
    standard_version: params.standard_version,
  };
  saveOntologyState(state);
  invalidateOntologyCache();
  return { ok: true, key, ...state.standard_verifications[key] };
}

export function decideCrosswalk(params: {
  crosswalk_id: string;
  status: CrosswalkStatus;
  approved_by: string;
}) {
  const cw = loadAllCrosswalks().find((c) => c.id === params.crosswalk_id);
  if (!cw) return { ok: false, error: 'Crosswalk not found.' };
  const state = loadOntologyState();
  state.crosswalk_approvals[params.crosswalk_id] = {
    status: params.status,
    approved_by: params.approved_by,
    approved_on: new Date().toISOString().slice(0, 10),
  };
  saveOntologyState(state);
  invalidateOntologyCache();
  return { ok: true, crosswalk_id: params.crosswalk_id, ...state.crosswalk_approvals[params.crosswalk_id] };
}
