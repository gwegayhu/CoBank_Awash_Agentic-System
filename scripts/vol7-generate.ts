import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import { writeAllGeneratedArtefacts } from '../server/workflows/compiler.ts';
import { runVol7EvalSuite } from '../server/ontology/evals.ts';

const args = process.argv.slice(2);

if (args[0] === '--new-agent' && args[1]) {
  const id = args[1].toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const ontDir = path.resolve(process.cwd(), 'server', 'ontology', 'library', id);
  const wfDir = path.resolve(process.cwd(), 'server', 'workflows', 'library', id);
  if (fs.existsSync(ontDir) || fs.existsSync(wfDir)) {
    console.error(`Agent/namespace '${id}' already exists.`);
    process.exit(1);
  }
  fs.mkdirSync(ontDir, { recursive: true });
  fs.mkdirSync(wfDir, { recursive: true });
  fs.writeFileSync(
    path.join(ontDir, 'ontology.yaml'),
    YAML.stringify({
      meta: {
        prefix: id,
        agent_id: `agent-${id}`,
        title: `${id} Ontology (PROPOSED Starter)`,
        base_iri: `https://agenticbank.alta.et/ont/${id}#`,
        owner: 'TBD Business Owner',
        technical_owner: 'TBD Technical Owner',
        status: 'draft',
        version: 1,
        description: 'Scaffolded starter ontology. Author concepts, definitions, and constraints before release.',
      },
      concepts: [
        { local_name: 'Case', kind: 'class', status: 'proposed', valid_from: '2026-12-21', definition_en: 'Primary domain case record.', source: 'Starter Template' },
        { local_name: 'status_open', kind: 'enum_value', enum_group: 'case_status', status: 'proposed', valid_from: '2026-12-21', definition_en: 'Open case awaiting review.', source: 'Starter Template' },
        { local_name: 'status_closed', kind: 'enum_value', enum_group: 'case_status', status: 'proposed', valid_from: '2026-12-21', definition_en: 'Closed case after verification.', source: 'Starter Template' },
      ],
      edges: [],
    }),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(ontDir, 'labels.yaml'),
    YAML.stringify({
      namespace: id,
      labels: [
        { concept: 'Case', lang: 'en', script: 'Latn', label_type: 'pref', text: 'Case', review_status: 'reviewed' },
        { concept: 'status_open', lang: 'en', script: 'Latn', label_type: 'pref', text: 'Open', review_status: 'reviewed' },
        { concept: 'status_closed', lang: 'en', script: 'Latn', label_type: 'pref', text: 'Closed', review_status: 'reviewed' },
      ],
    }),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(wfDir, 'workflow.yaml'),
    YAML.stringify({
      workflow_id: `${id}.run`,
      agent_id: id,
      title: `${id} Workflow (PROPOSED Starter)`,
      version: 1,
      ontology_release_ref: `${id}@1`,
      state_schema: `schemas.${id}State`,
      state_keys: ['input', 'result', 'verified'],
      budgets: { max_steps: 20, max_seconds: 60, max_tokens: 15000, max_cost: 'CONFIG' },
      checkpoint: 'postgres',
      entry: 'intake',
      nodes: [
        { id: 'intake', label: 'Intake & Validate', type: 'rule', reads: ['input'], writes: ['result'], ontology: { concepts_in: [`${id}:Case`], concepts_out: [`${id}:Case`] }, timeout_s: 10 },
        { id: 'verify', label: 'Verify Output', type: 'verifier', reads: ['result'], writes: ['verified'], ontology: { concepts_in: [`${id}:Case`], concepts_out: [`${id}:Case`] }, timeout_s: 10 },
        { id: 'review_gate', label: 'Human Approval Gate', type: 'human_gate', reads: ['result'], writes: ['result'], ontology: { concepts_in: [`${id}:Case`], concepts_out: [`${id}:Case`] }, timeout_s: 30 },
      ],
      edges: [
        { from: 'intake', to: 'verify', kind: 'normal' },
        { from: 'verify', to: 'review_gate', when: 'state.verified', kind: 'normal' },
        { from: 'verify', to: 'failed_safe', when: 'not state.verified', kind: 'error' },
        { from: 'review_gate', to: 'completed', kind: 'normal' },
      ],
      interrupts: [{ node: 'review_gate', role: 'Approver', sla: 'PT4H', on_timeout: 'escalate' }],
      terminals: ['completed', 'failed_safe'],
      guards: { max_loops: {}, forbid_tools: ['action.execute_*'] },
      audit: { emit_on: ['enter', 'exit', 'error'], include: ['inputs_hash', 'outputs_hash', 'ontology_release_id'] },
    }),
    'utf-8'
  );
  console.log(`Scaffolded starter ontology and workflow for '${id}'.`);
  process.exit(0);
}

const generated = writeAllGeneratedArtefacts();
console.log(`Generated ${generated.length} artefacts (Mermaid diagrams + Markdown docs).`);

if (args.includes('--verify')) {
  const report = runVol7EvalSuite();
  console.log(JSON.stringify(report.summary, null, 2));
  if (!report.all_passed) {
    console.error('Failures detected:');
    console.error('Ontology errors:', report.ontology_issues.filter((i) => i.severity === 'error'));
    console.error('Failed CQs:', report.competency_results.filter((c) => !c.passed));
    console.error('Failed constraints:', report.constraint_tests.filter((c) => !c.blocked));
    console.error('Failed crosswalks:', report.crosswalk_tests.filter((c) => !c.passed));
    console.error('Failed workflows:', report.workflow_tests.filter((w) => w.structural_errors > 0 || !w.diagram_in_sync || !w.degraded_ok || !w.kill_switch_ok || !w.idempotent_ok));
    process.exit(1);
  }
}
