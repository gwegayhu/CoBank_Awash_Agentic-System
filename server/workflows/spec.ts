import { z } from 'zod';

export const NODE_TYPES = [
  'tool',
  'rule',
  'llm',
  'router',
  'subgraph',
  'human_gate',
  'verifier',
  'fanout',
  'parallel_fanout',
  'join',
  'compensate',
] as const;

export const WorkflowNodeSchema = z.object({
  id: z.string().min(2).regex(/^[a-z0-9_]+$/),
  label: z.string().min(2).optional(),
  type: z.enum(NODE_TYPES),
  tool: z.string().optional(),
  reads: z.array(z.string()).default([]),
  writes: z.array(z.string()).default([]),
  ontology: z
    .object({
      concepts_in: z.array(z.string()).default([]),
      concepts_out: z.array(z.string()).default([]),
    })
    .default({ concepts_in: [], concepts_out: [] }),
  timeout_s: z.number().int().min(1).max(600).default(30),
  retry: z
    .object({
      max: z.number().int().min(0).max(5).default(0),
      backoff: z.enum(['none', 'linear', 'exponential']).default('exponential'),
      only_if: z.string().default('safe_to_retry'),
    })
    .optional(),
  on_error: z.string().optional(),
  compensation_node: z.string().optional(),
  description: z.string().optional(),
});

export const WorkflowEdgeSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  when: z.string().optional(),
  kind: z.enum(['normal', 'error', 'compensation', 'loop']).default('normal'),
  label: z.string().optional(),
});

export const WorkflowInterruptSchema = z.object({
  node: z.string().min(1),
  role: z.string().min(1),
  sla: z.string().min(2),
  on_timeout: z.string().min(2),
});

export const WorkflowSpecSchema = z.object({
  workflow_id: z.string().min(3),
  agent_id: z.string().min(2),
  title: z.string().min(3),
  version: z.number().int().min(1),
  ontology_release_ref: z.string().min(3),
  state_schema: z.string().min(3),
  state_keys: z.array(z.string()).min(1),
  budgets: z.object({
    max_steps: z.number().int().min(1),
    max_seconds: z.number().int().min(1),
    max_tokens: z.number().int().min(0),
    max_cost: z.string().default('CONFIG'),
  }),
  checkpoint: z.enum(['postgres', 'file_backed_dev']).default('postgres'),
  entry: z.string().min(1),
  nodes: z.array(WorkflowNodeSchema).min(2),
  edges: z.array(WorkflowEdgeSchema).min(1),
  interrupts: z.array(WorkflowInterruptSchema).default([]),
  terminals: z.array(z.string()).min(1),
  guards: z.object({
    max_loops: z.record(z.string(), z.number().int().min(1)).default({}),
    max_children: z.number().int().min(1).max(32).optional(),
    max_depth: z.number().int().min(1).max(5).optional(),
    max_replans: z.number().int().min(0).max(5).optional(),
    cycle_detection: z.string().optional(),
    kill_switch_every_node: z.boolean().optional(),
    forbid_tools: z.array(z.string()).default(['action.execute_*']),
  }),
  audit: z.object({
    emit_on: z.array(z.enum(['enter', 'exit', 'error'])).default(['enter', 'exit', 'error']),
    include: z.array(z.string()).default(['inputs_hash', 'outputs_hash', 'ontology_release_id']),
  }),
  description: z.string().optional(),
  note: z.string().optional(),
});

export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;
export type WorkflowEdge = z.infer<typeof WorkflowEdgeSchema>;
export type WorkflowSpec = z.infer<typeof WorkflowSpecSchema>;

/**
 * Restricted safe edge-condition evaluator (NO eval / NO new Function).
 * Supports boolean literals, `state.a.b`, negation `not expr`, `==`, `!=`, and `and` / `or`.
 */
export function evaluateEdgeCondition(expr: string | undefined, state: Record<string, unknown>): boolean {
  if (!expr || !expr.trim() || expr.trim() === 'true') return true;
  if (expr.trim() === 'false') return false;

  // Reject unsafe characters or call expressions
  if (/[;(){}[\]`$]|=>|\b(eval|function|constructor|proto|require|import|process)\b/i.test(expr)) {
    throw new Error(`Unsafe edge condition expression rejected: '${expr}'`);
  }

  const resolveRef = (token: string): unknown => {
    const t = token.trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null') return null;
    if (/^['"].*['"]$/.test(t)) return t.slice(1, -1);
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (t.startsWith('state.')) {
      const parts = t.slice(6).split('.');
      let cur: unknown = state;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
          cur = (cur as Record<string, unknown>)[p];
        } else {
          return undefined;
        }
      }
      return cur;
    }
    return t;
  };

  const evalAtom = (raw: string): boolean => {
    const s = raw.trim();
    if (s.startsWith('not ')) return !evalAtom(s.slice(4));
    if (s.includes('==')) {
      const [lhs, rhs] = s.split('==');
      return resolveRef(lhs) === resolveRef(rhs);
    }
    if (s.includes('!=')) {
      const [lhs, rhs] = s.split('!=');
      return resolveRef(lhs) !== resolveRef(rhs);
    }
    if (s.includes('<=')) {
      const [lhs, rhs] = s.split('<=');
      return Number(resolveRef(lhs)) <= Number(resolveRef(rhs));
    }
    if (s.includes('>=')) {
      const [lhs, rhs] = s.split('>=');
      return Number(resolveRef(lhs)) >= Number(resolveRef(rhs));
    }
    if (s.includes('<')) {
      const [lhs, rhs] = s.split('<');
      return Number(resolveRef(lhs)) < Number(resolveRef(rhs));
    }
    if (s.includes('>')) {
      const [lhs, rhs] = s.split('>');
      return Number(resolveRef(lhs)) > Number(resolveRef(rhs));
    }
    return Boolean(resolveRef(s));
  };

  // Evaluate OR clauses of AND clauses
  return expr
    .split(/\s+or\s+/i)
    .some((orPart) => orPart.split(/\s+and\s+/i).every((andPart) => evalAtom(andPart)));
}

export interface WorkflowValidationIssue {
  severity: 'error' | 'warning';
  rule: string;
  message: string;
}

export function validateWorkflowSpec(spec: WorkflowSpec): WorkflowValidationIssue[] {
  const issues: WorkflowValidationIssue[] = [];
  const nodeIds = new Set<string>();
  const terminalSet = new Set(spec.terminals);
  const stateKeySet = new Set(spec.state_keys);

  for (const n of spec.nodes) {
    if (nodeIds.has(n.id)) {
      issues.push({ severity: 'error', rule: 'duplicate_node', message: `Duplicate node id '${n.id}'` });
    }
    nodeIds.add(n.id);

    // Check forbidden tools
    if (n.tool) {
      for (const pat of spec.guards.forbid_tools) {
        const regex = new RegExp('^' + pat.replace(/\*/g, '.*') + '$');
        if (regex.test(n.tool)) {
          issues.push({ severity: 'error', rule: 'forbidden_tool', message: `Node '${n.id}' uses forbidden tool '${n.tool}'` });
        }
      }
    }

    // Check declared state keys
    for (const k of [...n.reads, ...n.writes]) {
      if (!stateKeySet.has(k)) {
        issues.push({ severity: 'error', rule: 'undeclared_state_key', message: `Node '${n.id}' references undeclared state key '${k}'` });
      }
    }

    if (n.on_error && !nodeIds.has(n.on_error) && !spec.nodes.some((x) => x.id === n.on_error) && !terminalSet.has(n.on_error)) {
      issues.push({ severity: 'error', rule: 'missing_error_target', message: `Node '${n.id}' on_error target '${n.on_error}' not found` });
    }
  }

  if (!nodeIds.has(spec.entry)) {
    issues.push({ severity: 'error', rule: 'missing_entry', message: `Entry node '${spec.entry}' not found` });
  }

  // Validate edges and condition syntax
  const adj = new Map<string, string[]>();
  for (const e of spec.edges) {
    if (!nodeIds.has(e.from)) {
      issues.push({ severity: 'error', rule: 'invalid_edge_from', message: `Edge from unknown node '${e.from}'` });
    }
    if (!nodeIds.has(e.to) && !terminalSet.has(e.to)) {
      issues.push({ severity: 'error', rule: 'invalid_edge_to', message: `Edge to unknown node/terminal '${e.to}'` });
    }
    const list = adj.get(e.from) ?? [];
    list.push(e.to);
    adj.set(e.from, list);

    if (e.when) {
      try {
        evaluateEdgeCondition(e.when, {});
      } catch (err) {
        issues.push({ severity: 'error', rule: 'invalid_edge_expr', message: err instanceof Error ? err.message : 'Invalid condition' });
      }
    }
  }

  // Reachability from entry
  const reachable = new Set<string>();
  const queue = [spec.entry];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (reachable.has(cur)) continue;
    reachable.add(cur);
    const node = spec.nodes.find((n) => n.id === cur);
    if (node?.on_error) queue.push(node.on_error);
    if (node?.compensation_node) queue.push(node.compensation_node);
    for (const nxt of adj.get(cur) ?? []) queue.push(nxt);
  }
  for (const n of spec.nodes) {
    if (!reachable.has(n.id)) {
      issues.push({ severity: 'error', rule: 'unreachable_node', message: `Node '${n.id}' is unreachable from entry '${spec.entry}'` });
    }
  }

  // Dead-end check (every non-terminal node must have outgoing edge or on_error)
  for (const n of spec.nodes) {
    const outs = adj.get(n.id) ?? [];
    if (outs.length === 0 && !n.on_error && !terminalSet.has(n.id)) {
      issues.push({ severity: 'error', rule: 'dead_end', message: `Node '${n.id}' has no outgoing edge to another node or terminal` });
    }
  }

  // Human gate presence check
  const hasHumanGate = spec.nodes.some((n) => n.type === 'human_gate');
  if (!hasHumanGate) {
    issues.push({ severity: 'warning', rule: 'missing_human_gate', message: 'Workflow has no human_gate node for proposal review.' });
  }

  // Verifier presence check
  const hasVerifier = spec.nodes.some((n) => n.type === 'verifier');
  if (!hasVerifier) {
    issues.push({ severity: 'error', rule: 'missing_verifier', message: 'Workflow must include a verifier node before reaching completion terminals.' });
  }

  // Interrupts point to real nodes
  for (const intr of spec.interrupts) {
    if (!nodeIds.has(intr.node)) {
      issues.push({ severity: 'error', rule: 'invalid_interrupt', message: `Interrupt references unknown node '${intr.node}'` });
    }
  }

  return issues;
}
