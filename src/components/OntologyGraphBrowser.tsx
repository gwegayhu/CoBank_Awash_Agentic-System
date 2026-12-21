import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Crosshair,
  Eye,
  EyeOff,
  Filter,
  GitFork,
  Layers,
  Maximize2,
  Network,
  RotateCcw,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export interface OntConceptFull {
  local_name: string;
  kind: string;
  parent?: string | null;
  status: string;
  valid_from?: string;
  valid_to?: string | null;
  domain?: string | null;
  range?: string | null;
  enum_group?: string | null;
  unit?: string | null;
  scale?: number | null;
  pattern?: string | null;
  definition_en: string;
  source?: string;
  not_confused_with?: { concept: string; note: string }[];
  attrs?: Record<string, unknown>;
}

export interface OntEdgeFull {
  subject: string;
  predicate: string;
  object?: string;
  literal?: unknown;
  confidence?: number;
  provenance: string;
}

export interface OntLabelFull {
  concept: string;
  lang: 'en' | 'am' | 'om' | 'ti' | 'so';
  script: string;
  label_type: 'pref' | 'alt' | 'hidden';
  text: string;
  review_status: 'machine_draft' | 'reviewed' | 'approved';
  reviewer?: string | null;
  reviewed_on?: string | null;
}

export interface OntConstraintFull {
  id: string;
  concept: string;
  kind: string;
  severity: 'block' | 'warn';
  description: string;
}

export interface OntStandardFull {
  concept: string;
  standard: string;
  ref_id: string;
  match_type: string;
  verification: 'proposed' | 'verified' | 'rejected';
  verified_by?: string | null;
  verified_on?: string | null;
}

export interface OntInterfaceFull {
  direction: 'export' | 'import';
  concept: string;
  handoff_field: string;
  counterpart_agent: string;
  required: boolean;
  description: string;
}

interface Props {
  ns: string;
  releaseId: string;
  concepts: OntConceptFull[];
  edges: OntEdgeFull[];
  labels: OntLabelFull[];
  constraints: OntConstraintFull[];
  standards: OntStandardFull[];
  interfaces: OntInterfaceFull[];
  selectedConcept: string | null;
  onSelectConcept: (name: string | null) => void;
}

interface GraphNode {
  id: string;
  concept: OntConceptFull;
  category: 'root_class' | 'subclass' | 'individual' | 'enum_value';
  x: number;
  y: number;
  w: number;
  h: number;
  degree: number;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  kind: 'object_property' | 'hierarchy' | 'instance_of';
  provenance: string;
  curveOffset: number;
}

const NODE_STYLE: Record<
  GraphNode['category'],
  { fill: string; stroke: string; accent: string; text: string; badgeBg: string; badgeText: string; label: string }
> = {
  root_class: {
    fill: '#FFFFFF',
    stroke: '#010066',
    accent: '#1A2499',
    text: '#010066',
    badgeBg: '#EBF4FF',
    badgeText: '#1A2499',
    label: 'Class',
  },
  subclass: {
    fill: '#FFFFFF',
    stroke: '#0F766E',
    accent: '#14B8A6',
    text: '#115E59',
    badgeBg: '#F0FDFA',
    badgeText: '#0F766E',
    label: 'Subclass',
  },
  individual: {
    fill: '#FFFDF7',
    stroke: '#D97706',
    accent: '#F59E0B',
    text: '#92400E',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
    label: 'Individual',
  },
  enum_value: {
    fill: '#FCFaff',
    stroke: '#7C3AED',
    accent: '#F69139',
    text: '#5B21B6',
    badgeBg: '#F3E8FF',
    badgeText: '#6D28D9',
    label: 'Enum Value',
  },
};

const PREDICATE_COLORS = [
  '#1A2499',
  '#0F766E',
  '#7C3AED',
  '#C2410C',
  '#BE123C',
  '#0369A1',
  '#4F46E5',
  '#15803D',
  '#B45309',
  '#0E7490',
];

function getNodeCategory(c: OntConceptFull): GraphNode['category'] {
  if (c.kind === 'individual') return 'individual';
  if (c.kind === 'enum_value') return 'enum_value';
  if (c.parent) return 'subclass';
  return 'root_class';
}

function estimateWidth(name: string): number {
  return Math.max(128, Math.min(220, name.length * 7.8 + 40));
}

/** Deterministic layered layout using BFS depth from roots + barycenter ordering */
function computeLayeredLayout(nodes: GraphNode[], edges: GraphEdge[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return pos;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inEdges = new Map<string, string[]>();
  const outEdges = new Map<string, string[]>();
  for (const n of nodes) {
    inEdges.set(n.id, []);
    outEdges.set(n.id, []);
  }
  for (const e of edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target) && e.source !== e.target) {
      outEdges.get(e.source)!.push(e.target);
      inEdges.get(e.target)!.push(e.source);
    }
  }

  // Assign layers via longest-path-ish BFS bounded for cycles
  const layer = new Map<string, number>();
  const roots = nodes
    .filter((n) => inEdges.get(n.id)!.length === 0 || n.category === 'root_class')
    .sort((a, b) => b.degree - a.degree || a.id.localeCompare(b.id));

  const queue: string[] = [];
  for (const r of roots) {
    if (!layer.has(r.id)) {
      layer.set(r.id, r.category === 'root_class' ? 0 : 1);
      queue.push(r.id);
    }
  }
  if (queue.length === 0) {
    const first = [...nodes].sort((a, b) => b.degree - a.degree)[0];
    layer.set(first.id, 0);
    queue.push(first.id);
  }

  let safety = 0;
  while (queue.length > 0 && safety < nodes.length * 8) {
    safety += 1;
    const u = queue.shift()!;
    const lu = layer.get(u) ?? 0;
    for (const v of outEdges.get(u) ?? []) {
      const targetLayer = Math.min(5, lu + 1);
      if (!layer.has(v)) {
        layer.set(v, targetLayer);
        queue.push(v);
      }
    }
  }

  // Place remaining nodes cleanly by category
  for (const n of nodes) {
    if (!layer.has(n.id)) {
      layer.set(n.id, n.category === 'root_class' ? 0 : n.category === 'subclass' ? 1 : n.category === 'individual' ? 2 : 3);
    }
  }

  // Keep isolated nodes grouped neatly on lower row(s) so connected graph stays prominent
  const buckets = new Map<number, GraphNode[]>();
  for (const n of nodes) {
    const l = n.degree === 0 && n.category !== 'root_class' ? 4 : layer.get(n.id) ?? 0;
    const list = buckets.get(l) ?? [];
    list.push(n);
    buckets.set(l, list);
  }

  const maxRowWidth = 1360;
  const hGap = 42;
  const vGap = 112;
  let currentY = 80;

  const sortedLayers = Array.from(buckets.keys()).sort((a, b) => a - b);
  for (const l of sortedLayers) {
    const row = buckets.get(l)!;
    // Order by connected neighbor avg X if previous layers exist
    row.sort((a, b) => {
      const aParents = (inEdges.get(a.id) ?? []).map((id) => pos.get(id)?.x).filter((v): v is number => v !== undefined);
      const bParents = (inEdges.get(b.id) ?? []).map((id) => pos.get(id)?.x).filter((v): v is number => v !== undefined);
      const aAvg = aParents.length ? aParents.reduce((s, v) => s + v, 0) / aParents.length : 0;
      const bAvg = bParents.length ? bParents.reduce((s, v) => s + v, 0) / bParents.length : 0;
      if (aParents.length && bParents.length && Math.abs(aAvg - bAvg) > 10) return aAvg - bAvg;
      return b.degree - a.degree || a.id.localeCompare(b.id);
    });

    // Wrap wide rows gracefully into sub-rows
    const subRows: GraphNode[][] = [[]];
    let rowW = 0;
    for (const n of row) {
      if (rowW > 0 && rowW + n.w + hGap > maxRowWidth) {
        subRows.push([]);
        rowW = 0;
      }
      subRows[subRows.length - 1].push(n);
      rowW += n.w + hGap;
    }

    for (const sr of subRows) {
      const totalW = sr.reduce((s, n) => s + n.w, 0) + Math.max(0, sr.length - 1) * hGap;
      let cursorX = -totalW / 2;
      for (const n of sr) {
        pos.set(n.id, { x: cursorX + n.w / 2, y: currentY });
        cursorX += n.w + hGap;
      }
      currentY += vGap;
    }
    currentY += 28;
  }

  return pos;
}

/** Deterministic Fruchterman-Reingold force layout */
function computeForceLayout(nodes: GraphNode[], edges: GraphEdge[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const disp = new Map<string, { x: number; y: number }>();
  const n = nodes.length;
  if (n === 0) return pos;

  const radius = Math.max(260, n * 18);
  nodes.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / n;
    const tierOffset = node.category === 'root_class' ? 0.55 : node.category === 'subclass' ? 0.85 : 1.1;
    pos.set(node.id, {
      x: Math.cos(angle) * radius * tierOffset,
      y: Math.sin(angle) * radius * tierOffset * 0.72,
    });
    disp.set(node.id, { x: 0, y: 0 });
  });

  const k = Math.max(195, Math.sqrt((1400 * 950) / Math.max(1, n)));
  const iterations = Math.min(90, Math.max(45, Math.round(2400 / Math.max(1, n))));
  let temp = 180;

  for (let iter = 0; iter < iterations; iter++) {
    for (const node of nodes) disp.set(node.id, { x: 0, y: 0 });

    // Repulsion
    for (let i = 0; i < n; i++) {
      const u = nodes[i];
      const pu = pos.get(u.id)!;
      const du = disp.get(u.id)!;
      for (let j = i + 1; j < n; j++) {
        const v = nodes[j];
        const pv = pos.get(v.id)!;
        const dv = disp.get(v.id)!;
        let dx = pu.x - pv.x;
        let dy = pu.y - pv.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const force = (k * k) / dist;
        // Extra horizontal spacing bias for rectangular boxes
        dx *= 1.15;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        du.x += fx;
        du.y += fy;
        dv.x -= fx;
        dv.y -= fy;
      }
    }

    // Attraction
    for (const e of edges) {
      if (e.source === e.target) continue;
      const pu = pos.get(e.source);
      const pv = pos.get(e.target);
      if (!pu || !pv) continue;
      const du = disp.get(e.source)!;
      const dv = disp.get(e.target)!;
      const dx = pu.x - pv.x;
      const dy = pu.y - pv.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const desired = e.kind === 'object_property' ? k * 1.15 : k * 0.9;
      const force = (dist * dist) / desired;
      const fx = (dx / dist) * force * 0.6;
      const fy = (dy / dist) * force * 0.6;
      du.x -= fx;
      du.y -= fy;
      dv.x += fx;
      dv.y += fy;
    }

    // Gravity + clamp step
    for (const node of nodes) {
      const p = pos.get(node.id)!;
      const d = disp.get(node.id)!;
      d.x -= p.x * 0.04;
      d.y -= p.y * 0.04;
      const mag = Math.max(1, Math.hypot(d.x, d.y));
      const step = Math.min(mag, temp);
      p.x += (d.x / mag) * step;
      p.y += (d.y / mag) * step;
    }
    temp *= 0.94;
  }

  return pos;
}

/** Compute curve endpoints trimmed neatly to rectangular node borders */
function edgePathAndLabel(src: GraphNode, dst: GraphNode, curveOffset: number) {
  if (src.id === dst.id) {
    const x = src.x + src.w / 2 - 14;
    const y = src.y - src.h / 2;
    const d = `M ${x} ${y} C ${x + 36} ${y - 54}, ${x - 36} ${y - 54}, ${x - 16} ${y}`;
    return { d, lx: x + 2, ly: y - 42 };
  }

  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const mx = (src.x + dst.x) / 2 + nx * curveOffset;
  const my = (src.y + dst.y) / 2 + ny * curveOffset;

  const trim = (node: GraphNode, towardX: number, towardY: number, pad = 4) => {
    const vx = towardX - node.x;
    const vy = towardY - node.y;
    const hw = node.w / 2 + pad;
    const hh = node.h / 2 + pad;
    if (Math.abs(vx) < 0.001 && Math.abs(vy) < 0.001) return { x: node.x, y: node.y };
    const tx = Math.abs(vx) > 0.001 ? hw / Math.abs(vx) : Infinity;
    const ty = Math.abs(vy) > 0.001 ? hh / Math.abs(vy) : Infinity;
    const t = Math.min(tx, ty, 1);
    return { x: node.x + vx * t, y: node.y + vy * t };
  };

  const p1 = trim(src, mx, my, 2);
  const p2 = trim(dst, mx, my, 7);

  // Quadratic bezier midpoint at t=0.5
  const lx = 0.25 * p1.x + 0.5 * mx + 0.25 * p2.x;
  const ly = 0.25 * p1.y + 0.5 * my + 0.25 * p2.y;

  return {
    d: `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    lx,
    ly,
  };
}

export function OntologyGraphBrowser({
  ns,
  releaseId,
  concepts,
  edges,
  labels,
  constraints,
  standards,
  interfaces,
  selectedConcept,
  onSelectConcept,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [layoutMode, setLayoutMode] = useState<'layered' | 'force'>('layered');
  const [showIndividuals, setShowIndividuals] = useState(true);
  const [showEnums, setShowEnums] = useState(false);
  const [showHierarchy, setShowHierarchy] = useState(true);
  const [nodeSearch, setNodeSearch] = useState('');
  const [activeRelFilter, setActiveRelFilter] = useState<string>('__ALL__');
  const [filterBarOpen, setFilterBarOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);

  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [viewport, setViewport] = useState({ x: 0, y: 0, scale: 0.85 });
  const dragRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number; moved: boolean }
    | null
  >(null);

  // Concept lookup map
  const conceptMap = useMemo(() => new Map(concepts.map((c) => [c.local_name, c])), [concepts]);

  // All distinct relationship predicates in this namespace
  const objectPredicates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of edges) {
      if (!e.object) continue;
      counts.set(e.predicate, (counts.get(e.predicate) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [edges]);

  const predicateColorMap = useMemo(() => {
    const map = new Map<string, string>();
    objectPredicates.forEach(([pred], i) => map.set(pred, PREDICATE_COLORS[i % PREDICATE_COLORS.length]));
    return map;
  }, [objectPredicates]);

  // Reset predicate filter when switching ontology namespace
  useEffect(() => {
    setActiveRelFilter('__ALL__');
    setNodeSearch('');
  }, [ns]);

  // Build visible graph nodes & edges from ontology + filters
  const { graphNodes, graphEdges, hiddenCount } = useMemo(() => {
    const baseConcepts = concepts.filter((c) => c.kind === 'class' || c.kind === 'individual' || c.kind === 'enum_value');

    // Always include concepts referenced by explicit object-property edges when they match visibility
    const edgeReferenced = new Set<string>();
    for (const e of edges) {
      if (e.object) {
        edgeReferenced.add(e.subject);
        edgeReferenced.add(e.object);
      }
    }

    const visibleConcepts = baseConcepts.filter((c) => {
      if (c.kind === 'class') return true;
      if (c.kind === 'individual') return showIndividuals || edgeReferenced.has(c.local_name) || c.local_name === selectedConcept;
      if (c.kind === 'enum_value') return showEnums || edgeReferenced.has(c.local_name) || c.local_name === selectedConcept;
      return false;
    });

    const visSet = new Set(visibleConcepts.map((c) => c.local_name));

    const rawEdges: Omit<GraphEdge, 'curveOffset'>[] = [];
    // Explicit object property edges
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (!e.object || !visSet.has(e.subject) || !visSet.has(e.object)) continue;
      if (activeRelFilter !== '__ALL__' && activeRelFilter !== e.predicate) continue;
      rawEdges.push({
        id: `obj-${i}-${e.subject}-${e.predicate}-${e.object}`,
        source: e.subject,
        target: e.object,
        label: e.predicate,
        kind: 'object_property',
        provenance: e.provenance,
      });
    }

    // Structural hierarchy edges (subClassOf / instanceOf)
    if (showHierarchy && (activeRelFilter === '__ALL__' || activeRelFilter === 'subClassOf' || activeRelFilter === 'instanceOf')) {
      for (const c of visibleConcepts) {
        if (!c.parent || !visSet.has(c.parent)) continue;
        const kind = c.kind === 'class' ? 'hierarchy' : 'instance_of';
        const lbl = c.kind === 'class' ? 'subClassOf' : 'instanceOf';
        if (activeRelFilter !== '__ALL__' && activeRelFilter !== lbl) continue;
        rawEdges.push({
          id: `hier-${c.local_name}-${c.parent}`,
          source: c.local_name,
          target: c.parent,
          label: lbl,
          kind,
          provenance: 'taxonomy',
        });
      }
    }

    // Compute curve offsets for parallel edges between same pair
    const pairBuckets = new Map<string, Omit<GraphEdge, 'curveOffset'>[]>();
    for (const e of rawEdges) {
      const key = [e.source, e.target].sort().join('||');
      const list = pairBuckets.get(key) ?? [];
      list.push(e);
      pairBuckets.set(key, list);
    }

    const withCurves: GraphEdge[] = [];
    for (const list of pairBuckets.values()) {
      const mid = (list.length - 1) / 2;
      list.forEach((e, idx) => {
        const offset = list.length === 1 ? (e.kind === 'object_property' ? 18 : 0) : (idx - mid) * 34;
        const dirSign = e.source < e.target ? 1 : -1;
        withCurves.push({ ...e, curveOffset: offset * dirSign });
      });
    }

    const degrees = new Map<string, number>();
    for (const e of withCurves) {
      degrees.set(e.source, (degrees.get(e.source) ?? 0) + 1);
      degrees.set(e.target, (degrees.get(e.target) ?? 0) + 1);
    }

    // If a specific relationship filter is active, hide completely unconnected nodes to keep focus sharp
    const finalConcepts =
      activeRelFilter !== '__ALL__'
        ? visibleConcepts.filter((c) => (degrees.get(c.local_name) ?? 0) > 0 || c.local_name === selectedConcept)
        : visibleConcepts;

    const nodes: GraphNode[] = finalConcepts.map((c) => {
      const p = positions.get(c.local_name) ?? { x: 0, y: 0 };
      return {
        id: c.local_name,
        concept: c,
        category: getNodeCategory(c),
        x: p.x,
        y: p.y,
        w: estimateWidth(c.local_name),
        h: 44,
        degree: degrees.get(c.local_name) ?? 0,
      };
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    return {
      graphNodes: nodes,
      graphEdges: withCurves.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target)),
      hiddenCount: Math.max(0, baseConcepts.length - nodes.length),
    };
  }, [concepts, edges, showIndividuals, showEnums, showHierarchy, activeRelFilter, positions, selectedConcept]);

  // Fit viewport cleanly to node bounding box
  const fitToView = useCallback(
    (overridePos?: Map<string, { x: number; y: number }>, nodesOverride?: GraphNode[]) => {
      const box = containerRef.current?.getBoundingClientRect();
      const targetNodes = nodesOverride ?? graphNodes;
      if (!box || targetNodes.length === 0) return;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const n of targetNodes) {
        const p = overridePos?.get(n.id) ?? { x: n.x, y: n.y };
        minX = Math.min(minX, p.x - n.w / 2);
        maxX = Math.max(maxX, p.x + n.w / 2);
        minY = Math.min(minY, p.y - n.h / 2);
        maxY = Math.max(maxY, p.y + n.h / 2);
      }

      const contentW = Math.max(200, maxX - minX + 120);
      const contentH = Math.max(160, maxY - minY + 120);
      const scale = Math.max(0.28, Math.min(1.15, Math.min(box.width / contentW, box.height / contentH)));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      setViewport({
        scale,
        x: box.width / 2 - cx * scale,
        y: box.height / 2 - cy * scale,
      });
    },
    [graphNodes]
  );

  // Recompute layout whenever namespace, layout mode, visibility, or relation filter changes
  const runLayout = useCallback(
    (mode: 'layered' | 'force' = layoutMode) => {
      const baseConcepts = concepts.filter((c) => c.kind === 'class' || c.kind === 'individual' || c.kind === 'enum_value');
      const edgeRef = new Set<string>();
      for (const e of edges) {
        if (e.object) {
          edgeRef.add(e.subject);
          edgeRef.add(e.object);
        }
      }
      const visConcepts = baseConcepts.filter((c) => {
        if (c.kind === 'class') return true;
        if (c.kind === 'individual') return showIndividuals || edgeRef.has(c.local_name);
        if (c.kind === 'enum_value') return showEnums || edgeRef.has(c.local_name);
        return false;
      });
      const visSet = new Set(visConcepts.map((c) => c.local_name));
      const layoutEdges: GraphEdge[] = [];
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (!e.object || !visSet.has(e.subject) || !visSet.has(e.object)) continue;
        if (activeRelFilter !== '__ALL__' && activeRelFilter !== e.predicate) continue;
        layoutEdges.push({ id: `l-${i}`, source: e.subject, target: e.object, label: e.predicate, kind: 'object_property', provenance: e.provenance, curveOffset: 0 });
      }
      if (showHierarchy && (activeRelFilter === '__ALL__' || activeRelFilter === 'subClassOf' || activeRelFilter === 'instanceOf')) {
        for (const c of visConcepts) {
          if (!c.parent || !visSet.has(c.parent)) continue;
          const lbl = c.kind === 'class' ? 'subClassOf' : 'instanceOf';
          if (activeRelFilter !== '__ALL__' && activeRelFilter !== lbl) continue;
          layoutEdges.push({ id: `lh-${c.local_name}`, source: c.local_name, target: c.parent, label: lbl, kind: c.kind === 'class' ? 'hierarchy' : 'instance_of', provenance: 'taxonomy', curveOffset: 0 });
        }
      }
      const deg = new Map<string, number>();
      for (const e of layoutEdges) {
        deg.set(e.source, (deg.get(e.source) ?? 0) + 1);
        deg.set(e.target, (deg.get(e.target) ?? 0) + 1);
      }
      const filtered = activeRelFilter !== '__ALL__' ? visConcepts.filter((c) => (deg.get(c.local_name) ?? 0) > 0) : visConcepts;
      const tempNodes: GraphNode[] = filtered.map((c) => ({
        id: c.local_name,
        concept: c,
        category: getNodeCategory(c),
        x: 0,
        y: 0,
        w: estimateWidth(c.local_name),
        h: 44,
        degree: deg.get(c.local_name) ?? 0,
      }));
      const nextPos = mode === 'layered' ? computeLayeredLayout(tempNodes, layoutEdges) : computeForceLayout(tempNodes, layoutEdges);
      setPositions(nextPos);
      requestAnimationFrame(() => fitToView(nextPos, tempNodes));
    },
    [concepts, edges, layoutMode, showIndividuals, showEnums, showHierarchy, activeRelFilter, fitToView]
  );

  useEffect(() => {
    runLayout(layoutMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ns, layoutMode, showIndividuals, showEnums, showHierarchy, activeRelFilter]);

  const centerOnNode = useCallback(
    (nodeId: string) => {
      const box = containerRef.current?.getBoundingClientRect();
      const p = positions.get(nodeId);
      if (!box || !p) return;
      const scale = Math.max(0.85, viewport.scale);
      setViewport({ scale, x: box.width / 2 - p.x * scale, y: box.height / 2 - p.y * scale });
    },
    [positions, viewport.scale]
  );

  // Jump to node when selectedConcept changes from external resolve_term click
  const handleSelectAndOpen = (name: string, shouldCenter = false) => {
    onSelectConcept(name);
    setPanelOpen(true);
    if (shouldCenter) centerOnNode(name);
  };

  // Search matches
  const searchTerm = nodeSearch.trim().toLowerCase();
  const matchedNodeIds = useMemo(() => {
    if (!searchTerm) return new Set<string>();
    return new Set(
      graphNodes
        .filter((n) => n.id.toLowerCase().includes(searchTerm) || n.concept.definition_en.toLowerCase().includes(searchTerm))
        .map((n) => n.id)
    );
  }, [graphNodes, searchTerm]);

  // Neighborhood highlight for selected node
  const connectedNeighbors = useMemo(() => {
    const set = new Set<string>();
    if (!selectedConcept) return set;
    set.add(selectedConcept);
    for (const e of graphEdges) {
      if (e.source === selectedConcept) set.add(e.target);
      if (e.target === selectedConcept) set.add(e.source);
    }
    return set;
  }, [selectedConcept, graphEdges]);

  // Pan & zoom handlers
  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return;
    const mx = e.clientX - box.left;
    const my = e.clientY - box.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setViewport((prev) => {
      const nextScale = Math.max(0.22, Math.min(2.6, prev.scale * factor));
      const worldX = (mx - prev.x) / prev.scale;
      const worldY = (my - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: mx - worldX * nextScale,
        y: my - worldY * nextScale,
      };
    });
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, origX: viewport.x, origY: viewport.y };
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: GraphNode) => {
    e.stopPropagation();
    (svgRef.current as Element | null)?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.kind === 'pan') {
      setViewport((prev) => ({ ...prev, x: drag.origX + dx, y: drag.origY + dy }));
    } else {
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      setPositions((prev) => {
        const next = new Map(prev);
        next.set(drag.nodeId, { x: drag.origX + dx / viewport.scale, y: drag.origY + dy / viewport.scale });
        return next;
      });
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag && drag.kind === 'node' && !drag.moved) {
      handleSelectAndOpen(drag.nodeId, false);
    }
    dragRef.current = null;
  };

  const zoomStep = (factor: number) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return;
    const cx = box.width / 2;
    const cy = box.height / 2;
    setViewport((prev) => {
      const nextScale = Math.max(0.22, Math.min(2.6, prev.scale * factor));
      const worldX = (cx - prev.x) / prev.scale;
      const worldY = (cy - prev.y) / prev.scale;
      return { scale: nextScale, x: cx - worldX * nextScale, y: cy - worldY * nextScale };
    });
  };

  // Inspector data for selected node
  const activeConcept = selectedConcept ? conceptMap.get(selectedConcept) ?? null : null;
  const connectedIndividuals = useMemo(() => {
    if (!activeConcept) return [];
    const ids = new Set<string>();
    const list: { concept: OntConceptFull; via: string }[] = [];
    for (const c of concepts) {
      if ((c.kind === 'individual' || c.kind === 'enum_value') && c.parent === activeConcept.local_name) {
        ids.add(c.local_name);
        list.push({ concept: c, via: 'instanceOf' });
      }
      if (c.kind === 'enum_value' && activeConcept.local_name && c.enum_group && activeConcept.local_name.toLowerCase().includes(c.enum_group.replace(/_/g, '').toLowerCase())) {
        if (!ids.has(c.local_name)) {
          ids.add(c.local_name);
          list.push({ concept: c, via: `enum:${c.enum_group}` });
        }
      }
    }
    for (const e of edges) {
      if (e.subject === activeConcept.local_name && e.object) {
        const target = conceptMap.get(e.object);
        if (target && (target.kind === 'individual' || target.kind === 'enum_value') && !ids.has(target.local_name)) {
          ids.add(target.local_name);
          list.push({ concept: target, via: e.predicate });
        }
      }
      if (e.object === activeConcept.local_name) {
        const src = conceptMap.get(e.subject);
        if (src && (src.kind === 'individual' || src.kind === 'enum_value') && !ids.has(src.local_name)) {
          ids.add(src.local_name);
          list.push({ concept: src, via: `← ${e.predicate}` });
        }
      }
    }
    return list;
  }, [activeConcept, concepts, edges, conceptMap]);

  const subclasses = useMemo(
    () => (activeConcept ? concepts.filter((c) => c.kind === 'class' && c.parent === activeConcept.local_name) : []),
    [activeConcept, concepts]
  );

  const dataProperties = useMemo(
    () => (activeConcept ? concepts.filter((c) => c.kind === 'data_property' && c.domain === activeConcept.local_name) : []),
    [activeConcept, concepts]
  );

  const outgoingEdges = useMemo(
    () => (activeConcept ? edges.filter((e) => e.subject === activeConcept.local_name) : []),
    [activeConcept, edges]
  );

  const incomingEdges = useMemo(
    () => (activeConcept ? edges.filter((e) => e.object === activeConcept.local_name) : []),
    [activeConcept, edges]
  );

  const conceptLabels = useMemo(
    () => (activeConcept ? labels.filter((l) => l.concept === activeConcept.local_name) : []),
    [activeConcept, labels]
  );

  const conceptConstraints = useMemo(
    () => (activeConcept ? constraints.filter((c) => c.concept === activeConcept.local_name) : []),
    [activeConcept, constraints]
  );

  const conceptStandards = useMemo(
    () => (activeConcept ? standards.filter((s) => s.concept === activeConcept.local_name) : []),
    [activeConcept, standards]
  );

  const conceptInterfaces = useMemo(
    () => (activeConcept ? interfaces.filter((i) => i.concept === activeConcept.local_name) : []),
    [activeConcept, interfaces]
  );

  const nodePosMap = useMemo(() => new Map(graphNodes.map((n) => [n.id, n])), [graphNodes]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
      {/* Top Graph Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#010066]">
            <Network className="w-4 h-4 text-[#1A2499]" />
            <span className="font-mono">{ns}</span>
            <span className="text-slate-400 font-normal">
              ({graphNodes.length} nodes · {graphEdges.length} edges{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''})
            </span>
          </span>

          {/* Layout mode switch */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLayoutMode('layered')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md cursor-pointer ${
                layoutMode === 'layered' ? 'bg-[#010066] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Layers className="w-3 h-3" /> Layered
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('force')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md cursor-pointer ${
                layoutMode === 'force' ? 'bg-[#010066] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="w-3 h-3" /> Force
            </button>
          </div>

          {/* Visibility toggles */}
          <button
            type="button"
            onClick={() => setShowIndividuals((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              showIndividuals ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {showIndividuals ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            Individuals
          </button>
          <button
            type="button"
            onClick={() => setShowEnums((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              showEnums ? 'border-[#F69139]/60 bg-[#FFF4EA] text-[#9A4A0B]' : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {showEnums ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            Enums
          </button>
          <button
            type="button"
            onClick={() => setShowHierarchy((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              showHierarchy ? 'border-teal-300 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            <GitFork className="w-3 h-3" />
            Hierarchy
          </button>
          <button
            type="button"
            onClick={() => setFilterBarOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              activeRelFilter !== '__ALL__'
                ? 'border-blue-300 bg-blue-50 text-[#1A2499]'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Filter className="w-3 h-3" />
            Relations
          </button>
        </div>

        {/* Search node */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={nodeSearch}
              onChange={(e) => setNodeSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matchedNodeIds.size > 0) {
                  const first = Array.from(matchedNodeIds)[0];
                  handleSelectAndOpen(first, true);
                }
              }}
              placeholder="Find node..."
              className="pl-8 pr-6 py-1 text-xs rounded-lg border border-slate-200 bg-white w-44 focus:outline-none focus:border-[#1A2499]"
            />
            {nodeSearch && (
              <button
                type="button"
                onClick={() => setNodeSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {activeConcept && !panelOpen && (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-[#010066] text-white text-[11px] font-semibold cursor-pointer"
            >
              Inspect {activeConcept.local_name}
            </button>
          )}
        </div>
      </div>

      {/* Relationship Type Filter Strip */}
      {filterBarOpen && (
        <div className="px-3.5 py-2 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wide shrink-0 mr-1">
            Filter edge:
          </span>
          <button
            type="button"
            onClick={() => setActiveRelFilter('__ALL__')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold shrink-0 cursor-pointer border ${
              activeRelFilter === '__ALL__'
                ? 'bg-[#010066] text-white border-[#010066]'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All ({edges.filter((e) => e.object).length})
          </button>
          {showHierarchy && (
            <>
              <button
                type="button"
                onClick={() => setActiveRelFilter('subClassOf')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-mono shrink-0 cursor-pointer border ${
                  activeRelFilter === 'subClassOf'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-teal-50/70 text-teal-800 border-teal-200 hover:bg-teal-100'
                }`}
              >
                subClassOf
              </button>
              <button
                type="button"
                onClick={() => setActiveRelFilter('instanceOf')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-mono shrink-0 cursor-pointer border ${
                  activeRelFilter === 'instanceOf'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50/70 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                instanceOf
              </button>
            </>
          )}
          {objectPredicates.map(([pred, count]) => {
            const color = predicateColorMap.get(pred) ?? '#1A2499';
            const isActive = activeRelFilter === pred;
            return (
              <button
                key={pred}
                type="button"
                onClick={() => setActiveRelFilter(isActive ? '__ALL__' : pred)}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono shrink-0 cursor-pointer border transition-colors"
                style={{
                  backgroundColor: isActive ? color : '#FFFFFF',
                  color: isActive ? '#FFFFFF' : '#334155',
                  borderColor: isActive ? color : '#E2E8F0',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isActive ? '#FFFFFF' : color }}
                />
                {pred}
                <span className={isActive ? 'text-white/80' : 'text-slate-400'}>({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split: Interactive Canvas + Side Inspector Panel */}
      <div className="flex flex-col lg:flex-row relative">
        {/* SVG Interactive Graph Canvas */}
        <div
          ref={containerRef}
          className="relative flex-1 h-[620px] min-h-[480px] bg-[#F7FAFD] overflow-hidden select-none"
        >
          {/* Floating Zoom / Fit Controls */}
          <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1 bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={() => zoomStep(1.2)}
              title="Zoom In"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono font-semibold text-slate-600 px-1.5 tabular-nums min-w-[42px] text-center">
              {Math.round(viewport.scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomStep(0.82)}
              title="Zoom Out"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-slate-200 mx-0.5" />
            <button
              type="button"
              onClick={() => fitToView()}
              title="Fit Graph to View"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => runLayout(layoutMode)}
              title="Reset Layout"
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Floating Legend */}
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 bg-white/90 backdrop-blur border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm text-[10.5px] font-medium text-slate-600">
            {(['root_class', 'subclass', 'individual', 'enum_value'] as const).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm border-2"
                  style={{ borderColor: NODE_STYLE[cat].stroke, backgroundColor: NODE_STYLE[cat].badgeBg }}
                />
                {NODE_STYLE[cat].label}
              </span>
            ))}
            <span className="text-slate-300">|</span>
            <span className="text-slate-500">Drag canvas to pan · Scroll to zoom · Drag node to move</span>
          </div>

          <svg
            ref={svgRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            onWheel={handleWheel}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <defs>
              {/* Subtle architectural dot grid */}
              <pattern id={`grid-dots-${ns}`} width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1.5" cy="1.5" r="1" fill="#CBD5E1" opacity="0.6" />
              </pattern>

              {/* Directional arrow markers for every predicate color + structural edges */}
              {Array.from(predicateColorMap.entries()).map(([pred, color]) => (
                <marker
                  key={`mk-${pred}`}
                  id={`arrow-${ns}-${pred}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={color} />
                </marker>
              ))}
              <marker id={`arrow-${ns}-hierarchy`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.4" />
              </marker>
              <marker id={`arrow-${ns}-instance_of`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#D97706" />
              </marker>
              <marker id={`arrow-${ns}-dim`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#CBD5E1" />
              </marker>
            </defs>

            <rect width="100%" height="100%" fill={`url(#grid-dots-${ns})`} />

            <g transform={`translate(${viewport.x.toFixed(1)}, ${viewport.y.toFixed(1)}) scale(${viewport.scale.toFixed(3)})`}>
              {/* 1. EDGES */}
              <g>
                {graphEdges.map((e) => {
                  const src = nodePosMap.get(e.source);
                  const dst = nodePosMap.get(e.target);
                  if (!src || !dst) return null;

                  const isConnected = selectedConcept ? e.source === selectedConcept || e.target === selectedConcept : false;
                  const dimmed = Boolean(selectedConcept && !isConnected);
                  const { d, lx, ly } = edgePathAndLabel(src, dst, e.curveOffset);

                  const strokeColor =
                    e.kind === 'hierarchy'
                      ? '#0F766E'
                      : e.kind === 'instance_of'
                        ? '#D97706'
                        : predicateColorMap.get(e.label) ?? '#1A2499';

                  const markerId = dimmed
                    ? `url(#arrow-${ns}-dim)`
                    : e.kind === 'object_property'
                      ? `url(#arrow-${ns}-${e.label})`
                      : `url(#arrow-${ns}-${e.kind})`;

                  const showLabel =
                    e.kind === 'object_property' || isConnected || activeRelFilter !== '__ALL__' || viewport.scale >= 0.9;

                  const labelW = e.label.length * 6.1 + 12;

                  return (
                    <g key={e.id} opacity={dimmed ? 0.2 : 1} style={{ transition: 'opacity 140ms ease' }}>
                      <path
                        d={d}
                        fill="none"
                        stroke={dimmed ? '#CBD5E1' : strokeColor}
                        strokeWidth={isConnected ? 2.4 : e.kind === 'object_property' ? 1.65 : 1.15}
                        strokeDasharray={e.kind === 'hierarchy' ? '5 3.5' : e.kind === 'instance_of' ? '2.5 3' : undefined}
                        markerEnd={markerId}
                      />
                      {showLabel && (
                        <g transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`}>
                          <rect
                            x={-labelW / 2}
                            y={-9}
                            width={labelW}
                            height={18}
                            rx={4}
                            fill="#FFFFFF"
                            stroke={isConnected ? strokeColor : '#E2E8F0'}
                            strokeWidth={isConnected ? 1.2 : 0.8}
                            opacity={0.96}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={10}
                            fontFamily="'IBM Plex Mono', monospace"
                            fontWeight={isConnected ? 600 : 500}
                            fill={dimmed ? '#94A3B8' : strokeColor}
                          >
                            {e.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* 2. NODES */}
              <g>
                {graphNodes.map((node) => {
                  const st = NODE_STYLE[node.category];
                  const isSelected = selectedConcept === node.id;
                  const isSearchHit = searchTerm.length > 0 && matchedNodeIds.has(node.id);
                  const dimmed =
                    (selectedConcept !== null && !connectedNeighbors.has(node.id) && !isSearchHit) ||
                    (searchTerm.length > 0 && !isSearchHit && !isSelected);

                  const displayName = node.id.length > 26 ? `${node.id.slice(0, 24)}…` : node.id;

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`}
                      opacity={dimmed ? 0.25 : 1}
                      style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                    >
                      <title>{`${ns}:${node.id} (${node.concept.kind})\n${node.concept.definition_en}`}</title>

                      {/* Selection or search halo */}
                      {(isSelected || isSearchHit) && (
                        <rect
                          x={-node.w / 2 - 5}
                          y={-node.h / 2 - 5}
                          width={node.w + 10}
                          height={node.h + 10}
                          rx={13}
                          fill={isSelected ? 'rgba(23,105,170,0.14)' : 'rgba(245,158,11,0.18)'}
                          stroke={isSelected ? '#1A2499' : '#D97706'}
                          strokeWidth={1.5}
                          strokeDasharray={isSearchHit && !isSelected ? '4 2.5' : undefined}
                        />
                      )}

                      {/* Node Card */}
                      <rect
                        x={-node.w / 2}
                        y={-node.h / 2}
                        width={node.w}
                        height={node.h}
                        rx={9}
                        fill={isSelected ? st.badgeBg : st.fill}
                        stroke={isSelected ? '#010066' : st.stroke}
                        strokeWidth={isSelected ? 2.4 : 1.5}
                      />

                      {/* Left color-coded accent bar */}
                      <rect
                        x={-node.w / 2 + 1}
                        y={-node.h / 2 + 5}
                        width={4.5}
                        height={node.h - 10}
                        rx={2.5}
                        fill={st.accent}
                      />

                      {/* Category micro label */}
                      <text
                        x={-node.w / 2 + 13}
                        y={-8}
                        fontSize={8.5}
                        fontFamily="'Plus Jakarta Sans', sans-serif"
                        fontWeight={700}
                        fill={st.badgeText}
                        style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}
                      >
                        {st.label}
                      </text>

                      {/* Degree chip */}
                      {node.degree > 0 && (
                        <g transform={`translate(${node.w / 2 - 18}, -9)`}>
                          <rect x={-10} y={-7} width={22} height={13} rx={4} fill="#F1F5F9" />
                          <text
                            x={1}
                            y={0}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={8.5}
                            fontFamily="'IBM Plex Mono', monospace"
                            fontWeight={600}
                            fill="#475569"
                          >
                            {node.degree}
                          </text>
                        </g>
                      )}

                      {/* Concept Local Name */}
                      <text
                        x={-node.w / 2 + 13}
                        y={8}
                        fontSize={11.5}
                        fontFamily="'IBM Plex Mono', monospace"
                        fontWeight={600}
                        fill={st.text}
                      >
                        {displayName}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        </div>

        {/* Collapsible Side Inspector Panel */}
        {panelOpen && (
          <aside className="w-full lg:w-[360px] xl:w-[390px] border-t lg:border-t-0 lg:border-l border-slate-200 bg-white flex flex-col max-h-[620px]">
            {!activeConcept ? (
              <div className="p-6 text-center my-auto space-y-2">
                <Network className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-xs font-bold text-[#010066]">Select Any Node to Inspect</div>
                <p className="text-[11.5px] text-slate-500">
                  Click any class, subclass, individual, or enum node in the diagram to inspect its attributes, object property edges, connected individuals, multilingual labels, and constraints.
                </p>
              </div>
            ) : (
              <>
                {/* Inspector Header */}
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: NODE_STYLE[getNodeCategory(activeConcept)].badgeBg,
                          color: NODE_STYLE[getNodeCategory(activeConcept)].badgeText,
                        }}
                      >
                        {NODE_STYLE[getNodeCategory(activeConcept)].label}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {activeConcept.status}
                      </span>
                    </div>
                    <h3 className="font-mono text-sm font-bold text-[#010066] mt-1 break-all">
                      {ns}:{activeConcept.local_name}
                    </h3>
                    <div className="text-[10.5px] font-mono text-slate-400">{releaseId}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => centerOnNode(activeConcept.local_name)}
                      title="Center in Graph"
                      className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelOpen(false)}
                      title="Close Panel"
                      className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inspector Scroll Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                  {/* Definition */}
                  <p className="text-slate-700 leading-relaxed">{activeConcept.definition_en}</p>

                  {/* Disambiguation Warning */}
                  {activeConcept.not_confused_with && activeConcept.not_confused_with.length > 0 && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-amber-900 space-y-1">
                      <div className="font-bold flex items-center gap-1.5 text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5" /> Not to be confused with
                      </div>
                      {activeConcept.not_confused_with.map((p, idx) => (
                        <div key={idx} className="text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleSelectAndOpen(p.concept, true)}
                            className="font-mono font-semibold underline decoration-amber-400 hover:text-[#1A2499] cursor-pointer"
                          >
                            {p.concept}
                          </button>
                          : {p.note}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Attributes */}
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Attributes</div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      {[
                        ['kind', activeConcept.kind],
                        ['parent', activeConcept.parent ?? '— (root)'],
                        ['enum_group', activeConcept.enum_group],
                        ['unit', activeConcept.unit],
                        ['scale', activeConcept.scale !== undefined && activeConcept.scale !== null ? String(activeConcept.scale) : undefined],
                        ['pattern', activeConcept.pattern],
                        ['valid_from', activeConcept.valid_from],
                        ['source', activeConcept.source],
                      ]
                        .filter(([, v]) => Boolean(v))
                        .map(([k, v]) => (
                          <div key={String(k)} className="rounded-lg bg-slate-50 border border-slate-100 px-2 py-1.5 min-w-0">
                            <div className="text-[9.5px] uppercase text-slate-400 font-semibold">{k}</div>
                            {k === 'parent' && activeConcept.parent ? (
                              <button
                                type="button"
                                onClick={() => handleSelectAndOpen(activeConcept.parent!, true)}
                                className="font-mono font-semibold text-[#1A2499] hover:underline truncate block max-w-full cursor-pointer"
                              >
                                {v}
                              </button>
                            ) : (
                              <div className="font-mono text-slate-700 truncate">{v}</div>
                            )}
                          </div>
                        ))}
                    </div>
                    {activeConcept.attrs && Object.keys(activeConcept.attrs).length > 0 && (
                      <div className="mt-1.5 rounded-lg bg-slate-50 border border-slate-100 p-2 font-mono text-[10.5px] text-slate-600 space-y-0.5">
                        {Object.entries(activeConcept.attrs).map(([k, v]) => (
                          <div key={k} className="truncate">
                            <span className="text-slate-400">{k}:</span> {JSON.stringify(v)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Data Properties */}
                  {dataProperties.length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                        Datatype Properties ({dataProperties.length})
                      </div>
                      <div className="space-y-1">
                        {dataProperties.map((dp) => (
                          <div key={dp.local_name} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
                            <span className="font-mono font-semibold text-[#010066]">{dp.local_name}</span>
                            <span className="font-mono text-[10.5px] text-slate-500">{dp.range ?? 'any'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Connected Individuals & Enum Values */}
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                      Connected Individuals &amp; Values ({connectedIndividuals.length})
                    </div>
                    {connectedIndividuals.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">No individuals or enum values linked to this node.</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {connectedIndividuals.map(({ concept, via }) => (
                          <button
                            key={`${concept.local_name}-${via}`}
                            type="button"
                            onClick={() => handleSelectAndOpen(concept.local_name, true)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono cursor-pointer hover:brightness-95"
                            style={{
                              backgroundColor: NODE_STYLE[getNodeCategory(concept)].badgeBg,
                              borderColor: NODE_STYLE[getNodeCategory(concept)].accent,
                              color: NODE_STYLE[getNodeCategory(concept)].text,
                            }}
                          >
                            <span className="font-semibold">{concept.local_name}</span>
                            <span className="text-[9.5px] opacity-70">({via})</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subclasses */}
                  {subclasses.length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                        Subclasses ({subclasses.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {subclasses.map((sc) => (
                          <button
                            key={sc.local_name}
                            type="button"
                            onClick={() => handleSelectAndOpen(sc.local_name, true)}
                            className="px-2 py-1 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-mono font-semibold hover:bg-teal-100 cursor-pointer"
                          >
                            {sc.local_name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Outgoing Object Property Edges */}
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 flex items-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#1A2499]" />
                      Outgoing Relations ({outgoingEdges.length})
                    </div>
                    {outgoingEdges.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">None</div>
                    ) : (
                      <div className="space-y-1">
                        {outgoingEdges.map((e, i) => {
                          const color = predicateColorMap.get(e.predicate) ?? '#1A2499';
                          return (
                            <div key={i} className="rounded-lg border border-slate-200 px-2.5 py-1.5 flex items-center justify-between gap-2 bg-slate-50/60">
                              <div className="min-w-0 font-mono text-[11px] truncate">
                                <span style={{ color }} className="font-semibold">
                                  {e.predicate}
                                </span>
                                <span className="text-slate-400 mx-1">→</span>
                                {e.object ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSelectAndOpen(e.object!, true)}
                                    className="font-semibold text-[#010066] hover:text-[#1A2499] hover:underline cursor-pointer"
                                  >
                                    {e.object}
                                  </button>
                                ) : (
                                  <span className="text-slate-600">{String(e.literal)}</span>
                                )}
                              </div>
                              <span className="text-[9.5px] text-slate-400 shrink-0">{e.provenance}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Incoming Object Property Edges */}
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 flex items-center gap-1">
                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-700" />
                      Incoming Relations ({incomingEdges.length})
                    </div>
                    {incomingEdges.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">None</div>
                    ) : (
                      <div className="space-y-1">
                        {incomingEdges.map((e, i) => {
                          const color = predicateColorMap.get(e.predicate) ?? '#1A2499';
                          return (
                            <div key={i} className="rounded-lg border border-slate-200 px-2.5 py-1.5 flex items-center justify-between gap-2 bg-slate-50/60">
                              <div className="min-w-0 font-mono text-[11px] truncate">
                                <button
                                  type="button"
                                  onClick={() => handleSelectAndOpen(e.subject, true)}
                                  className="font-semibold text-[#010066] hover:text-[#1A2499] hover:underline cursor-pointer"
                                >
                                  {e.subject}
                                </button>
                                <span className="text-slate-400 mx-1">—</span>
                                <span style={{ color }} className="font-semibold">
                                  {e.predicate}
                                </span>
                              </div>
                              <span className="text-[9.5px] text-slate-400 shrink-0">{e.provenance}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Multilingual Labels */}
                  {conceptLabels.length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                        Labels ({conceptLabels.length})
                      </div>
                      <div className="space-y-1">
                        {conceptLabels.map((l, i) => (
                          <div key={i} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 border border-slate-100 text-[11px]">
                            <span className="truncate">
                              <span className="font-mono font-bold uppercase text-slate-500 mr-1.5">{l.lang}</span>
                              <span className="text-slate-800">{l.text}</span>
                            </span>
                            <span
                              className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                l.review_status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : l.review_status === 'reviewed'
                                    ? 'bg-blue-50 text-[#1A2499]'
                                    : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {l.review_status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Constraints */}
                  {conceptConstraints.length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                        Constraints ({conceptConstraints.length})
                      </div>
                      <div className="space-y-1.5">
                        {conceptConstraints.map((c) => (
                          <div key={c.id} className="rounded-lg border border-slate-200 p-2 text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-[#010066]">{c.id}</span>
                              <span
                                className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  c.severity === 'block' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {c.severity}
                              </span>
                            </div>
                            <div className="text-slate-600 mt-0.5">{c.description}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Standards & Interfaces */}
                  {(conceptStandards.length > 0 || conceptInterfaces.length > 0) && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {conceptStandards.map((s, i) => (
                        <div key={i} className="text-[10.5px] flex items-center justify-between gap-2">
                          <span className="font-mono text-slate-700 truncate">
                            {s.standard}: {s.ref_id}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded font-semibold shrink-0 ${s.verification === 'verified' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                            {s.verification}
                          </span>
                        </div>
                      ))}
                      {conceptInterfaces.map((iface, i) => (
                        <div key={i} className="text-[10.5px] font-mono text-slate-600 bg-slate-50 rounded px-2 py-1">
                          {iface.direction === 'export' ? 'EXPORT' : 'IMPORT'} <span className="font-semibold text-[#010066]">{iface.handoff_field}</span> ↔ {iface.counterpart_agent}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
