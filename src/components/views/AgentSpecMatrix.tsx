import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Network, Search } from 'lucide-react';

export interface AgentSpecDto {
  id: string;
  part: 'A_INFRA' | 'B_CYBER' | 'C_APPDB';
  name: string;
  classification: 'internal' | 'restricted';
  recommend_only: boolean;
  pilot: boolean;
  mission: string;
  triggers: string[];
  inputs: string[];
  procedure: string[];
  algorithms: string[];
  output_schema: string;
  directives: string[];
  escalation: string;
  autonomy: string;
  failure_modes: string[];
  metrics: string[];
}

export interface HandoffSeedDto {
  from: string;
  to: string;
  payload: string;
  crosswalk_note: string;
  restricted: boolean;
}

interface Props {
  title: string;
  specs: AgentSpecDto[];
  handoffs: HandoffSeedDto[];
}

export function AgentSpecMatrix({ title, specs, handoffs }: Props) {
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(specs[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return specs;
    return specs.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.mission.toLowerCase().includes(q) ||
        s.algorithms.some((a) => a.toLowerCase().includes(q))
    );
  }, [specs, query]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#010066]">{title}</h3>
            <p className="text-[11px] text-slate-500">
              Complete Agent Specifications (Mission · Triggers · Inputs · Procedure · Algorithms · Output · Directives · Escalation · Autonomy · Failure Modes · Metrics)
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agent ID, mission, algo…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E4E7F0] text-xs focus:outline-none focus:border-[#010066]"
            />
          </div>
        </div>

        <div className="space-y-2">
          {filtered.map((spec) => {
            const open = expandedId === spec.id;
            return (
              <div key={spec.id} className="rounded-lg border border-[#E4E7F0] overflow-hidden">
                <button
                  onClick={() => setExpandedId(open ? null : spec.id)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F4F6FA]/70 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {open ? (
                      <ChevronDown className="w-4 h-4 text-[#010066] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="font-mono text-xs font-bold text-[#C86512] shrink-0">{spec.id}</span>
                    <span className="text-xs font-bold text-[#010066] truncate">{spec.name}</span>
                    {spec.pilot && (
                      <span className="px-1.5 py-0.5 rounded bg-[#010066]/10 text-[#010066] text-[10px] font-semibold shrink-0">
                        PILOT
                      </span>
                    )}
                    {spec.recommend_only && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold shrink-0">
                        <Lock className="w-2.5 h-2.5" /> RECOMMEND-ONLY (P-SEC-01)
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] font-mono text-slate-500 uppercase shrink-0">
                    {spec.classification}
                  </span>
                </button>

                {open && (
                  <div className="px-4 py-3 border-t border-[#E4E7F0] bg-[#F4F6FA]/40 space-y-3 text-xs">
                    <div>
                      <div className="text-[10.5px] font-bold uppercase text-slate-500">Mission</div>
                      <p className="text-[#111633] mt-0.5">{spec.mission}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Triggers</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.triggers.map((t, i) => <li key={i}>• {t}</li>)}
                        </ul>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Inputs</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.inputs.map((inp, i) => <li key={i}>• {inp}</li>)}
                        </ul>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10.5px] font-bold uppercase text-slate-500">Procedure</div>
                      <ol className="mt-0.5 space-y-0.5 text-slate-700 list-decimal list-inside">
                        {spec.procedure.map((step, i) => <li key={i}>{step}</li>)}
                      </ol>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Algorithms</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.algorithms.map((a, i) => <li key={i}>• {a}</li>)}
                        </ul>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Directives &amp; Controls</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.directives.map((d, i) => <li key={i}>• {d}</li>)}
                        </ul>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10.5px] font-bold uppercase text-slate-500">Output Schema</div>
                      <div className="mt-0.5 font-mono text-[11px] bg-[#05073A] text-[#FDB069] px-3 py-2 rounded-lg overflow-x-auto">
                        {spec.output_schema}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Escalation</div>
                        <p className="text-slate-700 mt-0.5">{spec.escalation}</p>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Autonomy</div>
                        <p className="text-slate-700 mt-0.5 font-medium">{spec.autonomy}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Failure Modes</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.failure_modes.map((fm, i) => <li key={i}>• {fm}</li>)}
                        </ul>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-bold uppercase text-slate-500">Metrics</div>
                        <ul className="mt-0.5 space-y-0.5 text-slate-700">
                          {spec.metrics.map((m, i) => <li key={i}>• {m}</li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Part E — Cross-Ontology Handoff Seeds */}
      <div className="bg-white rounded-xl border border-[#E4E7F0] p-4 overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#010066] flex items-center gap-1.5">
            <Network className="w-4 h-4 text-[#F69139]" /> Part E — Cross-Ontology Handoff Seeds &amp; Crosswalks
          </h3>
          <span className="text-[11px] font-mono text-slate-500">Classification boundaries enforced</span>
        </div>
        <table className="w-full text-left text-xs min-w-[680px]">
          <thead className="text-[11px] uppercase text-slate-500 border-b border-[#E4E7F0]">
            <tr>
              <th className="py-2 pr-3">From → To</th>
              <th className="py-2 pr-3">Payload</th>
              <th className="py-2">Crosswalk Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7F0]">
            {handoffs.map((h, i) => (
              <tr key={i} className={h.restricted ? 'bg-amber-50/40' : ''}>
                <td className="py-2 pr-3 font-mono font-semibold text-[#010066]">
                  {h.from} → {h.to}
                  {h.restricted && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] text-[#9A4A06]">
                      <Lock className="w-2.5 h-2.5" /> restricted
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3 font-mono text-[11px] text-slate-700">{h.payload}</td>
                <td className="py-2 text-slate-600">{h.crosswalk_note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
