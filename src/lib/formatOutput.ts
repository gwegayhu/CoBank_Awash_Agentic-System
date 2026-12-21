import { jsPDF } from 'jspdf';

export interface CleanBlock {
  type: 'heading' | 'bullet' | 'numbered' | 'paragraph';
  text: string;
  marker?: string;
}

/**
 * Ensures zero markdown asterisks (*), hash characters (#), or raw code fences appear in output.
 */
export function cleanAssistantText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      let out = line;
      const headingMatch = out.match(/^\s*#{1,6}\s+(.*)$/);
      if (headingMatch) out = headingMatch[1].trim();
      if (/^\s*```/.test(out)) return '';
      out = out.replace(/^(\s*)[*-]\s+/, '$1• ');
      out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
      out = out.replace(/\*\*([^*]+)\*\*/g, '$1');
      out = out.replace(/\*([^*]+)\*/g, '$1');
      out = out.replace(/__([^_]+)__/g, '$1');
      out = out.replace(/`([^`]*)`/g, '$1');
      out = out.replace(/\*/g, '').replace(/#/g, '');
      return out.trimEnd();
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parses clean plain text into structured typographic blocks for crisp UI rendering.
 */
export function parseCleanBlocks(raw: string): CleanBlock[] {
  const cleaned = cleanAssistantText(raw);
  if (!cleaned) return [];

  const blocks: CleanBlock[] = [];
  for (const rawLine of cleaned.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const bulletMatch = line.match(/^[•◦▪]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({ type: 'bullet', text: bulletMatch[1], marker: '•' });
      continue;
    }

    const numberedMatch = line.match(/^(\d+[.)])\s+(.*)$/);
    if (numberedMatch) {
      blocks.push({ type: 'numbered', text: numberedMatch[2], marker: numberedMatch[1] });
      continue;
    }

    // Standalone short heading (ends with colon or Title Case label under 58 chars with no period)
    if (
      line.length <= 62 &&
      (line.endsWith(':') || (/^[A-Z0-9][A-Za-z0-9\s&/()-]+$/.test(line) && !line.includes('. ')))
    ) {
      blocks.push({ type: 'heading', text: line.replace(/:$/, '') });
      continue;
    }

    blocks.push({ type: 'paragraph', text: line });
  }
  return blocks;
}

export interface PdfReportInput {
  title: string;
  subtitle?: string;
  author?: string;
  timestamp?: string;
  sections: {
    heading?: string;
    body: string;
    citations?: string[];
  }[];
}

function makeFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'awash-assistant-report';
  return `${slug}-${new Date().toISOString().slice(0, 10)}.pdf`;
}

/**
 * Builds a branded Awash Agentic Bank PDF document using jsPDF with zero markdown artifacts.
 */
export function buildAssistantPdf(input: PdfReportInput): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 46;
  const maxWidth = pageWidth - marginX * 2;
  let y = 0;

  // Branded top header bar (Awash Bank deep navy #010066 + vibrant orange #F69139 stripe)
  doc.setFillColor(1, 0, 102);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(246, 145, 57);
  doc.rect(0, 82, pageWidth, 4, 'F');

  doc.setTextColor(253, 176, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('AWASH AGENTIC BANK  ·  UNIFIED BANKING INTELLIGENCE', marginX, 28);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(cleanAssistantText(input.title), maxWidth);
  doc.text(titleLines[0] || 'AI Assistant Briefing', marginX, 52);

  doc.setTextColor(220, 225, 245);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const metaParts = [
    input.subtitle ? cleanAssistantText(input.subtitle) : 'Grounded in Portal Data & Uploaded Documents',
    input.author ? `Prepared for ${input.author}` : '',
    input.timestamp || new Date().toLocaleString(),
  ].filter(Boolean);
  doc.text(metaParts.join('   |   '), marginX, 70);

  y = 112;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 52;
    }
  };

  for (const section of input.sections) {
    if (section.heading) {
      ensureSpace(28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(1, 0, 102);
      doc.text(cleanAssistantText(section.heading), marginX, y);
      y += 6;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 14;
    }

    const blocks = parseCleanBlocks(section.body);
    for (const block of blocks) {
      if (block.type === 'heading') {
        ensureSpace(22);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(200, 101, 18);
        const lines = doc.splitTextToSize(block.text, maxWidth);
        doc.text(lines, marginX, y);
        y += lines.length * 14 + 4;
      } else if (block.type === 'bullet' || block.type === 'numbered') {
        const marker = block.marker || '•';
        const indent = 16;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        const lines = doc.splitTextToSize(block.text, maxWidth - indent);
        ensureSpace(lines.length * 14 + 4);
        doc.text(marker, marginX + 2, y);
        doc.text(lines, marginX + indent, y);
        y += lines.length * 14 + 4;
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        const lines = doc.splitTextToSize(block.text, maxWidth);
        ensureSpace(lines.length * 14 + 6);
        doc.text(lines, marginX, y);
        y += lines.length * 14 + 6;
      }
    }

    if (section.citations && section.citations.length > 0) {
      const citationText = `Sources: ${section.citations.map((c) => cleanAssistantText(c)).join(' | ')}`;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(4, 120, 87);
      const cLines = doc.splitTextToSize(citationText, maxWidth - 16);
      ensureSpace(cLines.length * 12 + 16);
      doc.setFillColor(236, 253, 245);
      doc.roundedRect(marginX, y - 8, maxWidth, cLines.length * 12 + 12, 4, 4, 'F');
      doc.text(cLines, marginX + 8, y + 4);
      y += cLines.length * 12 + 18;
    } else {
      y += 10;
    }
  }

  // Footer with page numbers on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Generated strictly from Awash Agentic Bank portal records and uploaded RAG documents.',
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 22, { align: 'right' });
  }

  return { doc, filename: makeFilename(input.title) };
}

export function downloadAssistantPdf(input: PdfReportInput): string {
  const { doc, filename } = buildAssistantPdf(input);
  doc.save(filename);
  return filename;
}

/**
 * Prints cleanly inside an embedded hidden iframe (avoids window.open popup blocks inside iframes).
 */
export function printAssistantReport(input: PdfReportInput): void {
  const htmlEscape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const sectionHtml = input.sections
    .map((sec) => {
      const blocks = parseCleanBlocks(sec.body)
        .map((b) => {
          if (b.type === 'heading') {
            return `<h3 style="margin:12px 0 4px;font-size:12px;color:#C86512;font-weight:700;">${htmlEscape(b.text)}</h3>`;
          }
          if (b.type === 'bullet' || b.type === 'numbered') {
            return `<div style="display:flex;gap:8px;margin:3px 0;font-size:11.5px;line-height:1.5;color:#1E293B;"><span style="min-width:14px;font-weight:600;">${htmlEscape(b.marker || '•')}</span><span>${htmlEscape(b.text)}</span></div>`;
          }
          return `<p style="margin:5px 0;font-size:11.5px;line-height:1.55;color:#1E293B;">${htmlEscape(b.text)}</p>`;
        })
        .join('');

      const citeHtml =
        sec.citations && sec.citations.length > 0
          ? `<div style="margin-top:8px;padding:7px 10px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:6px;font-size:10px;color:#047857;">Sources: ${htmlEscape(sec.citations.map((c) => cleanAssistantText(c)).join(' | '))}</div>`
          : '';

      return `<section style="margin-bottom:18px;">
        ${sec.heading ? `<h2 style="margin:0 0 6px;padding-bottom:4px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#010066;">${htmlEscape(cleanAssistantText(sec.heading))}</h2>` : ''}
        ${blocks}
        ${citeHtml}
      </section>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(cleanAssistantText(input.title))}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #1E293B; margin: 0; }
    .hdr { background: #010066; color: #FFFFFF; padding: 18px 22px; border-bottom: 4px solid #F69139; margin-bottom: 18px; }
    .eyebrow { font-size: 9px; letter-spacing: 0.1em; color: #FDB069; font-weight: 700; text-transform: uppercase; }
    h1 { font-size: 19px; margin: 5px 0 4px; }
    .meta { font-size: 10px; color: #DCE1F5; }
    .ftr { margin-top: 24px; padding-top: 10px; border-top: 1px solid #E2E8F0; font-size: 9.5px; color: #64748B; }
  </style>
</head>
<body>
  <div class="hdr">
    <div class="eyebrow">Awash Agentic Bank · Unified Banking Intelligence</div>
    <h1>${htmlEscape(cleanAssistantText(input.title))}</h1>
    <div class="meta">${htmlEscape(input.subtitle || 'Grounded in Portal Data & Uploaded Documents')} · ${htmlEscape(input.timestamp || new Date().toLocaleString())}${input.author ? ` · Prepared for ${htmlEscape(input.author)}` : ''}</div>
  </div>
  ${sectionHtml}
  <div class="ftr">Generated strictly from Awash Agentic Bank portal records and uploaded RAG documents.</div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const frameDoc = iframe.contentWindow?.document;
  if (frameDoc) {
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 1200);
      }
    }, 250);
  } else {
    iframe.remove();
  }
}

function buildPlainSummary(input: PdfReportInput): string {
  const parts = [cleanAssistantText(input.title), ''];
  for (const s of input.sections) {
    if (s.heading) parts.push(cleanAssistantText(s.heading));
    parts.push(cleanAssistantText(s.body));
    if (s.citations?.length) {
      parts.push(`Sources: ${s.citations.map((c) => cleanAssistantText(c)).join(', ')}`);
    }
    parts.push('');
  }
  return parts.join('\n').trim();
}

function triggerAnchor(href: string, newTab = false) {
  const a = document.createElement('a');
  a.href = href;
  if (newTab) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function emailAssistantPdf(input: PdfReportInput): Promise<{ filename: string; sharedNatively: boolean }> {
  const { doc, filename } = buildAssistantPdf(input);
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  const summary = buildPlainSummary(input).slice(0, 1400);

  // Save PDF so user always has the file ready to attach
  doc.save(filename);

  const subject = encodeURIComponent(cleanAssistantText(input.title));
  const body = encodeURIComponent(
    `${summary}\n\nNote: The PDF report (${filename}) has been downloaded to your device. Please attach it to this email.`
  );
  triggerAnchor(`mailto:?subject=${subject}&body=${body}`, false);
  return { filename, sharedNatively: false };
}

export async function whatsappAssistantPdf(input: PdfReportInput): Promise<{ filename: string; sharedNatively: boolean }> {
  const { doc, filename } = buildAssistantPdf(input);
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  const summary = buildPlainSummary(input).slice(0, 1100);

  // Attempt native Web Share with the actual PDF file on supporting browsers/mobile devices
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        title: cleanAssistantText(input.title),
        text: `${cleanAssistantText(input.title)}\n\n${summary}`,
        files: [file],
      });
      return { filename, sharedNatively: true };
    } catch {
      // User cancelled or share not permitted; fall through to download + wa.me
    }
  }

  // Fallback: download real PDF and open WhatsApp composer link
  doc.save(filename);
  const msg = encodeURIComponent(
    `${cleanAssistantText(input.title)}\n\n${summary}\n\nPDF saved as ${filename} — please attach it here.`
  );
  triggerAnchor(`https://wa.me/?text=${msg}`, true);
  return { filename, sharedNatively: false };
}
