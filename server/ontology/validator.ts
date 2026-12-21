import type {
  LoadedOntology,
  OntCompetencyQuestion,
  OntCrosswalkEntry,
  ValidationIssue,
} from './types.ts';

export interface CompetencyResult {
  cq_id: string;
  ns: string;
  text: string;
  passed: boolean;
  detail: string;
}

export function evaluateCompetencyQuestion(
  ont: LoadedOntology,
  cq: OntCompetencyQuestion
): CompetencyResult {
  const { query_spec: qs, expected } = cq;
  const conceptsByName = new Map(ont.concepts.map((c) => [c.local_name, c]));

  let passed = false;
  let detail = '';

  switch (qs.type) {
    case 'has_concept': {
      const ok = Boolean(qs.concept && conceptsByName.has(qs.concept));
      passed = expected.ok === undefined ? ok : ok === expected.ok;
      detail = ok ? `Concept ${ont.meta.prefix}:${qs.concept} exists.` : `Missing concept ${ont.meta.prefix}:${qs.concept}.`;
      break;
    }
    case 'not_exists_concept': {
      const exists = Boolean(qs.concept && conceptsByName.has(qs.concept));
      passed = !exists;
      detail = !exists
        ? `Confirmed concept ${ont.meta.prefix}:${qs.concept} does NOT exist (structural guard).`
        : `VIOLATION: forbidden concept ${ont.meta.prefix}:${qs.concept} exists.`;
      break;
    }
    case 'has_individual': {
      const c = qs.concept ? conceptsByName.get(qs.concept) : undefined;
      const ok = Boolean(c && c.kind === 'individual' && (!qs.parent || c.parent === qs.parent));
      passed = expected.ok === undefined ? ok : ok === expected.ok;
      detail = ok
        ? `Individual ${ont.meta.prefix}:${qs.concept} exists${qs.parent ? ` (parent ${qs.parent})` : ''}.`
        : `Missing individual ${ont.meta.prefix}:${qs.concept}.`;
      break;
    }
    case 'enum_members': {
      const members = ont.concepts
        .filter((c) => c.kind === 'enum_value' && c.enum_group === qs.enum_group)
        .map((c) => c.local_name);
      const minOk = expected.min_count === undefined || members.length >= expected.min_count;
      const containsOk = !expected.contains || expected.contains.every((m) => members.includes(m));
      const excludesOk = !expected.excludes || expected.excludes.every((m) => !members.includes(m));
      passed = minOk && containsOk && excludesOk;
      detail = `Found ${members.length} members in enum '${qs.enum_group}': [${members.join(', ')}].`;
      break;
    }
    case 'has_edge': {
      const matches = ont.edges.filter(
        (e) =>
          (!qs.concept || e.subject === qs.concept) &&
          (!qs.predicate || e.predicate === qs.predicate) &&
          (!qs.object || e.object === qs.object)
      );
      passed = matches.length >= (expected.min_count ?? 1);
      detail = `Matched ${matches.length} edge(s) for (${qs.concept ?? '*'} -[${qs.predicate ?? '*'}]-> ${qs.object ?? '*'}).`;
      break;
    }
    case 'has_constraint': {
      const matches = ont.constraints.filter(
        (c) => (!qs.concept || c.concept === qs.concept) && (!qs.constraint_kind || c.kind === qs.constraint_kind)
      );
      passed = matches.length >= (expected.min_count ?? 1);
      detail = `Found ${matches.length} constraint(s) on ${qs.concept ?? '*'} (${qs.constraint_kind ?? 'any'}).`;
      break;
    }
    case 'has_interface': {
      const matches = ont.interfaces.filter(
        (i) =>
          (!qs.direction || i.direction === qs.direction) &&
          (!qs.handoff_field || i.handoff_field === qs.handoff_field) &&
          (!qs.concept || i.concept === qs.concept)
      );
      passed = matches.length >= (expected.min_count ?? 1);
      detail = `Matched ${matches.length} interface declaration(s).`;
      break;
    }
    case 'subclasses_of': {
      const subs = ont.concepts.filter((c) => c.parent === qs.concept).map((c) => c.local_name);
      const minOk = expected.min_count === undefined || subs.length >= expected.min_count;
      const containsOk = !expected.contains || expected.contains.every((s) => subs.includes(s));
      const excludesOk = !expected.excludes || expected.excludes.every((s) => !subs.includes(s));
      passed = minOk && containsOk && excludesOk;
      detail = `Subclasses of ${qs.concept}: [${subs.join(', ')}].`;
      break;
    }
    case 'has_label_lang': {
      const matches = ont.labels.filter((l) => l.lang === qs.lang && (!qs.concept || l.concept === qs.concept));
      passed = matches.length >= (expected.min_count ?? 1);
      detail = `Found ${matches.length} '${qs.lang}' label(s).`;
      break;
    }
    case 'has_standard_ref': {
      const matches = ont.standards.filter(
        (s) => (!qs.concept || s.concept === qs.concept) && (!qs.standard || s.standard === qs.standard)
      );
      passed = matches.length >= (expected.min_count ?? 1);
      detail = `Found ${matches.length} ${qs.standard ?? 'any'} standard anchor(s).`;
      break;
    }
    case 'state_transition_blocks': {
      const transitionConstraint = ont.constraints.find(
        (c) => c.kind === 'state_transition' && (!qs.concept || c.concept === qs.concept)
      );
      const allowedMap = (transitionConstraint?.spec?.allowed ?? {}) as Record<string, string[]>;
      const allowedTargets = qs.from_state ? allowedMap[qs.from_state] ?? [] : [];
      const blocked = Boolean(qs.to_state && !allowedTargets.includes(qs.to_state));
      passed = expected.ok === undefined ? blocked : blocked === expected.ok;
      detail = blocked
        ? `Transition ${qs.from_state} -> ${qs.to_state} is BLOCKED by ${transitionConstraint?.id}.`
        : `Transition ${qs.from_state} -> ${qs.to_state} is unexpectedly allowed.`;
      break;
    }
    case 'ambiguity_pair': {
      const concept = qs.concept ? conceptsByName.get(qs.concept) : undefined;
      const found = Boolean(concept?.not_confused_with?.some((p) => p.concept === qs.pair_with));
      passed = found;
      detail = found
        ? `Ambiguity guard present: ${qs.concept} ≠ ${qs.pair_with}.`
        : `Missing 'not confused with' pair ${qs.concept} ≠ ${qs.pair_with}.`;
      break;
    }
  }

  return { cq_id: cq.id, ns: ont.meta.prefix, text: cq.text, passed, detail };
}

export function validateOntology(
  ont: LoadedOntology,
  crosswalks: OntCrosswalkEntry[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ns = ont.meta.prefix;
  const conceptNames = new Set<string>();

  // 1. Structural: unique names
  for (const c of ont.concepts) {
    if (conceptNames.has(c.local_name)) {
      issues.push({ severity: 'error', gate: 'structural', ns, message: `Duplicate concept name: ${c.local_name}` });
    }
    conceptNames.add(c.local_name);
  }

  // Class hierarchy cycle detection
  const parentMap = new Map<string, string>();
  for (const c of ont.concepts) {
    if (c.parent) parentMap.set(c.local_name, c.parent);
  }
  for (const c of ont.concepts) {
    if (!c.parent) continue;
    const seen = new Set<string>([c.local_name]);
    let cur: string | undefined = c.parent;
    while (cur) {
      if (seen.has(cur)) {
        issues.push({ severity: 'error', gate: 'structural', ns, message: `Cycle detected in hierarchy at ${c.local_name}` });
        break;
      }
      if (!conceptNames.has(cur)) {
        issues.push({ severity: 'error', gate: 'structural', ns, message: `Concept ${c.local_name} references missing parent ${cur}` });
        break;
      }
      seen.add(cur);
      cur = parentMap.get(cur);
    }
  }

  // Property domain/range check
  for (const c of ont.concepts) {
    if (c.kind === 'object_property' || c.kind === 'data_property') {
      if (!c.domain || !c.range) {
        issues.push({ severity: 'error', gate: 'structural', ns, message: `Property ${c.local_name} missing domain or range` });
      }
    }
  }

  // Enum group >= 2 values
  const enumGroups = new Map<string, number>();
  for (const c of ont.concepts) {
    if (c.kind === 'enum_value' && c.enum_group) {
      enumGroups.set(c.enum_group, (enumGroups.get(c.enum_group) ?? 0) + 1);
    }
  }
  for (const [grp, count] of enumGroups.entries()) {
    if (count < 2) {
      issues.push({ severity: 'error', gate: 'structural', ns, message: `Enum group '${grp}' has fewer than 2 values (${count})` });
    }
  }

  // Edges reference valid concepts
  for (const e of ont.edges) {
    if (!conceptNames.has(e.subject)) {
      issues.push({ severity: 'error', gate: 'structural', ns, message: `Edge references missing subject ${e.subject}` });
    }
    if (!conceptNames.has(e.predicate)) {
      issues.push({ severity: 'error', gate: 'structural', ns, message: `Edge references missing predicate ${e.predicate}` });
    }
    if (e.object && !conceptNames.has(e.object)) {
      issues.push({ severity: 'error', gate: 'structural', ns, message: `Edge references missing object ${e.object}` });
    }
  }

  // 2. Semantic: constraints reference valid concepts + state_transition has terminals
  for (const con of ont.constraints) {
    if (!conceptNames.has(con.concept)) {
      issues.push({ severity: 'error', gate: 'semantic', ns, message: `Constraint ${con.id} references missing concept ${con.concept}` });
    }
    if (con.kind === 'state_transition') {
      const terminals = con.spec?.terminals;
      if (!Array.isArray(terminals) || terminals.length === 0) {
        issues.push({ severity: 'error', gate: 'semantic', ns, message: `state_transition constraint ${con.id} missing terminals` });
      }
    }
  }

  // 3. Language: every class and enum_value has an English pref label and definition
  const enPrefLabels = new Set(
    ont.labels.filter((l) => l.lang === 'en' && l.label_type === 'pref').map((l) => l.concept)
  );
  for (const c of ont.concepts) {
    if (c.kind === 'class' || c.kind === 'enum_value') {
      if (!enPrefLabels.has(c.local_name)) {
        issues.push({ severity: 'error', gate: 'language', ns, message: `Concept ${c.local_name} missing English pref label` });
      }
      if (!c.definition_en || c.definition_en.trim().length < 8) {
        issues.push({ severity: 'error', gate: 'language', ns, message: `Concept ${c.local_name} missing definition_en` });
      }
    }
  }

  // 4. Standards: none verified without verified_by
  for (const s of ont.standards) {
    if (!conceptNames.has(s.concept)) {
      issues.push({ severity: 'error', gate: 'standards', ns, message: `Standard ref ${s.standard}:${s.ref_id} references missing concept ${s.concept}` });
    }
    if (s.verification === 'verified' && (!s.verified_by || !s.verified_on)) {
      issues.push({ severity: 'error', gate: 'standards', ns, message: `Standard ref ${s.standard}:${s.ref_id} marked verified without verified_by/verified_on` });
    }
  }

  // 5. Interface & Crosswalk checks
  for (const iface of ont.interfaces) {
    if (!conceptNames.has(iface.concept)) {
      issues.push({ severity: 'error', gate: 'interface', ns, message: `Interface references missing concept ${iface.concept}` });
    }
    const hasCw = crosswalks.some(
      (cw) =>
        (iface.direction === 'export' && cw.source_ns === ns && cw.source_field === iface.handoff_field) ||
        (iface.direction === 'import' && cw.target_ns === ns && cw.target_field === iface.handoff_field)
    );
    if (!hasCw) {
      issues.push({
        severity: 'warning',
        gate: 'crosswalk',
        ns,
        message: `Interface ${iface.direction} field '${iface.handoff_field}' (${iface.concept}) has no crosswalk entry`,
      });
    }
  }

  // 6. Competency questions
  for (const cq of ont.competency_questions) {
    const res = evaluateCompetencyQuestion(ont, cq);
    if (!res.passed) {
      issues.push({ severity: 'error', gate: 'competency', ns, message: `CQ ${cq.id} failed: ${res.detail}` });
    }
  }

  return issues;
}
