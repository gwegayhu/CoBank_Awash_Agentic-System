import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Search,
  Upload,
  FileText,
  Lock,
  Loader2,
  X,
  CheckCircle2,
  Database,
  Layers,
  RefreshCw,
  Trash2,
  Eye,
  AlertCircle,
} from 'lucide-react';
import type { KnowledgeDocument, PlatformSnapshot } from '../../types/banking';
import { apiFetch } from '../../lib/api';
import { DynamicIfrrPanel } from '../DynamicIfrrPanel';
import { PageHeader } from '../ui/DesignSystem';
import { CleanFormattedText, PdfActionBar } from '../ui/CleanFormattedText';

interface Props {
  snapshot: PlatformSnapshot;
  onDocumentsChange: (docs: KnowledgeDocument[]) => void;
  onAuditRefresh: () => void;
}

interface VectorStats {
  totalDocs: number;
  totalChunks: number;
  totalVectors: number;
  geminiVectorCount: number;
  localVectorCount: number;
  dimensions: number[];
  storagePath: string;
  updatedAt: string;
}

interface ChunkSummary {
  id: string;
  chunkIndex: number;
  text: string;
  tokenEstimate: number;
  embeddingModel: string;
  vectorDim: number;
  vectorPreview: number[];
  createdAt: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KnowledgeView({ snapshot, onDocumentsChange, onAuditRefresh }: Props) {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [ragResult, setRagResult] = useState<{
    answer: string;
    citations: { id: string; title: string; version: string; category: string; accessLevel: string; chunkCount?: number }[];
    chunks?: { id: string; docTitle: string; chunkIndex: number; score: number; embeddingModel: string; excerpt: string }[];
  } | null>(null);
  const [ragError, setRagError] = useState<string | null>(null);
  const [searchDoc, setSearchDoc] = useState('');

  const [stats, setStats] = useState<VectorStats | null>(null);
  const [reindexing, setReindexing] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Upload modal state
  const [showUpload, setShowUpload] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'paste'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<KnowledgeDocument['category']>('SOP');
  const [department, setDepartment] = useState('Operations');
  const [accessLevel, setAccessLevel] = useState<KnowledgeDocument['accessLevel']>('Internal');
  const [content, setContent] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Chunk & Vector inspector state
  const [inspectDoc, setInspectDoc] = useState<KnowledgeDocument | null>(null);
  const [inspectChunks, setInspectChunks] = useState<ChunkSummary[]>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadStats = () => {
    apiFetch<{ stats: VectorStats }>('/api/knowledge/stats')
      .then((res) => setStats(res.stats))
      .catch(() => {});
  };

  useEffect(() => {
    loadStats();
  }, [snapshot.documents.length]);

  const visibleDocs = snapshot.documents.filter((d) =>
    !searchDoc.trim() ||
    `${d.title} ${d.category} ${d.department} ${d.sourceFileName ?? ''}`.toLowerCase().includes(searchDoc.toLowerCase())
  );

  async function askRag(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || asking) return;
    setAsking(true);
    setRagError(null);
    try {
      const res = await apiFetch<{
        answer: string;
        citations: { id: string; title: string; version: string; category: string; accessLevel: string; chunkCount?: number }[];
        chunks?: { id: string; docTitle: string; chunkIndex: number; score: number; embeddingModel: string; excerpt: string }[];
      }>('/api/knowledge/ask', {
        method: 'POST',
        body: JSON.stringify({ question }),
      });
      setRagResult(res);
      onAuditRefresh();
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Unable to query uploaded documents.');
    } finally {
      setAsking(false);
    }
  }

  function resetUploadForm() {
    setSelectedFile(null);
    setTitle('');
    setContent('');
    setUploadError(null);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);
    setUploading(true);
    try {
      if (uploadMode === 'file') {
        if (!selectedFile) {
          setUploadError('Please select a file (PDF, DOCX, TXT, MD, CSV, or JSON).');
          setUploading(false);
          return;
        }
        if (selectedFile.size > 10 * 1024 * 1024) {
          setUploadError('File size exceeds the 10 MB upload limit.');
          setUploading(false);
          return;
        }
        const base64Data = await readFileAsBase64(selectedFile);
        const res = await apiFetch<{
          doc: KnowledgeDocument;
          documents: KnowledgeDocument[];
          stats: VectorStats;
        }>('/api/knowledge/upload-file', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim() || undefined,
            fileName: selectedFile.name,
            mimeType: selectedFile.type,
            base64Data,
            category,
            department,
            accessLevel,
          }),
        });
        onDocumentsChange(res.documents);
        setStats(res.stats);
        onAuditRefresh();
        setStatusBanner(
          `Uploaded "${res.doc.title}" — ${res.doc.chunkCount} chunk(s) vectorized (${res.doc.vectorDim ?? 256}d ${res.doc.embeddingModel ?? 'local-tfidf-256'}) and stored.`
        );
        setShowUpload(false);
        resetUploadForm();
      } else {
        if (!title.trim() || content.trim().length < 10) {
          setUploadError('Enter a document title and at least 10 characters of text.');
          setUploading(false);
          return;
        }
        const res = await apiFetch<{
          doc: KnowledgeDocument;
          documents: KnowledgeDocument[];
          stats: VectorStats;
        }>('/api/knowledge/documents', {
          method: 'POST',
          body: JSON.stringify({ title, category, department, accessLevel, content }),
        });
        onDocumentsChange(res.documents);
        setStats(res.stats);
        onAuditRefresh();
        setStatusBanner(
          `Indexed "${res.doc.title}" — ${res.doc.chunkCount} chunk(s) vectorized (${res.doc.vectorDim ?? 256}d ${res.doc.embeddingModel ?? 'local-tfidf-256'}) and stored.`
        );
        setShowUpload(false);
        resetUploadForm();
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Document upload and vectorization failed.');
    } finally {
      setUploading(false);
    }
  }

  async function openChunkInspector(doc: KnowledgeDocument) {
    setInspectDoc(doc);
    setInspectChunks([]);
    setLoadingChunks(true);
    try {
      const res = await apiFetch<{ chunks: ChunkSummary[] }>(`/api/knowledge/documents/${doc.id}/chunks`);
      setInspectChunks(res.chunks);
    } catch {
      setInspectChunks([]);
    } finally {
      setLoadingChunks(false);
    }
  }

  async function handleDeleteDoc(doc: KnowledgeDocument) {
    setDeletingId(doc.id);
    try {
      const res = await apiFetch<{ documents: KnowledgeDocument[]; stats: VectorStats }>(
        `/api/knowledge/documents/${doc.id}`,
        { method: 'DELETE' }
      );
      onDocumentsChange(res.documents);
      setStats(res.stats);
      onAuditRefresh();
      setStatusBanner(`Deleted "${doc.title}" and its stored vector chunks.`);
      if (inspectDoc?.id === doc.id) setInspectDoc(null);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleReindex() {
    setReindexing(true);
    setStatusBanner(null);
    try {
      const res = await apiFetch<{
        summary: { totalDocs: number; totalChunks: number; embeddingModel: string; vectorDim: number };
        documents: KnowledgeDocument[];
        stats: VectorStats;
      }>('/api/knowledge/reindex', { method: 'POST' });
      onDocumentsChange(res.documents);
      setStats(res.stats);
      onAuditRefresh();
      setStatusBanner(
        `Re-indexed ${res.summary.totalDocs} documents into ${res.summary.totalChunks} stored vector chunks (${res.summary.vectorDim}d ${res.summary.embeddingModel}).`
      );
    } finally {
      setReindexing(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        title="Knowledge Intelligence (Enterprise RAG)"
        subtitle="Upload PDF, DOCX, TXT, MD, CSV, or JSON documents — automatically chunked, vectorized, stored, and queried by the AI Assistant"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={reindexing}
              onClick={handleReindex}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer backdrop-blur-xs transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reindexing ? 'animate-spin' : ''}`} />
              {reindexing ? 'Vectorizing...' : 'Re-Vectorize All'}
            </button>
            <button
              type="button"
              onClick={() => {
                resetUploadForm();
                setShowUpload(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F69139] hover:bg-[#FF9F4D] text-[#040633] text-xs font-bold cursor-pointer shadow-xs transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Document
            </button>
          </div>
        }
      />

      {statusBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#047857]">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-0.5 hover:bg-emerald-100 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Vector Store Metrics */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] text-[#1A2499] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Stored Documents</div>
              <div className="text-lg font-bold text-[#010066] tabular-nums">{stats.totalDocs}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FFF4EA] text-[#15218A] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Semantic Chunks</div>
              <div className="text-lg font-bold text-[#010066] tabular-nums">{stats.totalChunks}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Stored Vectors</div>
              <div className="text-lg font-bold text-[#010066] tabular-nums">{stats.totalVectors}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FFFBEB] text-[#B45309] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500">Vector Dimensions</div>
              <div className="text-sm font-bold text-[#010066] tabular-nums truncate">
                {stats.dimensions.length ? stats.dimensions.map((d) => `${d}d`).join(' / ') : 'Ready'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {stats.geminiVectorCount > 0
                  ? `${stats.geminiVectorCount} Gemini · ${stats.localVectorCount} local`
                  : `${stats.localVectorCount} local TF-IDF vectors`}
              </div>
            </div>
          </div>
        </div>
      )}

      <DynamicIfrrPanel domain="knowledge" onProposalCreated={() => onAuditRefresh()} />

      {/* RAG Search & Synthesis Workbench */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#010066]">
            <BookOpen className="w-4 h-4 text-[#1A2499]" />
            Ask the Uploaded Documents Assistant (RAG Vector Search)
          </div>
          <span className="text-[11px] text-slate-500">Strictly grounded in uploaded repository chunks only</span>
        </div>
        <form onSubmit={askRag} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., What is the maximum DTI ratio and collateral coverage in Credit Policy v4.2?"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs focus:bg-white focus:outline-none focus:border-[#1A2499]"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="px-5 py-2.5 rounded-xl bg-[#010066] hover:bg-[#1A2499] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Query Knowledge Base
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {[
            'What are the NBE FX open position limits?',
            'When does a loan become Stage 3 NPL?',
            'Who must approve reconciliation breaks over $5,000?',
          ].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuestion(q)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#EEF2FF] text-slate-600 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {ragError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {ragError}
          </div>
        )}

        {ragResult && (
          <div className="p-4 rounded-xl bg-[#F4F6FA] border border-slate-200 space-y-3">
            <CleanFormattedText text={ragResult.answer} className="text-[#111633]" />

            {ragResult.citations.length > 0 && (
              <div className="pt-2.5 border-t border-slate-200 flex flex-wrap gap-3 text-[11px] text-[#047857]">
                {ragResult.citations.map((c) => (
                  <span key={c.id} className="flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {c.title} ({c.version}){c.chunkCount ? ` · ${c.chunkCount} chunk(s)` : ''}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-slate-200">
              <PdfActionBar
                compact
                getReportInput={() => ({
                  title: question || 'Knowledge Intelligence Answer',
                  subtitle: 'Knowledge Intelligence · Vector RAG Sources',
                  timestamp: new Date().toLocaleString(),
                  sections: [
                    {
                      heading: 'Question',
                      body: question,
                    },
                    {
                      heading: 'Answer from Uploaded Documents',
                      body: ragResult.answer,
                      citations: ragResult.citations.map((c) => `${c.title} (${c.version})`),
                    },
                  ],
                })}
              />
            </div>
          </div>
        )}
      </div>

      {/* Document Repository */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#010066]">Authorized Documents &amp; Vector Store ({visibleDocs.length})</h2>
          <input
            type="text"
            value={searchDoc}
            onChange={(e) => setSearchDoc(e.target.value)}
            placeholder="Filter documents..."
            className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleDocs.map((doc) => (
            <div key={doc.id} className="p-4 rounded-xl border border-slate-200 bg-[#FCFDFE] space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[#1A2499] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#010066] truncate">{doc.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {doc.category} · {doc.department} · {doc.version} · {doc.fileType}
                        {doc.fileSizeBytes ? ` · ${formatBytes(doc.fileSizeBytes)}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10.5px] font-semibold flex items-center gap-1 shrink-0 ${
                    doc.accessLevel === 'Confidential' ? 'text-[#C83D4B]' : 'text-slate-500'
                  }`}>
                    {doc.accessLevel === 'Confidential' && <Lock className="w-3 h-3" />}
                    {doc.accessLevel}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 line-clamp-3 leading-relaxed">{doc.content}</p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10.5px] text-slate-500 tabular-nums">
                  {doc.chunkCount} chunks · {doc.vectorDim ?? 256}d vector · {doc.embeddingModel === 'gemini-embedding-2' ? 'Gemini Embedding' : 'Local Vector'}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openChunkInspector(doc)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-[#EEF2FF] text-[10.5px] font-semibold text-[#010066] cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Chunks &amp; Vectors
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === doc.id}
                    onClick={() => handleDeleteDoc(doc)}
                    title="Delete document and vectors"
                    className="inline-flex items-center p-1 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                  >
                    {deletingId === doc.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upload / Ingest Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <form onSubmit={handleUpload} className="bg-white rounded-xl w-full max-w-lg p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[#010066]">Upload Document — Chunk, Vectorize &amp; Store</h3>
                <p className="text-[11px] text-slate-500">Supports PDF, DOCX, TXT, MD, CSV, and JSON (up to 10 MB)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="p-1 hover:bg-slate-100 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  uploadMode === 'file' ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('paste')}
                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  uploadMode === 'paste' ? 'bg-white text-[#010066] shadow-xs' : 'text-slate-600'
                }`}
              >
                Paste Text
              </button>
            </div>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required={uploadMode === 'paste'}
              placeholder={uploadMode === 'file' ? 'Document Title (optional — defaults to filename)' : 'Document Title'}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-[#1A2499]"
            />

            <div className="grid grid-cols-3 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as KnowledgeDocument['category'])}
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs bg-white"
              >
                <option value="SOP">SOP</option>
                <option value="Credit Policy">Credit Policy</option>
                <option value="NBE Directive">NBE Directive</option>
                <option value="Risk Framework">Risk Framework</option>
                <option value="Compliance">Compliance</option>
                <option value="Operations">Operations</option>
              </select>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department"
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
              />
              <select
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value as KnowledgeDocument['accessLevel'])}
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs bg-white"
              >
                <option value="Public">Public</option>
                <option value="Internal">Internal</option>
                <option value="Confidential">Confidential</option>
              </select>
            </div>

            {uploadMode === 'file' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) {
                    setSelectedFile(f);
                    if (!title.trim()) {
                      setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                    }
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[#1A2499] bg-[#FFF4EA]'
                    : 'border-slate-300 bg-slate-50 hover:border-[#F69139]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/csv,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      if (!title.trim()) {
                        setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                      }
                    }
                  }}
                />
                <Upload className="w-7 h-7 mx-auto text-[#1A2499] mb-2" />
                {selectedFile ? (
                  <div>
                    <div className="text-xs font-bold text-[#010066]">{selectedFile.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {formatBytes(selectedFile.size)} · Ready to extract, chunk &amp; vectorize
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-xs font-semibold text-[#010066]">
                      Click to choose a file or drag and drop here
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      PDF, DOCX, TXT, MD, CSV, or JSON · Automatically stored in vector index
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <textarea
                required
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste policy text, directive summary, or SOP instructions..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-[#1A2499]"
              />
            )}

            {uploadError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {uploadError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A2499] hover:bg-[#010066] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                {uploading ? 'Chunking & Vectorizing...' : 'Chunk, Vectorize & Store'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Chunk & Vector Inspector Modal */}
      {inspectDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-[#F7F9FC]">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#010066] truncate">{inspectDoc.title}</h3>
                <p className="text-[11px] text-slate-500">
                  Stored Chunks &amp; Embedding Vectors · {inspectDoc.fileType} · {inspectDoc.version}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                className="p-1.5 hover:bg-slate-200/70 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              {loadingChunks ? (
                <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1A2499]" />
                  Loading stored chunks and vectors...
                </div>
              ) : inspectChunks.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No stored vector chunks found for this document.
                </div>
              ) : (
                inspectChunks.map((chk) => (
                  <div key={chk.id} className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-[#FCFDFE]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#1A2499]">Chunk {chk.chunkIndex + 1}</span>
                      <span className="text-slate-500 tabular-nums">
                        ~{chk.tokenEstimate} tokens · {chk.vectorDim}d · {chk.embeddingModel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{chk.text}</p>
                    <div className="text-[10.5px] font-mono text-slate-400 bg-slate-50 border border-slate-100 rounded-md px-2.5 py-1.5 overflow-x-auto">
                      Vector preview: [{chk.vectorPreview.map((v) => v.toFixed(4)).join(', ')}, ...]
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
