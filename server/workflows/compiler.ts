import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import { loadAllCrosswalks, loadAllOntologies } from '../ontology/loader.ts';
import { WorkflowSpecSchema, type WorkflowSpec, validateWorkflowSpec } from './spec.ts';

const WORKFLOWS_LIB = path.resolve(process.cwd(), 'server', 'workflows', 'library');
const DOCS_WF_DIR = path.resolve(process.cwd(), 'docs', 'workflows');
const DOCS_ONT_DIR = path.resolve(process.cwd(), 'docs', 'ontology');

let cachedWorkflows: Map<string, WorkflowSpec> | null = null;
let cachedWorkflowDirs: Map<string, string> | null = null;

export function loadAllWorkflows(forceReload = false): Map<string, WorkflowSpec> {
  if (cachedWorkflows && !forceReload) return cachedWorkflows;
  const map = new Map<string, WorkflowSpec>();
  const dirs = new Map<string, string>();
  if (!fs.existsSync(WORKFLOWS_LIB)) return map;

  for (const dir of fs.readdirSync(WORKFLOWS_LIB).sort()) {
    const file = path.join(WORKFLOWS_LIB, dir, 'workflow.yaml');
    if (!fs.existsSync(file)) continue;
    const raw = YAML.parse(fs.readFileSync(file, 'utf-8'));
    const parsed = WorkflowSpecSchema.parse(raw);
    map.set(parsed.workflow_id, parsed);
    dirs.set(parsed.workflow_id, dir);
  }
  cachedWorkflows = map;
  cachedWorkflowDirs = dirs;
  return map;
}

export function getWorkflowDirName(workflowId: string): string {
  if (!cachedWorkflowDirs) loadAllWorkflows();
  return cachedWorkflowDirs?.get(workflowId) ?? workflowId.replace(/\./g, '_');
}

export function findWorkflow(idOrAgent: string): WorkflowSpec | undefined {
  const all = loadAllWorkflows();
  if (all.has(idOrAgent)) return all.get(idOrAgent);
  for (const spec of all.values()) {
    if (spec.agent_id === idOrAgent || getWorkflowDirName(spec.workflow_id) === idOrAgent) {
      return spec;
    }
  }
  return undefined;
}

function mermaidNodeShape(id: string, label: string, type: string): string {
  const safe = label.replace(/"/g, "'");
  switch (type) {
    case 'router':
      return `  ${id}{"${safe}"}`;
    case 'human_gate':
      return `  ${id}[["👤 ${safe}"]]`;
    case 'verifier':
      return `  ${id}[("✓ ${safe}")]`;
    case 'llm':
      return `  ${id}(["✦ ${safe}"])`;
    case 'compensate':
      return `  ${id}(("↩ ${safe}"))`;
    case 'fanout':
    case 'parallel_fanout':
    case 'join':
      return `  ${id}[/"${safe}"/]`;
    default:
      return `  ${id}["${safe}"]`;
  }
}

export function compileWorkflowToMermaid(spec: WorkflowSpec): string {
  const lines: string[] = [
    'flowchart TD',
    `  %% Generated from workflow.yaml (${spec.workflow_id} v${spec.version}, ontology: ${spec.ontology_release_ref})`,
    '  classDef tool fill:#eff6ff,stroke:#1d4ed8,stroke-width:1.5px,color:#0f172a',
    '  classDef rule fill:#f0fdf4,stroke:#15803d,stroke-width:1.5px,color:#0f172a',
    '  classDef llm fill:#f5f3ff,stroke:#6d28d9,stroke-width:1.5px,color:#0f172a',
    '  classDef router fill:#fffbeb,stroke:#d97706,stroke-width:1.5px,color:#0f172a',
    '  classDef fanout fill:#e0f2fe,stroke:#0369a1,stroke-width:1.5px,color:#0f172a',
    '  classDef parallel_fanout fill:#e0f2fe,stroke:#0369a1,stroke-width:1.5px,color:#0f172a',
    '  classDef join fill:#e0e7ff,stroke:#4338ca,stroke-width:1.5px,color:#0f172a',
    '  classDef human_gate fill:#fef2f2,stroke:#dc2626,stroke-width:2px,color:#7f1d1d',
    '  classDef verifier fill:#ecfeff,stroke:#0e7490,stroke-width:2px,color:#164e63',
    '  classDef compensate fill:#fff7ed,stroke:#c2410c,stroke-width:1.5px,color:#7c2d12',
    '  classDef terminal fill:#0f172a,stroke:#0f172a,color:#ffffff',
    '',
  ];

  for (const n of spec.nodes) {
    lines.push(mermaidNodeShape(n.id, n.label ?? n.id, n.type));
    lines.push(`  class ${n.id} ${n.type}`);
  }
  lines.push('');
  for (const t of spec.terminals) {
    lines.push(`  ${t}((("${t}")))`);
    lines.push(`  class ${t} terminal`);
  }
  lines.push('');

  for (const e of spec.edges) {
    const lbl = e.label || (e.when ? e.when.replace(/"/g, "'") : '');
    const arrow = e.kind === 'error' || e.kind === 'compensation' ? '-.->' : '-->';
    if (lbl) lines.push(`  ${e.from} ${arrow}|"${lbl}"| ${e.to}`);
    else lines.push(`  ${e.from} ${arrow} ${e.to}`);
  }

  for (const n of spec.nodes) {
    if (n.on_error && !spec.edges.some((e) => e.from === n.id && e.to === n.on_error)) {
      lines.push(`  ${n.id} -.->|"on_error"| ${n.on_error}`);
    }
  }

  return lines.join('\n') + '\n';
}

export function compileWorkflowToMarkdown(spec: WorkflowSpec): string {
  const issues = validateWorkflowSpec(spec);
  const mermaid = compileWorkflowToMermaid(spec);
  const lines: string[] = [
    `# Workflow: ${spec.title} (\`${spec.workflow_id}\`)`,
    '',
    `> **Generated artefact** — single source of truth: \`server/workflows/library/${getWorkflowDirName(spec.workflow_id)}/workflow.yaml\`. Do not edit by hand.`,
    '',
    `- **Agent ID:** \`${spec.agent_id}\``,
    `- **Version:** \`${spec.version}\``,
    `- **Ontology Binding:** \`${spec.ontology_release_ref}\``,
    `- **State Schema:** \`${spec.state_schema}\``,
    `- **Checkpoint Mode:** \`${spec.checkpoint}\` (Postgres DDL ready; dev runtime persists checkpoints to \`data/workflow-checkpoints.json\`)`,
    `- **Budgets:** max_steps=${spec.budgets.max_steps}, max_seconds=${spec.budgets.max_seconds}, max_tokens=${spec.budgets.max_tokens}, max_cost=${spec.budgets.max_cost}`,
    `- **Terminals:** ${spec.terminals.map((t) => `\`${t}\``).join(', ')}`,
    `- **Forbidden Tools:** ${spec.guards.forbid_tools.map((t) => `\`${t}\``).join(', ')}`,
    `- **Structural Validation:** ${issues.filter((i) => i.severity === 'error').length} error(s), ${issues.filter((i) => i.severity === 'warning').length} warning(s)`,
    '',
    '## Diagram (Mermaid)',
    '```mermaid',
    mermaid.trim(),
    '```',
    '',
    '## Nodes',
    '| ID | Type | Tool | Reads | Writes | Concepts Out | Timeout |',
    '|---|---|---|---|---|---|---|',
    ...spec.nodes.map(
      (n) =>
        `| \`${n.id}\` | \`${n.type}\` | ${n.tool ? `\`${n.tool}\`` : '—'} | ${n.reads.join(', ') || '—'} | ${n.writes.join(', ') || '—'} | ${n.ontology.concepts_out.join(', ') || '—'} | ${n.timeout_s}s |`
    ),
    '',
    '## Edges',
    '| From | To | Kind | Condition |',
    '|---|---|---|---|',
    ...spec.edges.map((e) => `| \`${e.from}\` | \`${e.to}\` | \`${e.kind}\` | ${e.when ? `\`${e.when}\`` : 'unconditional'} |`),
    '',
  ];

  if (spec.interrupts.length > 0) {
    lines.push('## Human Gates & Interrupts', '| Node | Role | SLA | On Timeout |', '|---|---|---|---|');
    for (const intr of spec.interrupts) {
      lines.push(`| \`${intr.node}\` | \`${intr.role}\` | \`${intr.sla}\` | \`${intr.on_timeout}\` |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function compileOntologyToMarkdown(ns: string): string | null {
  const ont = loadAllOntologies().get(ns);
  if (!ont) return null;
  const cw = loadAllCrosswalks().filter((c) => c.source_ns === ns || c.target_ns === ns);

  const lines: string[] = [
    `# Ontology: ${ont.meta.title} (\`${ns}\`)`,
    '',
    `> **Generated artefact** — single source of truth: \`server/ontology/library/${ns}/*.yaml\`. Do not edit by hand.`,
    '',
    `- **Release ID:** \`${ont.release_id}\``,
    `- **Content Hash:** \`${ont.content_hash}\``,
    `- **Owner:** ${ont.meta.owner} (Technical: ${ont.meta.technical_owner})`,
    `- **Agent:** \`${ont.meta.agent_id}\``,
    `- **Concepts:** ${ont.concepts.length} · **Edges:** ${ont.edges.length} · **Constraints:** ${ont.constraints.length} · **Competency Questions:** ${ont.competency_questions.length}`,
    '',
    '## Core Concepts',
    '| Concept | Kind | Status | Enum Group | Definition |',
    '|---|---|---|---|---|',
    ...ont.concepts.map(
      (c) => `| \`${ns}:${c.local_name}\` | \`${c.kind}\` | \`${c.status}\` | ${c.enum_group ? `\`${c.enum_group}\`` : '—'} | ${c.definition_en} |`
    ),
    '',
    '## Constraints',
    '| ID | Concept | Kind | Severity | Description |',
    '|---|---|---|---|---|',
    ...ont.constraints.map((c) => `| \`${c.id}\` | \`${c.concept}\` | \`${c.kind}\` | **${c.severity}** | ${c.description} |`),
    '',
    '## Standards Anchors (Verification Status)',
    '| Concept | Standard | Ref ID | Match Type | Verification | Verified By |',
    '|---|---|---|---|---|---|',
    ...ont.standards.map(
      (s) => `| \`${s.concept}\` | ${s.standard} | \`${s.ref_id}\` | \`${s.match_type}\` | **${s.verification}** | ${s.verified_by ?? '—'} |`
    ),
    '',
    '## Crosswalks',
    '| ID | Source | Target | Relation | Status |',
    '|---|---|---|---|---|',
    ...cw.map(
      (c) =>
        `| \`${c.id}\` | \`${c.source_ns}.${c.source_field}\` | \`${c.target_ns}.${c.target_field}\` | \`${c.relation}\` | **${c.status}** |`
    ),
    '',
  ];

  return lines.join('\n');
}

export function writeAllGeneratedArtefacts() {
  fs.mkdirSync(DOCS_WF_DIR, { recursive: true });
  fs.mkdirSync(DOCS_ONT_DIR, { recursive: true });

  const wfs = loadAllWorkflows(true);
  const generated: string[] = [];
  for (const spec of wfs.values()) {
    const dirName = getWorkflowDirName(spec.workflow_id);
    const mmdPath = path.join(WORKFLOWS_LIB, dirName, 'workflow.mmd');
    fs.writeFileSync(mmdPath, compileWorkflowToMermaid(spec), 'utf-8');
    const mdPath = path.join(DOCS_WF_DIR, `${dirName}.md`);
    fs.writeFileSync(mdPath, compileWorkflowToMarkdown(spec), 'utf-8');
    generated.push(mmdPath, mdPath);
  }

  const onts = loadAllOntologies(true);
  for (const ns of onts.keys()) {
    const md = compileOntologyToMarkdown(ns);
    if (md) {
      const mdPath = path.join(DOCS_ONT_DIR, `${ns}.md`);
      fs.writeFileSync(mdPath, md, 'utf-8');
      generated.push(mdPath);
    }
  }
  return generated;
}

export interface NodeUpdatePayload {
  label?: string;
  type?: WorkflowSpec['nodes'][number]['type'];
  description?: string;
  tool?: string | null;
  timeout_s?: number;
  on_error?: string | null;
  retry?: { max: number; backoff: 'none' | 'linear' | 'exponential'; only_if: string } | null;
  reads?: string[];
  writes?: string[];
  ontology?: { concepts_in: string[]; concepts_out: string[] };
  interrupt?: { role: string; sla: string; on_timeout: string } | null;
  outgoing_edges?: { index: number; to: string; label?: string; when?: string; kind?: 'normal' | 'error' | 'compensation' | 'loop' }[];
}

export function updateWorkflowNode(
  idOrAgent: string,
  nodeId: string,
  patch: NodeUpdatePayload
):
  | { ok: true; spec: WorkflowSpec; mermaid: string; issues: ReturnType<typeof validateWorkflowSpec> }
  | { ok: false; status: number; error: string; issues?: ReturnType<typeof validateWorkflowSpec> } {
  const existing = findWorkflow(idOrAgent);
  if (!existing) {
    return { ok: false, status: 404, error: `Workflow '${idOrAgent}' not found.` };
  }
  const nodeIndex = existing.nodes.findIndex((n) => n.id === nodeId);
  if (nodeIndex === -1) {
    return { ok: false, status: 404, error: `Node '${nodeId}' not found in workflow '${existing.workflow_id}'.` };
  }

  const nextNodes = existing.nodes.map((n, idx) => {
    if (idx !== nodeIndex) return n;
    const updated: WorkflowSpec['nodes'][number] = {
      ...n,
      ...(patch.label !== undefined ? { label: patch.label.trim() || undefined } : {}),
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() || undefined } : {}),
      ...(patch.timeout_s !== undefined ? { timeout_s: patch.timeout_s } : {}),
      ...(patch.reads !== undefined ? { reads: patch.reads } : {}),
      ...(patch.writes !== undefined ? { writes: patch.writes } : {}),
      ...(patch.ontology !== undefined ? { ontology: patch.ontology } : {}),
    };
    if (patch.tool === null || patch.tool === '') {
      delete updated.tool;
    } else if (patch.tool !== undefined) {
      updated.tool = patch.tool.trim();
    }
    if (patch.on_error === null || patch.on_error === '') {
      delete updated.on_error;
    } else if (patch.on_error !== undefined) {
      updated.on_error = patch.on_error.trim();
    }
    if (patch.retry === null) {
      delete updated.retry;
    } else if (patch.retry !== undefined) {
      updated.retry = patch.retry;
    }
    return updated;
  });

  const nextEdges = existing.edges.map((e) => ({ ...e }));
  if (patch.outgoing_edges) {
    const outIndices = existing.edges
      .map((e, i) => (e.from === nodeId ? i : -1))
      .filter((i) => i >= 0);
    for (const eu of patch.outgoing_edges) {
      const targetIdx = outIndices[eu.index];
      if (targetIdx === undefined) continue;
      const cur = { ...nextEdges[targetIdx], to: eu.to };
      if (eu.kind) cur.kind = eu.kind;
      if (eu.label !== undefined) {
        if (eu.label.trim()) cur.label = eu.label.trim();
        else delete cur.label;
      }
      if (eu.when !== undefined) {
        if (eu.when.trim()) cur.when = eu.when.trim();
        else delete cur.when;
      }
      nextEdges[targetIdx] = cur;
    }
  }

  let nextInterrupts = [...existing.interrupts];
  if (patch.interrupt === null) {
    nextInterrupts = nextInterrupts.filter((it) => it.node !== nodeId);
  } else if (patch.interrupt !== undefined) {
    const existingIdx = nextInterrupts.findIndex((it) => it.node === nodeId);
    const entry = {
      node: nodeId,
      role: patch.interrupt.role.trim(),
      sla: patch.interrupt.sla.trim(),
      on_timeout: patch.interrupt.on_timeout.trim(),
    };
    if (existingIdx >= 0) nextInterrupts[existingIdx] = entry;
    else nextInterrupts.push(entry);
  }

  const candidateRaw = {
    ...existing,
    nodes: nextNodes,
    edges: nextEdges,
    interrupts: nextInterrupts,
  };

  const parsed = WorkflowSpecSchema.safeParse(candidateRaw);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }

  const issues = validateWorkflowSpec(parsed.data);
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    return {
      ok: false,
      status: 400,
      error: `Validation blocked save: ${errors.map((e) => e.message).join(' | ')}`,
      issues,
    };
  }

  const dirName = getWorkflowDirName(parsed.data.workflow_id);
  const yamlPath = path.join(WORKFLOWS_LIB, dirName, 'workflow.yaml');
  fs.writeFileSync(yamlPath, YAML.stringify(parsed.data), 'utf-8');

  const mermaid = compileWorkflowToMermaid(parsed.data);
  const mmdPath = path.join(WORKFLOWS_LIB, dirName, 'workflow.mmd');
  fs.writeFileSync(mmdPath, mermaid, 'utf-8');
  fs.mkdirSync(DOCS_WF_DIR, { recursive: true });
  fs.writeFileSync(path.join(DOCS_WF_DIR, `${dirName}.md`), compileWorkflowToMarkdown(parsed.data), 'utf-8');

  // Refresh cache
  if (cachedWorkflows) {
    cachedWorkflows.set(parsed.data.workflow_id, parsed.data);
  }

  return { ok: true, spec: parsed.data, mermaid, issues };
}
