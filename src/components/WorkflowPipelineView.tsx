import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock,
  Crosshair,
  Diamond,
  Flag,
  GitBranch,
  GitFork,
  GitMerge,
  Maximize2,
  PauseCircle,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  Workflow,
  Wrench,
  X,
  XCircle,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AuditLogEntry } from '../types/banking';

export interface PipelineNode {
  id: string;
  label?: string;
  type: string;
  tool?: string;
  description?: string;
  reads: string[];
  writes: string[];
  timeout_s: number;
  retry?: { max: number; backoff: 'none' | 'linear' | 'exponential'; only_if: string };
  on_error?: string;
  compensation_node?: string;
  ontology: { concepts_in: string[]; concepts_out: string[] };
}

export interface PipelineEdge {
  from: string;
  to: string;
  when?: string;
  kind: 'normal' | 'error' | 'compensation' | 'loop' | string;
  label?: string;
}

export interface PipelineInterrupt {
  node: string;
  role: string;
  sla: string;
  on_timeout: string;
}

export interface PipelineSpec {
  workflow_id: string;
  agent_id: string;
  title: string;
  version: number;
  ontology_release_ref: string;
  state_schema: string;
  state_keys?: string[];
  budgets: { max_steps: number; max_seconds: number; max_tokens: number; max_cost: string };
  checkpoint: string;
  entry: string;
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  interrupts: PipelineInterrupt[];
  terminals: string[];
  guards: { forbid_tools: string[]; max_loops?: Record<string, number> };
}

export interface PipelineIssue {
  severity: string;
  rule: string;
  message: string;
}

export interface PipelineCheckpoint {
  execution_key: string;
  workflow_id: string;
  agent_id: string;
  ontology_release_id: string;
  current_node: string;
  terminal: string | null;
  status: string;
  degraded: boolean;
  steps_executed: {
    node_id: string;
    type: string;
    status: string;
    duration_ms: number;
    inputs_hash: string;
    outputs_hash: string;
    note: string;
  }[];
  created_at: string;
}

interface Props {
  spec: PipelineSpec;
  issues: PipelineIssue[];
  simResult: PipelineCheckpoint | null;
  onWorkflowUpdated: (updated: { spec: PipelineSpec; mermaid: string; issues: PipelineIssue[]; auditLogs?: AuditLogEntry[] }) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'danger') => void;
}

type StageCategory = 'trigger' | 'branch' | 'tool' | 'rule' | 'llm' | 'fanout' | 'join' | 'human_gate' | 'verifier' | 'compensate' | 'subgraph' | 'terminal';

const NODE_TYPE_OPTIONS = [
  'tool',
  'rule',
  'llm',
  'router',
  'human_gate',
  'verifier',
  'fanout',
  'parallel_fanout',
  'join',
  'subgraph',
  'compensate',
] as const;

interface CategoryMeta {
  label: string;
  shortTag: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  text: string;
  badgeBg: string;
  Icon: typeof Wrench;
}

const CATEGORY_META: Record<StageCategory, CategoryMeta> = {
  trigger: {
    label: 'Trigger',
    shortTag: 'TRIGGER',
    accent: '#059669',
    accentSoft: '#ECFDF5',
    accentBorder: '#34D399',
    text: '#065F46',
    badgeBg: '#D1FAE5',
    Icon: Zap,
  },
  branch: {
    label: 'If / Else Branch',
    shortTag: 'CONDITION',
    accent: '#D97706',
    accentSoft: '#FFFBEB',
    accentBorder: '#FBBF24',
    text: '#92400E',
    badgeBg: '#FEF3C7',
    Icon: GitBranch,
  },
  tool: {
    label: 'Automated Tool',
    shortTag: 'TOOL',
    accent: '#1A2499',
    accentSoft: '#EFF6FF',
    accentBorder: '#60A5FA',
    text: '#010066',
    badgeBg: '#DBEAFE',
    Icon: Wrench,
  },
  rule: {
    label: 'Automated Rule',
    shortTag: 'RULE',
    accent: '#047857',
    accentSoft: '#F0FDF4',
    accentBorder: '#6EE7B7',
    text: '#064E3B',
    badgeBg: '#DCFCE7',
    Icon: Sliders,
  },
  llm: {
    label: 'AI Reasoning',
    shortTag: 'LLM',
    accent: '#7C3AED',
    accentSoft: '#FFF4EA',
    accentBorder: '#FDB069',
    text: '#9A4A0B',
    badgeBg: '#EDE9FE',
    Icon: Sparkles,
  },
  fanout: {
    label: 'Parallel Fan-Out',
    shortTag: 'FAN-OUT',
    accent: '#0284C7',
    accentSoft: '#F0F9FF',
    accentBorder: '#38BDF8',
    text: '#0C4A6E',
    badgeBg: '#E0F2FE',
    Icon: GitFork,
  },
  join: {
    label: 'Collect & Join',
    shortTag: 'JOIN',
    accent: '#4F46E5',
    accentSoft: '#EEF2FF',
    accentBorder: '#818CF8',
    text: '#312E81',
    badgeBg: '#E0E7FF',
    Icon: GitMerge,
  },
  human_gate: {
    label: 'Human Approval Gate',
    shortTag: 'HUMAN GATE',
    accent: '#E11D48',
    accentSoft: '#FFF1F2',
    accentBorder: '#FB7185',
    text: '#881337',
    badgeBg: '#FFE4E6',
    Icon: UserCheck,
  },
  verifier: {
    label: 'Verifier & Guard',
    shortTag: 'VERIFIER',
    accent: '#0E7490',
    accentSoft: '#ECFEFF',
    accentBorder: '#22D3EE',
    text: '#164E63',
    badgeBg: '#CFFAFE',
    Icon: BadgeCheck,
  },
  compensate: {
    label: 'Compensation / Rollback',
    shortTag: 'ROLLBACK',
    accent: '#C2410C',
    accentSoft: '#FFF7ED',
    accentBorder: '#FB923C',
    text: '#7C2D12',
    badgeBg: '#FFEDD5',
    Icon: RotateCcw,
  },
  subgraph: {
    label: 'Sub-Workflow',
    shortTag: 'SUBGRAPH',
    accent: '#0891B2',
    accentSoft: '#ECFEFF',
    accentBorder: '#67E8F9',
    text: '#155E75',
    badgeBg: '#CFFAFE',
    Icon: Workflow,
  },
  terminal: {
    label: 'Outcome',
    shortTag: 'END',
    accent: '#010066',
    accentSoft: '#010066',
    accentBorder: '#010066',
    text: '#FFFFFF',
    badgeBg: '#1E3A5F',
    Icon: Flag,
  },
};

function getStageCategory(node: PipelineNode, spec: PipelineSpec): StageCategory {
  if (node.id === spec.entry) return 'trigger';
  if (node.type === 'router') return 'branch';
  if (node.type === 'parallel_fanout' || node.type === 'fanout') return 'fanout';
  if (node.type === 'human_gate') return 'human_gate';
  if (node.type === 'verifier') return 'verifier';
  if (node.type === 'llm') return 'llm';
  if (node.type === 'rule') return 'rule';
  if (node.type === 'join') return 'join';
  if (node.type === 'compensate') return 'compensate';
  if (node.type === 'subgraph') return 'subgraph';
  return 'tool';
}

function getTerminalTone(terminal: string): { bg: string; border: string; Icon: typeof Flag } {
  if (terminal === 'complete' || terminal === 'report_filed' || terminal === 'approved' || terminal === 'done') {
    return { bg: '#065F46', border: '#059669', Icon: CheckCircle2 };
  }
  if (terminal === 'denied' || terminal === 'rejected' || terminal === 'halted' || terminal === 'failed') {
    return { bg: '#9F1239', border: '#E11D48', Icon: Ban };
  }
  if (terminal === 'needs_human' || terminal === 'escalated') {
    return { bg: '#92400E', border: '#D97706', Icon: AlertTriangle };
  }
  return { bg: '#010066', border: '#1A2499', Icon: Flag };
}

type Orientation = 'LR' | 'TB';
type EdgeFilter = 'all' | 'normal' | 'conditional' | 'loop' | 'error';

interface LayoutItem {
  id: string;
  isTerminal: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
}

interface PositionedEdge {
  key: string;
  from: string;
  to: string;
  label: string;
  when?: string;
  kind: 'normal' | 'conditional' | 'loop' | 'error' | 'compensation';
  isBackEdge: boolean;
  isSyntheticError: boolean;
  path: string;
  labelX: number;
  labelY: number;
}

const NODE_W = 228;
const NODE_H = 104;
const TERM_W = 162;
const TERM_H = 48;

function computePipelineLayout(spec: PipelineSpec, orientation: Orientation) {
  const nodeIds = new Set(spec.nodes.map((n) => n.id));
  const terminalSet = new Set(spec.terminals);

  // Build adjacency for DAG layering (excluding explicit loop edges)
  const forwardAdj = new Map<string, string[]>();
  const allEdges: { from: string; to: string; kind: string; when?: string; label?: string; isSyntheticError: boolean }[] = [];

  for (const e of spec.edges) {
    allEdges.push({ ...e, isSyntheticError: false });
    if (e.kind !== 'loop') {
      const list = forwardAdj.get(e.from) ?? [];
      if (!list.includes(e.to)) list.push(e.to);
      forwardAdj.set(e.from, list);
    }
  }
  for (const n of spec.nodes) {
    if (n.on_error && !spec.edges.some((e) => e.from === n.id && e.to === n.on_error)) {
      allEdges.push({ from: n.id, to: n.on_error, kind: 'error', label: 'on_error', isSyntheticError: true });
      const list = forwardAdj.get(n.id) ?? [];
      if (!list.includes(n.on_error)) list.push(n.on_error);
      forwardAdj.set(n.id, list);
    }
  }

  // Detect DFS back-edges to keep layout strictly acyclic
  const backEdgePairs = new Set<string>();
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const dfs = (u: string) => {
    visiting.add(u);
    for (const v of forwardAdj.get(u) ?? []) {
      if (!nodeIds.has(v) && !terminalSet.has(v)) continue;
      if (visiting.has(v)) {
        backEdgePairs.add(`${u}->${v}`);
      } else if (!visited.has(v)) {
        dfs(v);
      }
    }
    visiting.delete(u);
    visited.add(u);
  };
  if (nodeIds.has(spec.entry)) dfs(spec.entry);
  for (const n of spec.nodes) {
    if (!visited.has(n.id)) dfs(n.id);
  }

  // Longest-path layering from entry (DAG edges only)
  const layer = new Map<string, number>();
  layer.set(spec.entry, 0);
  const queue: string[] = [spec.entry];
  let guard = 0;
  while (queue.length > 0 && guard < 1500) {
    guard++;
    const u = queue.shift()!;
    const uLayer = layer.get(u) ?? 0;
    for (const e of allEdges) {
      if (e.from !== u) continue;
      if (e.kind === 'loop' || backEdgePairs.has(`${e.from}->${e.to}`)) continue;
      if (!nodeIds.has(e.to) && !terminalSet.has(e.to)) continue;
      const curTargetLayer = layer.get(e.to);
      // Put terminals that are error/early exits just one step past their source; put normal terminals nicely aligned
      const nextLayer = uLayer + 1;
      if (curTargetLayer === undefined || (nextLayer > curTargetLayer && nextLayer <= spec.nodes.length + 1)) {
        layer.set(e.to, nextLayer);
        if (nodeIds.has(e.to)) queue.push(e.to);
      }
    }
  }

  let maxNodeLayer = 0;
  for (const n of spec.nodes) {
    const l = layer.get(n.id);
    if (l !== undefined && l > maxNodeLayer) maxNodeLayer = l;
  }
  for (const n of spec.nodes) {
    if (!layer.has(n.id)) layer.set(n.id, ++maxNodeLayer);
  }
  for (const t of spec.terminals) {
    if (!layer.has(t)) layer.set(t, maxNodeLayer + 1);
  }

  // Group into layers
  const maxLayer = Math.max(0, ...Array.from(layer.values()));
  const buckets: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const n of spec.nodes) {
    buckets[layer.get(n.id) ?? 0].push(n.id);
  }
  for (const t of spec.terminals) {
    buckets[layer.get(t) ?? maxLayer].push(t);
  }

  // Barycenter ordering pass to minimize edge crossings
  const posIndex = new Map<string, number>();
  buckets.forEach((b) => b.forEach((id, i) => posIndex.set(id, i)));
  for (let pass = 0; pass < 3; pass++) {
    for (let l = 1; l <= maxLayer; l++) {
      const scored = buckets[l].map((id, origIdx) => {
        const parents = allEdges
          .filter((e) => e.to === id && (layer.get(e.from) ?? -1) < l && !backEdgePairs.has(`${e.from}->${e.to}`))
          .map((e) => posIndex.get(e.from) ?? 0);
        const score = parents.length > 0 ? parents.reduce((a, b) => a + b, 0) / parents.length : origIdx;
        return { id, score, origIdx };
      });
      scored.sort((a, b) => a.score - b.score || a.origIdx - b.origIdx);
      buckets[l] = scored.map((s) => s.id);
      buckets[l].forEach((id, i) => posIndex.set(id, i));
    }
  }

  // Assign coordinates centered along the cross-axis
  const items = new Map<string, LayoutItem>();
  const gapMain = orientation === 'LR' ? 104 : 88;
  const gapCross = orientation === 'LR' ? 52 : 56;
  const padX = 64;
  const padY = 64;

  const bucketSizes = buckets.map((b) => {
    const count = b.length;
    if (count === 0) return 0;
    const totalCross = b.reduce((sum, id) => {
      const isT = terminalSet.has(id);
      return sum + (orientation === 'LR' ? (isT ? TERM_H : NODE_H) : isT ? TERM_W : NODE_W);
    }, 0);
    return totalCross + gapCross * (count - 1);
  });
  const maxCross = Math.max(260, ...bucketSizes);

  let mainCursor = orientation === 'LR' ? padX : padY;
  for (let l = 0; l <= maxLayer; l++) {
    const b = buckets[l];
    if (b.length === 0) continue;
    const layerThickness = Math.max(
      ...b.map((id) => {
        const isT = terminalSet.has(id);
        return orientation === 'LR' ? (isT ? TERM_W : NODE_W) : isT ? TERM_H : NODE_H;
      })
    );
    let crossCursor = (orientation === 'LR' ? padY : padX) + (maxCross - bucketSizes[l]) / 2;

    for (const id of b) {
      const isT = terminalSet.has(id);
      const w = isT ? TERM_W : NODE_W;
      const h = isT ? TERM_H : NODE_H;
      if (orientation === 'LR') {
        const x = mainCursor + (layerThickness - w) / 2;
        const y = crossCursor;
        items.set(id, { id, isTerminal: isT, x, y, w, h, layer: l });
        crossCursor += h + gapCross;
      } else {
        const x = crossCursor;
        const y = mainCursor + (layerThickness - h) / 2;
        items.set(id, { id, isTerminal: isT, x, y, w, h, layer: l });
        crossCursor += w + gapCross;
      }
    }
    mainCursor += layerThickness + gapMain;
  }

  // Compute smooth Bezier edges
  const edges: PositionedEdge[] = [];
  const pairSeen = new Map<string, number>();

  for (let i = 0; i < allEdges.length; i++) {
    const e = allEdges[i];
    const src = items.get(e.from);
    const dst = items.get(e.to);
    if (!src || !dst) continue;

    const isBack = e.kind === 'loop' || backEdgePairs.has(`${e.from}->${e.to}`) || dst.layer <= src.layer;
    const pairKey = `${e.from}->${e.to}`;
    const dupIdx = pairSeen.get(pairKey) ?? 0;
    pairSeen.set(pairKey, dupIdx + 1);

    let edgeKind: PositionedEdge['kind'] = 'normal';
    if (e.kind === 'error') edgeKind = 'error';
    else if (e.kind === 'compensation') edgeKind = 'compensation';
    else if (e.kind === 'loop' || isBack) edgeKind = 'loop';
    else if (e.when || e.label) edgeKind = 'conditional';

    let path = '';
    let labelX = 0;
    let labelY = 0;

    if (isBack) {
      // Clean arching loop edge around the outside
      if (orientation === 'LR') {
        const sx = src.x + src.w / 2;
        const sy = src.y;
        const tx = dst.x + dst.w / 2;
        const ty = dst.y;
        const arch = Math.min(sy, ty) - (62 + dupIdx * 28 + Math.abs(sx - tx) * 0.08);
        path = `M ${sx} ${sy} C ${sx} ${arch}, ${tx} ${arch}, ${tx} ${ty}`;
        labelX = (sx + tx) / 2;
        labelY = arch * 0.75 + (sy + ty) * 0.125;
      } else {
        const sx = src.x + src.w;
        const sy = src.y + src.h / 2;
        const tx = dst.x + dst.w;
        const ty = dst.y + dst.h / 2;
        const arch = Math.max(sx, tx) + (68 + dupIdx * 28 + Math.abs(sy - ty) * 0.08);
        path = `M ${sx} ${sy} C ${arch} ${sy}, ${arch} ${ty}, ${tx} ${ty}`;
        labelX = arch * 0.75 + (sx + tx) * 0.125;
        labelY = (sy + ty) / 2;
      }
    } else if (orientation === 'LR') {
      const sx = src.x + src.w;
      const sy = src.y + src.h / 2 + dupIdx * 10;
      const tx = dst.x;
      const ty = dst.y + dst.h / 2 + dupIdx * 10;
      const dx = Math.max(46, (tx - sx) * 0.5);
      path = `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
      labelX = (sx + tx) / 2;
      labelY = (sy + ty) / 2 - 10 - dupIdx * 14;
    } else {
      const sx = src.x + src.w / 2 + dupIdx * 10;
      const sy = src.y + src.h;
      const tx = dst.x + dst.w / 2 + dupIdx * 10;
      const ty = dst.y;
      const dy = Math.max(42, (ty - sy) * 0.5);
      path = `M ${sx} ${sy} C ${sx} ${sy + dy}, ${tx} ${ty - dy}, ${tx} ${ty}`;
      labelX = (sx + tx) / 2 + (dupIdx ? 18 : 0);
      labelY = (sy + ty) / 2;
    }

    const displayLabel = e.label?.trim() || (e.when ? shortenCondition(e.when) : '');
    edges.push({
      key: `${e.from}-${e.to}-${e.kind}-${i}`,
      from: e.from,
      to: e.to,
      label: displayLabel,
      when: e.when,
      kind: edgeKind,
      isBackEdge: isBack,
      isSyntheticError: e.isSyntheticError,
      path,
      labelX,
      labelY,
    });
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const it of items.values()) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + it.w);
    maxY = Math.max(maxY, it.y + it.h);
  }
  const bounds = {
    minX: Number.isFinite(minX) ? minX - 70 : 0,
    minY: Number.isFinite(minY) ? minY - 120 : 0,
    maxX: Number.isFinite(maxX) ? maxX + 120 : 800,
    maxY: Number.isFinite(maxY) ? maxY + 80 : 500,
  };

  return { items, edges, bounds };
}

function shortenCondition(expr: string): string {
  const clean = expr.replace(/\bstate\./g, '').trim();
  return clean.length > 26 ? `${clean.slice(0, 24)}…` : clean;
}

function getSimStatusStyle(status: string | undefined) {
  if (!status) return null;
  const s = status.toLowerCase();
  if (s.includes('fail') || s.includes('error') || s.includes('block') || s.includes('kill')) {
    return { label: status, cls: 'bg-rose-100 text-rose-800 border-rose-300', dot: '#E11D48', edge: '#E11D48' };
  }
  if (s.includes('pause') || s.includes('interrupt') || s.includes('wait') || s.includes('human')) {
    return { label: status, cls: 'bg-amber-100 text-amber-900 border-amber-300', dot: '#D97706', edge: '#D97706' };
  }
  if (s.includes('degrad') || s.includes('skip') || s.includes('warn')) {
    return { label: status, cls: 'bg-amber-50 text-amber-800 border-amber-200', dot: '#F59E0B', edge: '#F59E0B' };
  }
  return { label: status, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', dot: '#059669', edge: '#059669' };
}

export function WorkflowPipelineView({ spec, issues, simResult, onWorkflowUpdated, onToast }: Props) {
  const [orientation, setOrientation] = useState<Orientation>('LR');
  const [edgeFilter, setEdgeFilter] = useState<EdgeFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.88);
  const [pan, setPan] = useState({ x: 24, y: 40 });
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  // Side drawer edit state
  const [draftLabel, setDraftLabel] = useState('');
  const [draftType, setDraftType] = useState('tool');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftTool, setDraftTool] = useState('');
  const [draftTimeout, setDraftTimeout] = useState(30);
  const [draftOnError, setDraftOnError] = useState('');
  const [draftRetryMax, setDraftRetryMax] = useState(0);
  const [draftRetryBackoff, setDraftRetryBackoff] = useState<'none' | 'linear' | 'exponential'>('exponential');
  const [draftReads, setDraftReads] = useState<string[]>([]);
  const [draftWrites, setDraftWrites] = useState<string[]>([]);
  const [draftConceptsIn, setDraftConceptsIn] = useState('');
  const [draftConceptsOut, setDraftConceptsOut] = useState('');
  const [draftIntrRole, setDraftIntrRole] = useState('');
  const [draftIntrSla, setDraftIntrSla] = useState('');
  const [draftIntrTimeout, setDraftIntrTimeout] = useState('');
  const [draftOutEdges, setDraftOutEdges] = useState<{ index: number; to: string; label: string; when: string; kind: 'normal' | 'error' | 'compensation' | 'loop' }[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const layout = useMemo(() => computePipelineLayout(spec, orientation), [spec, orientation]);

  const terminalSet = useMemo(() => new Set(spec.terminals), [spec.terminals]);
  const interruptByNode = useMemo(() => {
    const map = new Map<string, PipelineInterrupt>();
    for (const it of spec.interrupts) map.set(it.node, it);
    return map;
  }, [spec.interrupts]);

  const simByNode = useMemo(() => {
    const map = new Map<string, { stepIdx: number; data: PipelineCheckpoint['steps_executed'][number] }>();
    if (!simResult || simResult.workflow_id !== spec.workflow_id) return map;
    simResult.steps_executed.forEach((s, i) => {
      map.set(s.node_id, { stepIdx: i + 1, data: s });
    });
    return map;
  }, [simResult, spec.workflow_id]);

  const fitToView = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const cw = Math.max(200, layout.bounds.maxX - layout.bounds.minX);
    const ch = Math.max(200, layout.bounds.maxY - layout.bounds.minY);
    const nextZoom = Math.max(0.28, Math.min(1.05, Math.min((rect.width - 32) / cw, (rect.height - 32) / ch)));
    const nextX = (rect.width - cw * nextZoom) / 2 - layout.bounds.minX * nextZoom;
    const nextY = (rect.height - ch * nextZoom) / 2 - layout.bounds.minY * nextZoom;
    setZoom(nextZoom);
    setPan({ x: nextX, y: nextY });
  }, [layout.bounds]);

  useEffect(() => {
    const t = requestAnimationFrame(fitToView);
    return () => cancelAnimationFrame(t);
  }, [spec.workflow_id, orientation, fitToView]);

  useEffect(() => {
    setSelectedId(null);
  }, [spec.workflow_id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedNode = useMemo(
    () => (selectedId && !terminalSet.has(selectedId) ? spec.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, spec.nodes, terminalSet]
  );

  // Sync drawer form when selection or spec changes
  const resetDraftFromNode = useCallback(
    (node: PipelineNode) => {
      setDraftLabel(node.label ?? '');
      setDraftType(node.type);
      setDraftDescription(node.description ?? '');
      setDraftTool(node.tool ?? '');
      setDraftTimeout(node.timeout_s ?? 30);
      setDraftOnError(node.on_error ?? '');
      setDraftRetryMax(node.retry?.max ?? 0);
      setDraftRetryBackoff(node.retry?.backoff ?? 'exponential');
      setDraftReads([...(node.reads ?? [])]);
      setDraftWrites([...(node.writes ?? [])]);
      setDraftConceptsIn((node.ontology?.concepts_in ?? []).join(', '));
      setDraftConceptsOut((node.ontology?.concepts_out ?? []).join(', '));
      const intr = interruptByNode.get(node.id);
      setDraftIntrRole(intr?.role ?? '');
      setDraftIntrSla(intr?.sla ?? '');
      setDraftIntrTimeout(intr?.on_timeout ?? '');
      const outs = spec.edges
        .filter((e) => e.from === node.id)
        .map((e, idx) => ({
          index: idx,
          to: e.to,
          label: e.label ?? '',
          when: e.when ?? '',
          kind: (['normal', 'error', 'compensation', 'loop'].includes(e.kind) ? e.kind : 'normal') as 'normal' | 'error' | 'compensation' | 'loop',
        }));
      setDraftOutEdges(outs);
      setSaveError(null);
    },
    [interruptByNode, spec.edges]
  );

  useEffect(() => {
    if (selectedNode) resetDraftFromNode(selectedNode);
  }, [selectedNode, resetDraftFromNode]);

  const centerOnId = useCallback(
    (id: string) => {
      const el = viewportRef.current;
      const item = layout.items.get(id);
      if (!el || !item) return;
      const rect = el.getBoundingClientRect();
      const targetZoom = Math.max(zoom, 0.82);
      setZoom(targetZoom);
      setPan({
        x: rect.width / 2 - (item.x + item.w / 2) * targetZoom,
        y: rect.height / 2 - (item.y + item.h / 2) * targetZoom,
      });
    },
    [layout.items, zoom]
  );

  const selectAndFocus = (id: string, shouldCenter = false) => {
    setSelectedId(id);
    if (shouldCenter) centerOnId(id);
  };

  // Summary counts for header strip
  const stats = useMemo(() => {
    let branches = 0;
    let automated = 0;
    let gates = 0;
    let verifiers = 0;
    for (const n of spec.nodes) {
      const cat = getStageCategory(n, spec);
      if (cat === 'branch') branches++;
      else if (cat === 'human_gate') gates++;
      else if (cat === 'verifier') verifiers++;
      else if (cat !== 'trigger') automated++;
    }
    return { branches, automated, gates, verifiers, errors: issues.filter((i) => i.severity === 'error').length };
  }, [spec, issues]);

  // Tool guard check for live inline warning
  const forbiddenToolWarning = useMemo(() => {
    if (!draftTool.trim()) return null;
    for (const pat of spec.guards.forbid_tools) {
      const regex = new RegExp('^' + pat.replace(/\*/g, '.*') + '$');
      if (regex.test(draftTool.trim())) {
        return `Matches forbidden tool pattern "${pat}". Save will be blocked by guardrails.`;
      }
    }
    return null;
  }, [draftTool, spec.guards.forbid_tools]);

  const stateKeysPool = useMemo(() => {
    if (spec.state_keys && spec.state_keys.length > 0) return spec.state_keys;
    const s = new Set<string>();
    for (const n of spec.nodes) {
      n.reads.forEach((r) => s.add(r));
      n.writes.forEach((w) => s.add(w));
    }
    return Array.from(s).sort();
  }, [spec.state_keys, spec.nodes]);

  const outgoingCountByNode = useMemo(() => {
    const m = new Map<string, PipelineEdge[]>();
    for (const e of spec.edges) {
      const list = m.get(e.from) ?? [];
      list.push(e);
      m.set(e.from, list);
    }
    return m;
  }, [spec.edges]);

  const incomingForSelected = useMemo(
    () => (selectedId ? spec.edges.filter((e) => e.to === selectedId) : []),
    [selectedId, spec.edges]
  );

  // Active highlight neighborhood
  const focusId = hoveredId ?? selectedId;
  const connectedSet = useMemo(() => {
    if (!focusId) return null;
    const s = new Set<string>([focusId]);
    for (const e of layout.edges) {
      if (e.from === focusId || e.to === focusId) {
        s.add(e.from);
        s.add(e.to);
      }
    }
    return s;
  }, [focusId, layout.edges]);

  const visibleEdges = useMemo(() => {
    return layout.edges.filter((e) => {
      if (edgeFilter === 'all') return true;
      if (edgeFilter === 'normal') return e.kind === 'normal';
      if (edgeFilter === 'conditional') return e.kind === 'conditional';
      if (edgeFilter === 'loop') return e.kind === 'loop';
      return e.kind === 'error' || e.kind === 'compensation';
    });
  }, [layout.edges, edgeFilter]);

  // Pan & Wheel Zoom handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-stage-card="true"]')) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setPan({
      x: dragRef.current.panX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.panY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!viewportRef.current) return;
    e.preventDefault();
    const rect = viewportRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.25, Math.min(2.0, zoom * factor));
    const ratio = nextZoom / zoom;
    setZoom(nextZoom);
    setPan({
      x: mx - (mx - pan.x) * ratio,
      y: my - (my - pan.y) * ratio,
    });
  };

  const adjustZoom = (factor: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const nextZoom = Math.max(0.25, Math.min(2.0, zoom * factor));
    const ratio = nextZoom / zoom;
    setZoom(nextZoom);
    setPan({
      x: cx - (cx - pan.x) * ratio,
      y: cy - (cy - pan.y) * ratio,
    });
  };

  const handleSaveStep = async () => {
    if (!selectedNode) return;
    setSaving(true);
    setSaveError(null);
    try {
      const payload: Record<string, unknown> = {
        label: draftLabel.trim() || selectedNode.id,
        type: draftType,
        description: draftDescription.trim(),
        tool: draftTool.trim() || null,
        timeout_s: Number(draftTimeout) || 30,
        on_error: draftOnError.trim() || null,
        retry: draftRetryMax > 0 ? { max: draftRetryMax, backoff: draftRetryBackoff, only_if: selectedNode.retry?.only_if ?? 'safe_to_retry' } : null,
        reads: draftReads,
        writes: draftWrites,
        ontology: {
          concepts_in: draftConceptsIn.split(',').map((s) => s.trim()).filter(Boolean),
          concepts_out: draftConceptsOut.split(',').map((s) => s.trim()).filter(Boolean),
        },
        outgoing_edges: draftOutEdges,
      };
      if (draftType === 'human_gate' && draftIntrRole.trim() && draftIntrSla.trim()) {
        payload.interrupt = {
          role: draftIntrRole.trim(),
          sla: draftIntrSla.trim(),
          on_timeout: draftIntrTimeout.trim() || 'escalate_to_executive',
        };
      }
      const res = await apiFetch<{
        ok: boolean;
        spec: PipelineSpec;
        mermaid: string;
        issues: PipelineIssue[];
        auditLogs?: AuditLogEntry[];
      }>(`/api/v1/workflows/${encodeURIComponent(spec.workflow_id)}/nodes/${encodeURIComponent(selectedNode.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      onWorkflowUpdated({
        spec: res.spec,
        mermaid: res.mermaid,
        issues: res.issues,
        auditLogs: res.auditLogs,
      });
      onToast(`Saved step "${draftLabel.trim() || selectedNode.id}" & synced Mermaid diagram`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save step details.';
      setSaveError(msg);
      onToast(msg, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const toggleChip = (list: string[], setList: (next: string[]) => void, key: string) => {
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  };

  const canvasW = Math.max(800, layout.bounds.maxX - layout.bounds.minX);
  const canvasH = Math.max(460, layout.bounds.maxY - layout.bounds.minY);
  const svgOffsetX = layout.bounds.minX;
  const svgOffsetY = layout.bounds.minY;

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header & Stage Breakdown */}
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-[#010066]">{spec.title}</h2>
            <span className="text-[10.5px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              v{spec.version}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded border ${
                stats.errors === 0
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {stats.errors === 0 ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
              {stats.errors === 0 ? 'Valid Pipeline' : `${stats.errors} Errors`}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            {spec.workflow_id} · ontology: {spec.ontology_release_ref} · checkpoint: {spec.checkpoint} · max_steps: {spec.budgets.max_steps}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Zap className="w-3 h-3" /> 1 Trigger
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-[#010066] border border-blue-200">
            <Wrench className="w-3 h-3" /> {stats.automated} Auto
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
            <Diamond className="w-3 h-3" /> {stats.branches} If/Else
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
            <UserCheck className="w-3 h-3" /> {stats.gates} Gates
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200">
            <BadgeCheck className="w-3 h-3" /> {stats.verifiers} Verifiers
          </span>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['all', 'All Paths'],
              ['normal', 'Direct'],
              ['conditional', 'If / Else'],
              ['loop', 'Loops'],
              ['error', 'Error / Fallback'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setEdgeFilter(key)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                edgeFilter === key
                  ? 'bg-[#010066] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-[#010066]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setOrientation('LR')}
              title="Horizontal pipeline (Left to Right)"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                orientation === 'LR' ? 'bg-[#1A2499] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowRight className="w-3 h-3" /> Horizontal
            </button>
            <button
              type="button"
              onClick={() => setOrientation('TB')}
              title="Vertical pipeline (Top to Bottom)"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                orientation === 'TB' ? 'bg-[#1A2499] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowDown className="w-3 h-3" /> Vertical
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => adjustZoom(0.84)}
              title="Zoom out"
              className="p-1.5 text-slate-600 hover:text-[#010066] hover:bg-slate-50 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[10.5px] font-mono font-semibold text-slate-600 tabular-nums min-w-[42px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(1.18)}
              title="Zoom in"
              className="p-1.5 text-slate-600 hover:text-[#010066] hover:bg-slate-50 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={fitToView}
            title="Fit entire pipeline"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" /> Fit
          </button>
        </div>
      </div>

      {/* Main Workspace: Interactive Canvas + Slide-Over Drawer */}
      <div className="relative h-[560px] flex overflow-hidden">
        {/* Pan & Zoom Pipeline Canvas */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative flex-1 overflow-hidden cursor-grab active:cursor-grabbing select-none"
          style={{
            backgroundColor: '#F6F8FC',
            backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* Floating Legend Hint */}
          <div className="absolute left-3 bottom-3 z-20 flex flex-wrap items-center gap-2.5 bg-white/95 backdrop-blur border border-slate-200 rounded-xl px-3 py-1.5 text-[10.5px] text-slate-600 shadow-xs pointer-events-none">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Trigger
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1A2499]" /> Action
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rotate-45 bg-amber-500 inline-block" /> If/Else
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm border-2 border-rose-500 bg-rose-50" /> Human Gate
            </span>
            <span className="text-slate-300">|</span>
            <span>Click any stage to view or edit · Drag to pan · Scroll to zoom</span>
          </div>

          {/* Transformed Stage Surface */}
          <div
            className="absolute top-0 left-0 origin-top-left"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              width: `${canvasW}px`,
              height: `${canvasH}px`,
            }}
          >
            {/* SVG Directional Connector Layer */}
            <svg
              width={canvasW}
              height={canvasH}
              viewBox={`${svgOffsetX} ${svgOffsetY} ${canvasW} ${canvasH}`}
              className="absolute overflow-visible pointer-events-none"
              style={{ left: `${svgOffsetX}px`, top: `${svgOffsetY}px` }}
            >
              <defs>
                {[
                  ['arrow-normal', '#64748B'],
                  ['arrow-active', '#1A2499'],
                  ['arrow-conditional', '#D97706'],
                  ['arrow-loop', '#7C3AED'],
                  ['arrow-error', '#E11D48'],
                  ['arrow-sim', '#059669'],
                ].map(([id, color]) => (
                  <marker
                    key={id}
                    id={`wf-${id}`}
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={color} />
                  </marker>
                ))}
              </defs>

              {visibleEdges.map((edge) => {
                const isConnected = focusId ? edge.from === focusId || edge.to === focusId : false;
                const isDimmed = focusId !== null && !isConnected;
                const bothSimulated = simByNode.has(edge.from) && (simByNode.has(edge.to) || simResult?.terminal === edge.to);

                let stroke = '#64748B';
                let marker = 'url(#wf-arrow-normal)';
                let dash: string | undefined;
                if (edge.kind === 'error' || edge.kind === 'compensation') {
                  stroke = '#E11D48';
                  marker = 'url(#wf-arrow-error)';
                  dash = '6 4';
                } else if (edge.kind === 'loop') {
                  stroke = '#7C3AED';
                  marker = 'url(#wf-arrow-loop)';
                  dash = '5 4';
                } else if (edge.kind === 'conditional') {
                  stroke = '#D97706';
                  marker = 'url(#wf-arrow-conditional)';
                }
                if (bothSimulated && !isDimmed && edge.kind !== 'error') {
                  stroke = '#059669';
                  marker = 'url(#wf-arrow-sim)';
                }
                if (isConnected) {
                  stroke = edge.kind === 'error' ? '#E11D48' : edge.kind === 'loop' ? '#7C3AED' : '#1A2499';
                  marker =
                    edge.kind === 'error'
                      ? 'url(#wf-arrow-error)'
                      : edge.kind === 'loop'
                        ? 'url(#wf-arrow-loop)'
                        : 'url(#wf-arrow-active)';
                }

                return (
                  <g key={edge.key} style={{ opacity: isDimmed ? 0.16 : 1, transition: 'opacity 150ms ease' }}>
                    <path
                      d={edge.path}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isConnected || bothSimulated ? 2.6 : 1.8}
                      strokeDasharray={dash}
                      markerEnd={marker}
                    />
                    {edge.label && (
                      <g transform={`translate(${edge.labelX}, ${edge.labelY})`}>
                        <rect
                          x={-Math.max(26, edge.label.length * 3.6 + 10)}
                          y={-10}
                          width={Math.max(52, edge.label.length * 7.2 + 20)}
                          height={20}
                          rx={10}
                          fill={
                            edge.kind === 'error'
                              ? '#FFF1F2'
                              : edge.kind === 'loop'
                                ? '#FFF4EA'
                                : edge.kind === 'conditional'
                                  ? '#FFFBEB'
                                  : '#FFFFFF'
                          }
                          stroke={stroke}
                          strokeWidth={1}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={
                            edge.kind === 'error'
                              ? '#9F1239'
                              : edge.kind === 'loop'
                                ? '#5B21B6'
                                : edge.kind === 'conditional'
                                  ? '#92400E'
                                  : '#334155'
                          }
                          fontSize={10}
                          fontWeight={600}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Stage Cards Layer */}
            {spec.nodes.map((node) => {
              const pos = layout.items.get(node.id);
              if (!pos) return null;
              const category = getStageCategory(node, spec);
              const meta = CATEGORY_META[category];
              const Icon = meta.Icon;
              const isSelected = selectedId === node.id;
              const isDimmed = connectedSet !== null && !connectedSet.has(node.id);
              const sim = simByNode.get(node.id);
              const simStyle = getSimStatusStyle(sim?.data.status);
              const intr = interruptByNode.get(node.id);
              const outEdges = outgoingCountByNode.get(node.id) ?? [];
              const condCount = outEdges.filter((e) => Boolean(e.when)).length;
              const isTrigger = category === 'trigger';
              const isBranch = category === 'branch';
              const isGate = category === 'human_gate';
              const isComp = category === 'compensate';
              const isParallel = category === 'fanout' || category === 'join';

              return (
                <div
                  key={node.id}
                  data-stage-card="true"
                  onClick={() => selectAndFocus(node.id)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
                  style={{
                    left: `${pos.x}px`,
                    top: `${pos.y}px`,
                    width: `${pos.w}px`,
                    height: `${pos.h}px`,
                    opacity: isDimmed ? 0.28 : 1,
                    borderColor: isSelected ? '#010066' : simStyle ? simStyle.dot : meta.accentBorder,
                    boxShadow: isSelected
                      ? '0 0 0 3px rgba(23,105,170,0.28), 0 10px 24px -8px rgba(16,47,80,0.28)'
                      : sim
                        ? '0 6px 18px -6px rgba(5,150,105,0.26)'
                        : isParallel
                          ? '4px 4px 0 0 #E0E7FF, 4px 4px 0 1px #818CF8'
                          : '0 4px 12px -4px rgba(16,47,80,0.12)',
                  }}
                  className={`absolute bg-white cursor-pointer transition-all duration-150 flex flex-col justify-between p-2.5 overflow-hidden hover:-translate-y-0.5 ${
                    isTrigger
                      ? 'rounded-xl border-2 border-l-[6px]'
                      : isGate
                        ? 'rounded-xl border-2 ring-2 ring-rose-100 ring-inset'
                        : isComp
                          ? 'rounded-xl border-2 border-dashed'
                          : isBranch
                            ? 'rounded-lg border-2'
                            : 'rounded-xl border-[1.5px]'
                  }`}
                >
                  {/* Top accent bar for Branch nodes (diamond/chevron motif) */}
                  {isBranch && (
                    <div
                      className="absolute -top-2.5 -right-2.5 w-8 h-8 rotate-45 flex items-end justify-start p-1 pointer-events-none"
                      style={{ backgroundColor: '#FEF3C7', border: '1.5px solid #FBBF24' }}
                    />
                  )}

                  {/* Header Row: Icon + Category Badge + Status Dot */}
                  <div className="flex items-center justify-between gap-1.5 relative z-10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div
                        className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                          isBranch ? 'rotate-45 rounded-sm' : isTrigger ? 'rounded-full' : 'rounded-lg'
                        }`}
                        style={{ backgroundColor: meta.badgeBg, color: meta.accent }}
                      >
                        <Icon className={`w-3.5 h-3.5 ${isBranch ? '-rotate-45' : ''}`} />
                      </div>
                      <span
                        className="text-[9.5px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded truncate"
                        style={{ backgroundColor: meta.accentSoft, color: meta.text }}
                      >
                        {meta.shortTag}
                      </span>
                    </div>

                    {/* Status Indicator */}
                    {sim && simStyle ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${simStyle.cls}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: simStyle.dot }} />
                        #{sim.stepIdx}
                      </span>
                    ) : (
                      <span
                        title={isGate ? 'Awaiting human maker-checker' : 'Ready'}
                        className="inline-flex items-center gap-1 text-[9.5px] font-medium text-slate-400 shrink-0"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: isGate ? '#FB7185' : isTrigger ? '#10B981' : '#94A3B8' }}
                        />
                        {node.timeout_s}s
                      </span>
                    )}
                  </div>

                  {/* Title & ID */}
                  <div className="min-w-0 relative z-10 mt-0.5">
                    <div className="text-[12px] font-bold text-[#010066] leading-tight line-clamp-1">
                      {node.label ?? node.id}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                      {node.id}
                    </div>
                  </div>

                  {/* Footer Metadata Strip */}
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100 text-[9.5px] text-slate-500 relative z-10">
                    {isBranch || condCount >= 2 ? (
                      <span className="font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded truncate">
                        {outEdges.length} paths · if/else
                      </span>
                    ) : intr ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded truncate">
                        <Clock className="w-2.5 h-2.5" /> {intr.sla}
                      </span>
                    ) : node.tool ? (
                      <span className="font-mono text-[#1A2499] truncate">{node.tool}</span>
                    ) : (
                      <span className="truncate font-mono">
                        R:{node.reads.length} W:{node.writes.length}
                      </span>
                    )}
                    {sim ? (
                      <span className="font-mono text-[9.5px] font-semibold text-emerald-700 shrink-0">
                        {sim.data.duration_ms}ms
                      </span>
                    ) : node.on_error ? (
                      <span className="inline-flex items-center gap-0.5 text-rose-600 font-semibold shrink-0" title={`on_error: ${node.on_error}`}>
                        <ShieldAlert className="w-2.5 h-2.5" /> fallback
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {/* Terminal Outcome Stadium Nodes */}
            {spec.terminals.map((term) => {
              const pos = layout.items.get(term);
              if (!pos) return null;
              const tone = getTerminalTone(term);
              const TIcon = tone.Icon;
              const isSelected = selectedId === term;
              const isDimmed = connectedSet !== null && !connectedSet.has(term);
              const reached = simResult?.workflow_id === spec.workflow_id && simResult.terminal === term;

              return (
                <button
                  key={term}
                  type="button"
                  data-stage-card="true"
                  onClick={() => selectAndFocus(term)}
                  onMouseEnter={() => setHoveredId(term)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === term ? null : prev))}
                  style={{
                    left: `${pos.x}px`,
                    top: `${pos.y}px`,
                    width: `${pos.w}px`,
                    height: `${pos.h}px`,
                    backgroundColor: tone.bg,
                    borderColor: isSelected ? '#FFFFFF' : reached ? '#34D399' : tone.border,
                    opacity: isDimmed ? 0.25 : 1,
                    boxShadow: reached
                      ? '0 0 0 4px rgba(52,211,153,0.45), 0 8px 18px rgba(16,47,80,0.3)'
                      : isSelected
                        ? '0 0 0 3px #1A2499'
                        : '0 4px 12px rgba(16,47,80,0.2)',
                  }}
                  className="absolute rounded-full border-2 text-white px-3 flex items-center justify-center gap-2 text-xs font-mono font-bold cursor-pointer transition-all hover:scale-105"
                >
                  <TIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{term}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Slide-Over Side Drawer (View & Edit Step Details) */}
        {selectedId && (
          <aside className="w-[380px] max-w-[92%] shrink-0 bg-white border-l border-slate-200 shadow-2xl flex flex-col z-30 h-full overflow-hidden">
            {terminalSet.has(selectedId) ? (
              <>
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: getTerminalTone(selectedId).bg }}
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Terminal Outcome</div>
                      <div className="font-mono text-sm font-bold text-[#010066] truncate">{selectedId}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
                  {simResult?.workflow_id === spec.workflow_id && simResult.terminal === selectedId && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <div>
                        <div className="font-bold">Reached in last simulation</div>
                        <div className="text-[11px] font-mono">{simResult.execution_key}</div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 flex items-center gap-1">
                      <ArrowDownLeft className="w-3.5 h-3.5" /> Incoming Paths ({incomingForSelected.length})
                    </div>
                    {incomingForSelected.length === 0 ? (
                      <div className="text-slate-400 italic">No explicit incoming edges (referenced as guard/terminal).</div>
                    ) : (
                      <div className="space-y-1.5">
                        {incomingForSelected.map((e, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => selectAndFocus(e.from, true)}
                            className="w-full text-left rounded-lg border border-slate-200 p-2 hover:border-[#1A2499] hover:bg-blue-50/40 cursor-pointer"
                          >
                            <div className="font-mono font-semibold text-[#010066]">{e.from}</div>
                            {(e.label || e.when) && (
                              <div className="text-[10.5px] font-mono text-amber-800 mt-0.5">
                                if {e.when ?? e.label}
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : selectedNode ? (
              (() => {
                const cat = getStageCategory(selectedNode, spec);
                const meta = CATEGORY_META[cat];
                const Icon = meta.Icon;
                const sim = simByNode.get(selectedNode.id);
                const simStyle = getSimStatusStyle(sim?.data.status);

                return (
                  <>
                    {/* Drawer Header */}
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                          style={{ backgroundColor: meta.badgeBg, color: meta.accent }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: meta.accentSoft, color: meta.text }}
                            >
                              {meta.label}
                            </span>
                            {sim && simStyle && (
                              <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${simStyle.cls}`}>
                                Step #{sim.stepIdx} · {sim.data.duration_ms}ms
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-bold text-[#010066] truncate mt-0.5">
                            {selectedNode.label ?? selectedNode.id}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500">{selectedNode.id}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => centerOnId(selectedNode.id)}
                          title="Center in pipeline"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#1A2499] hover:bg-slate-200/70 cursor-pointer"
                        >
                          <Crosshair className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedId(null)}
                          title="Close drawer"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Drawer Body */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                      {/* Simulation Execution Details */}
                      {sim && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
                          <div className="flex items-center justify-between font-bold text-emerald-900">
                            <span className="inline-flex items-center gap-1">
                              <Play className="w-3 h-3" /> Last Simulation Trace
                            </span>
                            <span className="font-mono text-[10.5px]">{sim.data.status}</span>
                          </div>
                          <div className="text-[11px] text-emerald-800">{sim.data.note}</div>
                          <div className="text-[10px] font-mono text-emerald-700/80">
                            in:{sim.data.inputs_hash} · out:{sim.data.outputs_hash}
                          </div>
                        </div>
                      )}

                      {saveError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-800">
                          {saveError}
                        </div>
                      )}

                      {/* Core Stage Metadata Form */}
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Stage Title
                          </label>
                          <input
                            type="text"
                            value={draftLabel}
                            onChange={(e) => setDraftLabel(e.target.value)}
                            placeholder="Human-readable stage title"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#1A2499]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                              Stage Type
                            </label>
                            <select
                              value={draftType}
                              onChange={(e) => setDraftType(e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:border-[#1A2499]"
                            >
                              {NODE_TYPE_OPTIONS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                              Timeout (sec)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={600}
                              value={draftTimeout}
                              onChange={(e) => setDraftTimeout(Math.max(1, Math.min(600, Number(e.target.value) || 30)))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono tabular-nums focus:outline-none focus:border-[#1A2499]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Description / Notes
                          </label>
                          <textarea
                            rows={2}
                            value={draftDescription}
                            onChange={(e) => setDraftDescription(e.target.value)}
                            placeholder="Explain what this stage verifies, transforms, or routes..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#1A2499] resize-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Bound Tool (optional)
                          </label>
                          <input
                            type="text"
                            value={draftTool}
                            onChange={(e) => setDraftTool(e.target.value)}
                            placeholder="e.g. ontology.resolve_term"
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none ${
                              forbiddenToolWarning ? 'border-rose-400 bg-rose-50' : 'border-slate-200 focus:border-[#1A2499]'
                            }`}
                          />
                          {forbiddenToolWarning && (
                            <div className="text-[10.5px] text-rose-700 mt-1 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 shrink-0" /> {forbiddenToolWarning}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                              On Error Target
                            </label>
                            <select
                              value={draftOnError}
                              onChange={(e) => setDraftOnError(e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-mono"
                            >
                              <option value="">None (default handler)</option>
                              {spec.nodes
                                .filter((n) => n.id !== selectedNode.id)
                                .map((n) => (
                                  <option key={n.id} value={n.id}>
                                    {n.id}
                                  </option>
                                ))}
                              {spec.terminals.map((t) => (
                                <option key={t} value={t}>
                                  terminal: {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                              Retries
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              value={draftRetryMax}
                              onChange={(e) => setDraftRetryMax(Math.max(0, Math.min(5, Number(e.target.value) || 0)))}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-mono tabular-nums"
                            />
                          </div>
                        </div>

                        {draftRetryMax > 0 && (
                          <div>
                            <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                              Retry Backoff
                            </label>
                            <div className="flex gap-1.5">
                              {(['none', 'linear', 'exponential'] as const).map((b) => (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() => setDraftRetryBackoff(b)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                                    draftRetryBackoff === b
                                      ? 'bg-[#010066] text-white border-[#010066]'
                                      : 'bg-white text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {b}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Human Gate SLA Settings */}
                      {draftType === 'human_gate' && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 space-y-2">
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-rose-800 flex items-center gap-1">
                            <PauseCircle className="w-3.5 h-3.5" /> Maker-Checker Interrupt Policy
                          </div>
                          <input
                            type="text"
                            value={draftIntrRole}
                            onChange={(e) => setDraftIntrRole(e.target.value)}
                            placeholder="Approver Role (e.g. Risk & Compliance Officer)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={draftIntrSla}
                              onChange={(e) => setDraftIntrSla(e.target.value)}
                              placeholder="SLA (e.g. PT4H)"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs font-mono"
                            />
                            <input
                              type="text"
                              value={draftIntrTimeout}
                              onChange={(e) => setDraftIntrTimeout(e.target.value)}
                              placeholder="On timeout"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-xs font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {/* State Reads & Writes */}
                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <div>
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Reads State ({draftReads.length})
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {stateKeysPool.map((k) => {
                              const active = draftReads.includes(k);
                              return (
                                <button
                                  key={k}
                                  type="button"
                                  onClick={() => toggleChip(draftReads, setDraftReads, k)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                                    active
                                      ? 'bg-blue-50 border-[#1A2499] text-[#010066] font-semibold'
                                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  {k}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Writes State ({draftWrites.length})
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {stateKeysPool.map((k) => {
                              const active = draftWrites.includes(k);
                              return (
                                <button
                                  key={k}
                                  type="button"
                                  onClick={() => toggleChip(draftWrites, setDraftWrites, k)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                                    active
                                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-semibold'
                                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  {k}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Ontology Concepts */}
                      <div className="pt-2 border-t border-slate-100 grid grid-cols-1 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Ontology Concepts In
                          </label>
                          <input
                            type="text"
                            value={draftConceptsIn}
                            onChange={(e) => setDraftConceptsIn(e.target.value)}
                            placeholder="orch:Request, orch:Role"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                            Ontology Concepts Out
                          </label>
                          <input
                            type="text"
                            value={draftConceptsOut}
                            onChange={(e) => setDraftConceptsOut(e.target.value)}
                            placeholder="orch:Intent"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-mono"
                          />
                        </div>
                      </div>

                      {/* Outgoing Conditional Branches (If / Else Editor) */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                          <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
                          Outgoing Transitions / Branches ({draftOutEdges.length})
                        </div>
                        {draftOutEdges.length === 0 ? (
                          <div className="text-[11px] text-slate-400 italic">No outgoing edges configured.</div>
                        ) : (
                          <div className="space-y-2">
                            {draftOutEdges.map((edge, idx) => (
                              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => selectAndFocus(edge.to, true)}
                                    className="font-mono text-[11px] font-bold text-[#1A2499] hover:underline truncate cursor-pointer"
                                  >
                                    → {edge.to}
                                  </button>
                                  <select
                                    value={edge.kind}
                                    onChange={(e) => {
                                      const next = [...draftOutEdges];
                                      next[idx] = { ...next[idx], kind: e.target.value as typeof edge.kind };
                                      setDraftOutEdges(next);
                                    }}
                                    className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-slate-200 bg-white"
                                  >
                                    <option value="normal">normal</option>
                                    <option value="loop">loop</option>
                                    <option value="error">error</option>
                                    <option value="compensation">compensation</option>
                                  </select>
                                </div>
                                <input
                                  type="text"
                                  value={edge.label}
                                  onChange={(e) => {
                                    const next = [...draftOutEdges];
                                    next[idx] = { ...next[idx], label: e.target.value };
                                    setDraftOutEdges(next);
                                  }}
                                  placeholder="Branch label (e.g. yes / no / conflict)"
                                  className="w-full px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px]"
                                />
                                <input
                                  type="text"
                                  value={edge.when}
                                  onChange={(e) => {
                                    const next = [...draftOutEdges];
                                    next[idx] = { ...next[idx], when: e.target.value };
                                    setDraftOutEdges(next);
                                  }}
                                  placeholder="Condition expression (e.g. state.verified)"
                                  className="w-full px-2 py-1 rounded-md border border-slate-200 bg-white text-[10.5px] font-mono text-amber-900"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Incoming Connections */}
                      {incomingForSelected.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                            <ArrowDownLeft className="w-3.5 h-3.5 text-slate-500" />
                            Incoming From ({incomingForSelected.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {incomingForSelected.map((e, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => selectAndFocus(e.from, true)}
                                className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-[#1A2499] text-[10.5px] font-mono text-[#010066] cursor-pointer"
                              >
                                {e.from}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Sticky Drawer Save Footer */}
                    <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => resetDraftFromNode(selectedNode)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Revert
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveStep}
                        disabled={saving || Boolean(forbiddenToolWarning)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1A2499] text-white text-xs font-semibold hover:bg-[#0F1773] disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {saving ? 'Saving...' : 'Save Step'}
                      </button>
                    </div>
                  </>
                );
              })()
            ) : null}
          </aside>
        )}
      </div>

      {/* Quick Inline Guard Footer */}
      {spec.guards.forbid_tools.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500">
          <span className="inline-flex items-center gap-1 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Forbidden tools: {spec.guards.forbid_tools.join(', ')}
          </span>
          <span className="font-mono">
            Terminals: {spec.terminals.join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
}
