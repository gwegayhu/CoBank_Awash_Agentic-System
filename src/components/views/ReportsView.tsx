import { useState } from 'react';
import { FileText, Sparkles, Download, Loader2, AlertTriangle } from 'lucide-react';
import type { PlatformSnapshot, ReportRecord } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { PageHeader } from '../ui/DesignSystem';

interface Props {
  snapshot: PlatformSnapshot;
  onReportsChange: (reports: ReportRecord[]) => void;
  onAuditRefresh: () => void;
}

export function ReportsView({ snapshot, onReportsChange, onAuditRefresh }: Props) {
  const [domain, setDomain] = useState('Strategic Intelligence');
  const [format, setFormat] = useState<'PDF' | 'Excel' | 'CSV'>('PDF');
  const [title, setTitle] = useState('Executive Monthly Performance & Risk Briefing');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [degradedNotice, setDegradedNotice] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<ReportRecord | null>(snapshot.reports[0] ?? null);

  async function generateReport(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg(null);
    setDegradedNotice(null);
    try {
      const res = await apiFetch<{
        report: ReportRecord;
        reports: ReportRecord[];
        degraded?: boolean;
        notice?: string;
      }>('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ title, domain, format }),
      });
      onReportsChange(res.reports);
      setActiveReport(res.report);
      if (res.degraded && res.notice) {
        setDegradedNotice(res.notice);
      }
      onAuditRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate report right now.');
    } finally {
      setGenerating(false);
    }
  }

  function downloadText(report: ReportRecord) {
    const blob = new Blob([`${report.title}\nFocus Area: ${report.domain}\nGenerated: ${report.generatedAt}\nBy: ${report.generatedBy}\n\n${report.content}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Reports & Executive Document Center"
        subtitle="AI-assisted narrative reports grounded strictly in validated banking metrics with export support"
      />

      <form onSubmit={generateReport} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5">
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Report Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs" />
        </div>
        <div className="md:col-span-3">
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Focus Area</label>
          <select value={domain} onChange={(e) => setDomain(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white">
            <option>Strategic Intelligence</option>
            <option>Operations Intelligence</option>
            <option>Financial Intelligence</option>
            <option>Risk Intelligence</option>
            <option>Fraud &amp; Financial Crime</option>
            <option>Treasury Intelligence</option>
            <option>Regulatory Intelligence</option>
          </select>
        </div>
        <div className="md:col-span-1">
          <label className="text-[11px] font-medium text-slate-500 block mb-1">Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value as 'PDF' | 'Excel' | 'CSV')} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs bg-white">
            <option>PDF</option>
            <option>Excel</option>
            <option>CSV</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={generating}
            className="w-full py-2 px-4 rounded-lg bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Generate AI Briefing
          </button>
        </div>
      </form>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {degradedNotice && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{degradedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {snapshot.reports.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setActiveReport(rep)}
              className={`w-full text-left p-4 transition-colors cursor-pointer ${
                activeReport?.id === rep.id ? 'bg-[#EEF5FF]' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#1A2499] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#010066]">{rep.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {rep.domain} · {rep.format} · {rep.generatedAt}
                  </div>
                  <div className="text-[11px] text-slate-600 line-clamp-2 mt-1">{rep.summary}</div>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          {activeReport ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#010066]">{activeReport.title}</h2>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {activeReport.generatedBy} · {activeReport.generatedAt} · {activeReport.status}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadText(activeReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#010066] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
              </div>
              <div className="mt-4 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap flex-1">
                {activeReport.content}
              </div>
            </>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              Select or generate a report to inspect its narrative.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
