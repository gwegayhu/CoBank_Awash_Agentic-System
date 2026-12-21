import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { loadAllOntologies } from '../ontology/loader.ts';
import { recordUsageEvent } from '../ontology/service.ts';
import { evaluateEdgeCondition, type WorkflowSpec } from './spec.ts';

export interface WorkflowCheckpoint {
  execution_key: string;
  workflow_id: string;
  agent_id: string;
  ontology_release_id: string;
  current_node: string;
  terminal: string | null;
  status: 'running' | 'paused_human_gate' | 'completed' | 'degraded_complete' | 'failed_safe' | 'quarantined';
  degraded: boolean;
  steps_executed: {
    node_id: string;
    type: string;
    status: 'ok' | 'paused' | 'error' | 'compensated' | 'skipped';
    duration_ms: number;
    inputs_hash: string;
    outputs_hash: string;
    ontology_release_id: string;
    note: string;
  }[];
  state: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

const CHECKPOINT_FILE = path.resolve(process.cwd(), 'data', 'workflow-checkpoints.json');
const checkpoints = new Map<string, WorkflowCheckpoint>();

function hashShort(data: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(data ?? null)).digest('hex').slice(0, 12);
}

function persistCheckpoints() {
  try {
    const dir = path.dirname(CHECKPOINT_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const recent = Array.from(checkpoints.values()).slice(-50);
    const tmp = `${CHECKPOINT_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(recent, null, 2), 'utf-8');
    fs.renameSync(tmp, CHECKPOINT_FILE);
  } catch {
    // keep in memory
  }
}

export function listCheckpoints(limit = 20): WorkflowCheckpoint[] {
  return Array.from(checkpoints.values()).reverse().slice(0, limit);
}

/**
 * Deterministic executable state-graph simulator with idempotency, loop bounds,
 * human-gate pause, degraded LLM path, and fault-injection support.
 */
export function runCompiledWorkflow(params: {
  spec: WorkflowSpec;
  executionKey?: string;
  initialState?: Record<string, unknown>;
  faultInjection?: 'none' | 'llm_unavailable' | 'tool_timeout' | 'kill_switch' | 'validation_fail';
}): WorkflowCheckpoint {
  const execKey = params.executionKey || `WF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  // Idempotency guarantee: never duplicate side effects for same execution_key
  const existing = checkpoints.get(execKey);
  if (existing && !params.faultInjection) {
    return existing;
  }

  const ns = params.spec.ontology_release_ref.split('@')[0];
  const ont = loadAllOntologies().get(ns);
  const ontReleaseId = ont?.release_id ?? params.spec.ontology_release_ref;

  const state: Record<string, unknown> = {
    control_totals: { ok: true },
    control_totals_ok: true,
    schema_ok: true,
    policy_ok: true,
    steps_denied: false,
    verified: true,
    ambiguous: false,
    needs_clarification: false,
    conflict: false,
    has_gap: false,
    replans: 0,
    repair_count: 0,
    proposals_exist: false,
    approval_needed: false,
    llm_ok: params.faultInjection !== 'llm_unavailable',
    kill_switch: params.faultInjection === 'kill_switch',
    requires_human: false,
    feed_stale: false,
    missing_items: false,
    validation_failed: false,
    answerable: true,
    urgency: 'other',
    restriction_requested: false,
    identity_verified: true,
    prob_above_threshold: false,
    pass_remaining: false,
    evidence_complete: true,
    ...(params.initialState ?? {}),
  };

  const terminalSet = new Set(params.spec.terminals);
  const steps: WorkflowCheckpoint['steps_executed'] = [];
  const visitCounts = new Map<string, number>();

  const pickSafeTerminal = (preferred: string[]): string => {
    for (const p of preferred) {
      if (params.spec.terminals.includes(p)) return p;
    }
    return params.spec.terminals[params.spec.terminals.length - 1];
  };

  let cur = params.spec.entry;
  let terminal: string | null = null;
  let degraded = params.faultInjection === 'llm_unavailable';
  let status: WorkflowCheckpoint['status'] = 'running';
  let guard = 0;

  while (cur && guard < params.spec.budgets.max_steps) {
    guard += 1;
    if (terminalSet.has(cur)) {
      terminal = cur;
      break;
    }

    const node = params.spec.nodes.find((n) => n.id === cur);
    if (!node) {
      terminal = pickSafeTerminal(['halted', 'failed_safe', 'needs_human']);
      status = 'failed_safe';
      break;
    }

    const visits = (visitCounts.get(node.id) ?? 0) + 1;
    visitCounts.set(node.id, visits);
    const maxLoop = params.spec.guards.max_loops[node.id] ?? 3;
    if (visits > maxLoop) {
      terminal = pickSafeTerminal(['needs_human', 'halted', 'failed_safe']);
      status = 'failed_safe';
      break;
    }

    const started = performance.now();
    const inHash = hashShort(node.reads.map((k) => state[k]));

    // Fault injection: kill switch mid-run (checked at every node)
    if (state.kill_switch === true && node.type !== 'compensate') {
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'error',
        duration_ms: 0.4,
        inputs_hash: inHash,
        outputs_hash: hashShort('killed'),
        ontology_release_id: ontReleaseId,
        note: 'Global kill switch engaged — routed to halted/failed_safe terminal.',
      });
      terminal = pickSafeTerminal(['halted', 'failed_safe', 'needs_human']);
      status = 'failed_safe';
      break;
    }

    // Fault injection: tool timeout
    if (params.faultInjection === 'tool_timeout' && node.type === 'tool' && node.on_error) {
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'error',
        duration_ms: Number((performance.now() - started).toFixed(2)),
        inputs_hash: inHash,
        outputs_hash: hashShort('timeout'),
        ontology_release_id: ontReleaseId,
        note: `Simulated tool timeout -> jumping to on_error '${node.on_error}'.`,
      });
      cur = node.on_error;
      continue;
    }

    // Fault injection: LLM unavailable -> degraded deterministic path
    if (params.faultInjection === 'llm_unavailable' && node.type === 'llm') {
      degraded = true;
      state.llm_ok = false;
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'skipped',
        duration_ms: 0.5,
        inputs_hash: inHash,
        outputs_hash: hashShort('degraded_deterministic'),
        ontology_release_id: ontReleaseId,
        note: 'LLM unavailable — falling back to deterministic path (degraded=true).',
      });
    } else if (params.faultInjection === 'validation_fail' && node.type === 'verifier') {
      state.verified = false;
      state.repair_count = Number(state.repair_count ?? 0) + 1;
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'error',
        duration_ms: 1.1,
        inputs_hash: inHash,
        outputs_hash: hashShort('validation_fail'),
        ontology_release_id: ontReleaseId,
        note: 'Ontology validate_output reported block violation.',
      });
    } else if (node.type === 'human_gate') {
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'paused',
        duration_ms: 0.6,
        inputs_hash: inHash,
        outputs_hash: hashShort('awaiting_approval'),
        ontology_release_id: ontReleaseId,
        note: 'Human maker-checker interrupt registered (SLA tracked).',
      });
      status = 'paused_human_gate';
      break;
    } else {
      steps.push({
        node_id: node.id,
        type: node.type,
        status: 'ok',
        duration_ms: Number(Math.max(0.2, performance.now() - started).toFixed(2)),
        inputs_hash: inHash,
        outputs_hash: hashShort({ node: node.id, ok: true }),
        ontology_release_id: ontReleaseId,
        note: node.tool ? `Executed ${node.tool}` : `Completed ${node.type} node`,
      });
    }

    // Track repair / replan counts so loops terminate deterministically
    if (node.id === 'repair' || node.id === 'repair_once') {
      state.repair_count = Number(state.repair_count ?? 0) + 1;
      if (params.faultInjection !== 'validation_fail') state.verified = true;
    }
    if (node.id === 'replan') {
      state.replans = Number(state.replans ?? 0) + 1;
      if (Number(state.replans) >= 2) state.has_gap = false;
    }
    if (node.id === 'ask_clarification') {
      state.needs_clarification = false;
      state.ambiguous = false;
    }
    if (node.id === 'match_pass_loop') {
      state.pass_remaining = false;
    }
    if (node.id === 'guided_evidence_loop') {
      state.evidence_complete = true;
    }

    // Record lineage event for the bound ontology concepts
    if (node.ontology.concepts_out.length > 0 && ont) {
      const firstConcept = node.ontology.concepts_out[0].split(':').pop() ?? node.id;
      recordUsageEvent({
        execution_id: execKey,
        release_id: ontReleaseId,
        ns,
        concept: firstConcept,
        use_type: node.type === 'verifier' ? 'validate' : node.type === 'router' ? 'route' : 'glossary',
      });
    }

    // Pick first matching outgoing edge
    const outgoing = params.spec.edges.filter((e) => e.from === node.id);
    const chosen = outgoing.find((e) => {
      try {
        return evaluateEdgeCondition(e.when, state);
      } catch {
        return false;
      }
    });

    if (!chosen) {
      terminal = node.on_error ?? (degraded && params.spec.terminals.includes('degraded_complete') ? 'degraded_complete' : params.spec.terminals[0]);
      break;
    }
    cur = chosen.to;
  }

  if (status === 'running') {
    if (degraded && params.spec.terminals.includes('degraded_complete')) {
      terminal = 'degraded_complete';
      status = 'degraded_complete';
    } else if (degraded) {
      status = 'degraded_complete';
    } else if (terminal === 'quarantined') {
      status = 'quarantined';
    } else if (terminal === 'failed_safe' || terminal === 'halted' || terminal === 'denied' || terminal === 'rejected') {
      status = 'failed_safe';
    } else {
      status = 'completed';
    }
  }

  const now = new Date().toISOString();
  const cp: WorkflowCheckpoint = {
    execution_key: execKey,
    workflow_id: params.spec.workflow_id,
    agent_id: params.spec.agent_id,
    ontology_release_id: ontReleaseId,
    current_node: cur,
    terminal,
    status,
    degraded,
    steps_executed: steps,
    state,
    created_at: now,
    updated_at: now,
  };
  checkpoints.set(execKey, cp);
  persistCheckpoints();
  return cp;
}
