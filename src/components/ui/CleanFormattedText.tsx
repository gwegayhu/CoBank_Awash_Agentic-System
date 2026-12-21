import { useState } from 'react';
import { Printer, Mail, MessageCircle, FileDown, Check } from 'lucide-react';
import {
  downloadAssistantPdf,
  emailAssistantPdf,
  parseCleanBlocks,
  printAssistantReport,
  whatsappAssistantPdf,
  type PdfReportInput,
} from '../../lib/formatOutput';

export function CleanFormattedText({ text, className = '' }: { text: string; className?: string }) {
  const blocks = parseCleanBlocks(text);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <div
              key={idx}
              className="text-[12px] font-bold text-[#010066] pt-1.5 first:pt-0 tracking-tight"
            >
              {block.text}
            </div>
          );
        }
        if (block.type === 'bullet') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5 text-[12.5px] leading-relaxed">
              <span className="text-[#C86512] font-bold leading-relaxed shrink-0">•</span>
              <span className="min-w-0">{block.text}</span>
            </div>
          );
        }
        if (block.type === 'numbered') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5 text-[12.5px] leading-relaxed">
              <span className="text-[#C86512] font-semibold tabular-nums shrink-0 min-w-[16px]">
                {block.marker}
              </span>
              <span className="min-w-0">{block.text}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="text-[12.5px] leading-relaxed">
            {block.text}
          </p>
        );
      })}
    </div>
  );
}

export function PdfActionBar({
  getReportInput,
  compact = false,
}: {
  getReportInput: () => PdfReportInput;
  compact?: boolean;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const btnCls = compact
    ? 'inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-[#FFF4EA] hover:border-[#FBD5B0] text-[#010066] transition-colors cursor-pointer whitespace-nowrap'
    : 'inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#FFF4EA] hover:border-[#FBD5B0] text-[#010066] transition-colors cursor-pointer whitespace-nowrap';

  const iconCls = compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          printAssistantReport(getReportInput());
          flash('Print ready');
        }}
        title="Print or save as PDF"
        className={btnCls}
      >
        <Printer className={iconCls} />
        <span>Print / PDF</span>
      </button>

      <button
        type="button"
        onClick={() => {
          downloadAssistantPdf(getReportInput());
          flash('PDF saved');
        }}
        title="Download PDF file"
        className={btnCls}
      >
        <FileDown className={iconCls} />
        <span>Download PDF</span>
      </button>

      <button
        type="button"
        onClick={async () => {
          await emailAssistantPdf(getReportInput());
          flash('PDF saved · email opened');
        }}
        title="Download PDF and open Email composer"
        className={btnCls}
      >
        <Mail className={iconCls} />
        <span>Email PDF</span>
      </button>

      <button
        type="button"
        onClick={async () => {
          const res = await whatsappAssistantPdf(getReportInput());
          flash(res.sharedNatively ? 'Shared PDF' : 'PDF saved · WhatsApp opened');
        }}
        title="Share PDF via WhatsApp"
        className={`${btnCls} hover:bg-[#ECFDF5] hover:border-[#A7F3D0] hover:text-[#047857]`}
      >
        <MessageCircle className={iconCls} />
        <span>WhatsApp PDF</span>
      </button>

      {feedback && (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#047857] px-1.5">
          <Check className="w-3 h-3" />
          {feedback}
        </span>
      )}
    </div>
  );
}
