import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type { KnowledgeDocument, PlatformSnapshot } from '../../src/types/banking.ts';
import { buildLocalEmbedding, embedTexts } from '../gemini.ts';

export interface KnowledgeChunkRecord {
  id: string;
  docId: string;
  docTitle: string;
  version: string;
  category: string;
  department: string;
  accessLevel: 'Public' | 'Internal' | 'Confidential';
  chunkIndex: number;
  text: string;
  tokenEstimate: number;
  embedding: number[];
  embeddingModel: string;
  vectorDim: number;
  createdAt: string;
}

export interface VectorStorePayload {
  updatedAt: string;
  chunks: KnowledgeChunkRecord[];
}

export interface RetrievedChunk {
  chunk: KnowledgeChunkRecord;
  score: number;
  semanticScore: number;
  keywordScore: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VECTOR_FILE = path.join(DATA_DIR, 'knowledge-vectors.json');

let vectorCache: VectorStorePayload | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadVectorStore(): VectorStorePayload {
  if (vectorCache) return vectorCache;
  ensureDir();
  if (fs.existsSync(VECTOR_FILE)) {
    try {
      const raw = fs.readFileSync(VECTOR_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as VectorStorePayload;
      if (Array.isArray(parsed.chunks)) {
        vectorCache = parsed;
        return vectorCache;
      }
    } catch {
      // Rebuild cleanly if file is corrupted
    }
  }
  vectorCache = { updatedAt: new Date().toISOString(), chunks: [] };
  saveVectorStore(vectorCache);
  return vectorCache;
}

export function saveVectorStore(store: VectorStorePayload): VectorStorePayload {
  ensureDir();
  store.updatedAt = new Date().toISOString();
  vectorCache = store;
  const tmpFile = `${VECTOR_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf-8');
  fs.renameSync(tmpFile, VECTOR_FILE);
  return store;
}

/**
 * Splits text into clean overlapping semantic chunks respecting paragraph and sentence boundaries.
 */
export function chunkDocumentText(
  text: string,
  maxChars = 650,
  overlapChars = 110
): string[] {
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  // Split by paragraphs first, then fall back to sentences for oversized paragraphs
  const rawParagraphs = normalized.split(/\n\n+/);
  const units: string[] = [];

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      units.push(trimmed);
    } else {
      const sentences = trimmed.split(/(?<=[.!?።])\s+/);
      let buffer = '';
      for (const s of sentences) {
        if (!s.trim()) continue;
        if (s.length > maxChars) {
          if (buffer) {
            units.push(buffer.trim());
            buffer = '';
          }
          // Hard-slice very long contiguous lines
          for (let i = 0; i < s.length; i += maxChars - overlapChars) {
            units.push(s.slice(i, i + maxChars).trim());
          }
        } else if ((buffer + ' ' + s).trim().length > maxChars) {
          units.push(buffer.trim());
          buffer = s;
        } else {
          buffer = (buffer + ' ' + s).trim();
        }
      }
      if (buffer.trim()) units.push(buffer.trim());
    }
  }

  // Merge units into target-sized overlapping chunks
  const chunks: string[] = [];
  let current = '';

  for (const unit of units) {
    if (!current) {
      current = unit;
    } else if (current.length + unit.length + 2 <= maxChars) {
      current = `${current}\n\n${unit}`;
    } else {
      chunks.push(current.trim());
      const tail = current.slice(-overlapChars).trim();
      const spaceIdx = tail.indexOf(' ');
      const cleanOverlap = spaceIdx > 0 ? tail.slice(spaceIdx + 1) : tail;
      current = cleanOverlap && cleanOverlap.length + unit.length + 2 <= maxChars + overlapChars
        ? `${cleanOverlap}\n\n${unit}`
        : unit;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks;
}

/**
 * Extracts readable text from uploaded TXT, MD, CSV, JSON, PDF, or DOCX files.
 */
export async function extractTextFromUploadedFile(params: {
  fileName: string;
  mimeType?: string;
  base64Data: string;
}): Promise<{
  text: string;
  fileType: KnowledgeDocument['fileType'];
  fileSizeBytes: number;
}> {
  const cleanBase64 = params.base64Data.includes(',')
    ? params.base64Data.split(',').pop() || ''
    : params.base64Data;
  const buffer = Buffer.from(cleanBase64, 'base64');
  const fileSizeBytes = buffer.byteLength;
  const lowerName = params.fileName.toLowerCase();
  const mime = (params.mimeType || '').toLowerCase();

  if (lowerName.endsWith('.pdf') || mime === 'application/pdf') {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join('\n\n') : String(result.text ?? '');
    if (!text.trim()) {
      throw new Error('Could not extract readable text from this PDF. Please upload a text-based PDF or paste its text.');
    }
    return { text: text.trim(), fileType: 'PDF', fileSizeBytes };
  }

  if (
    lowerName.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value?.trim() ?? '';
    if (!text) {
      throw new Error('Could not extract readable text from this DOCX file.');
    }
    return { text, fileType: 'DOCX', fileSizeBytes };
  }

  if (lowerName.endsWith('.csv') || mime === 'text/csv') {
    return { text: buffer.toString('utf-8').trim(), fileType: 'CSV', fileSizeBytes };
  }

  if (lowerName.endsWith('.json') || mime === 'application/json') {
    const raw = buffer.toString('utf-8').trim();
    try {
      const parsed = JSON.parse(raw);
      return { text: JSON.stringify(parsed, null, 2), fileType: 'TXT', fileSizeBytes };
    } catch {
      return { text: raw, fileType: 'TXT', fileSizeBytes };
    }
  }

  // TXT, MD, LOG, etc.
  const text = buffer.toString('utf-8').trim();
  if (!text) {
    throw new Error('The uploaded file appears to be empty.');
  }
  return { text, fileType: 'TXT', fileSizeBytes };
}

/**
 * Chunks, vectors (via Gemini gemini-embedding-2 with local fallback), and persists a document.
 */
export async function indexDocumentVectors(
  doc: KnowledgeDocument,
  options?: { allowRemoteEmbedding?: boolean }
): Promise<{
  chunkCount: number;
  vectorDim: number;
  embeddingModel: string;
  chunks: KnowledgeChunkRecord[];
}> {
  const store = loadVectorStore();
  // Remove previous chunks for this docId
  store.chunks = store.chunks.filter((c) => c.docId !== doc.id);

  const rawChunks = chunkDocumentText(doc.content);
  const { vectors, model, dims } = await embedTexts(
    rawChunks.map((t) => `${doc.title} (${doc.category}, ${doc.department}): ${t}`),
    options?.allowRemoteEmbedding ?? true
  );

  const now = new Date().toISOString();
  const records: KnowledgeChunkRecord[] = rawChunks.map((text, idx) => ({
    id: `chk-${doc.id}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
    docId: doc.id,
    docTitle: doc.title,
    version: doc.version,
    category: doc.category,
    department: doc.department,
    accessLevel: doc.accessLevel,
    chunkIndex: idx,
    text,
    tokenEstimate: Math.max(1, Math.ceil(text.length / 4)),
    embedding: vectors[idx] ?? buildLocalEmbedding(text),
    embeddingModel: vectors[idx] ? model : 'local-tfidf-256',
    vectorDim: vectors[idx]?.length ?? dims,
    createdAt: now,
  }));

  store.chunks.push(...records);
  saveVectorStore(store);

  return {
    chunkCount: records.length,
    vectorDim: records[0]?.vectorDim ?? dims,
    embeddingModel: records[0]?.embeddingModel ?? model,
    chunks: records,
  };
}

export function removeDocumentVectors(docId: string): number {
  const store = loadVectorStore();
  const before = store.chunks.length;
  store.chunks = store.chunks.filter((c) => c.docId !== docId);
  saveVectorStore(store);
  return before - store.chunks.length;
}

/**
 * Ensures any seeded/existing documents in db.documents have chunks and vectors on disk.
 * Uses local vectors for instant cold-start indexing without blocking startup on network calls.
 */
export async function ensureAllDocumentsIndexed(db: PlatformSnapshot): Promise<boolean> {
  const store = loadVectorStore();
  const indexedDocIds = new Set(store.chunks.map((c) => c.docId));
  let changed = false;

  for (const doc of db.documents) {
    if (!indexedDocIds.has(doc.id)) {
      const result = await indexDocumentVectors(doc, { allowRemoteEmbedding: false });
      doc.chunkCount = result.chunkCount;
      doc.vectorDim = result.vectorDim;
      doc.embeddingModel = result.embeddingModel;
      doc.indexedAt = new Date().toISOString();
      changed = true;
    } else if (!doc.vectorDim || !doc.embeddingModel) {
      const sample = store.chunks.find((c) => c.docId === doc.id);
      if (sample) {
        doc.chunkCount = store.chunks.filter((c) => c.docId === doc.id).length;
        doc.vectorDim = sample.vectorDim;
        doc.embeddingModel = sample.embeddingModel;
        doc.indexedAt = doc.indexedAt ?? sample.createdAt;
        changed = true;
      }
    }
  }

  return changed;
}

export async function reindexAllDocuments(db: PlatformSnapshot): Promise<{
  totalDocs: number;
  totalChunks: number;
  embeddingModel: string;
  vectorDim: number;
}> {
  let totalChunks = 0;
  let lastModel = 'local-tfidf-256';
  let lastDim = 256;

  for (const doc of db.documents) {
    const result = await indexDocumentVectors(doc, { allowRemoteEmbedding: true });
    doc.chunkCount = result.chunkCount;
    doc.vectorDim = result.vectorDim;
    doc.embeddingModel = result.embeddingModel;
    doc.indexedAt = new Date().toISOString();
    totalChunks += result.chunkCount;
    lastModel = result.embeddingModel;
    lastDim = result.vectorDim;
  }

  return {
    totalDocs: db.documents.length,
    totalChunks,
    embeddingModel: lastModel,
    vectorDim: lastDim,
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const RAG_STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out',
  'what', 'when', 'who', 'how', 'why', 'with', 'from', 'that', 'this', 'have', 'has', 'had', 'about',
  'into', 'your', 'does', 'did', 'tell', 'please', 'show', 'give', 'list', 'explain', 'summarize',
  'summary', 'detail', 'details', 'info', 'information', 'portal', 'document', 'documents', 'doc',
  'docs', 'uploaded', 'upload', 'rag', 'knowledge', 'base', 'file', 'files', 'policy', 'policies',
  'say', 'says', 'said', 'rule', 'rules', 'there', 'their', 'they', 'them', 'would', 'could', 'should',
  'which', 'where', 'much', 'many', 'been', 'being', 'some', 'any', 'more', 'also', 'mean', 'means',
  'according', 'based', 'know', 'need', 'want', 'find', 'using', 'used', 'refer', 'referring', 'content',
  'contents', 'question', 'answer', 'current', 'currently', 'latest', 'status', 'overview', 'report',
]);

export function isKnowledgeInventoryQuery(query: string): boolean {
  return /\b(what|which|list|show|all|available|uploaded|indexed)\b.*\b(doc|docs|document|documents|rag|file|files|knowledge\s*base|manual|manuals|sop|sops|directive|directives|playbook)\b|\bknowledge\s*base\b|\brag\s*(docs|documents|files|contents|store)\b/i.test(query);
}

function extractSearchTerms(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9\u1200-\u137f]+/)
        .filter((t) => t.length >= 2 && !RAG_STOP_WORDS.has(t))
    )
  );
}

function extractCodeTokens(query: string): string[] {
  const matches = query.match(/\b[A-Za-z]{2,}(?:[/-][A-Za-z0-9]{1,}){1,4}\b/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase())));
}

function computeKeywordScore(
  query: string,
  chunk: KnowledgeChunkRecord,
  terms: string[],
  codeTokens: string[],
  idfMap: Map<string, number>
): number {
  if (!terms.length && !codeTokens.length) return 0;

  const qLower = query.toLowerCase().trim();
  const titleLower = chunk.docTitle.toLowerCase();
  const metaLower = `${chunk.docId} ${chunk.version} ${chunk.category} ${chunk.department}`.toLowerCase();
  const hay = `${titleLower} ${metaLower} ${chunk.text.toLowerCase()}`;

  let weightedHits = 0;
  let totalWeight = 0;

  for (const term of terms) {
    const idf = idfMap.get(term) ?? 1;
    totalWeight += idf;
    // Match word boundary when short to avoid false substring hits
    const matched = term.length <= 3
      ? new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(hay)
      : hay.includes(term);

    if (matched) {
      weightedHits += idf;
      if (titleLower.includes(term) || metaLower.includes(term)) {
        weightedHits += idf * 0.7;
      }
    }
  }

  // Strong boost for exact regulatory codes / document IDs (e.g., FXD/02/2026, AML/14/2025, doc-2)
  for (const code of codeTokens) {
    totalWeight += 2.5;
    if (hay.includes(code)) {
      weightedHits += 4.0;
    } else {
      const stripped = code.replace(/^(nbe|ab)\//, '');
      if (stripped.length >= 4 && hay.includes(stripped)) {
        weightedHits += 3.5;
      }
    }
  }

  // Phrase match bonus for multi-word queries
  if (terms.length >= 2 && qLower.length >= 8 && hay.includes(qLower)) {
    weightedHits += 2.0;
  }

  if (totalWeight <= 0) return 0;
  return Math.min(1, weightedHits / totalWeight);
}

export async function searchKnowledgeChunks(
  db: PlatformSnapshot,
  query: string,
  userRole: string,
  topK = 6
): Promise<RetrievedChunk[]> {
  await ensureAllDocumentsIndexed(db);
  const store = loadVectorStore();

  const canReadConfidential =
    userRole === 'Executive (CEO Office)' ||
    userRole === 'Risk & Compliance Officer' ||
    userRole === 'Platform Administrator';

  const activeDocIds = new Set(
    db.documents
      .filter((d) => canReadConfidential || d.accessLevel !== 'Confidential')
      .map((d) => d.id)
  );

  const authorizedChunks = store.chunks.filter(
    (c) => activeDocIds.has(c.docId) && (canReadConfidential || c.accessLevel !== 'Confidential')
  );

  if (!authorizedChunks.length) return [];

  // Inventory query ("what documents are uploaded?", "list RAG files"): return one chunk per authorized doc.
  if (isKnowledgeInventoryQuery(query)) {
    const seen = new Set<string>();
    const results: RetrievedChunk[] = [];
    for (const chunk of authorizedChunks) {
      if (seen.has(chunk.docId)) continue;
      seen.add(chunk.docId);
      results.push({ chunk, score: 1, semanticScore: 1, keywordScore: 1 });
      if (results.length >= Math.max(topK, activeDocIds.size)) break;
    }
    return results;
  }

  const hasRemoteChunks = authorizedChunks.some((c) => c.embeddingModel === 'gemini-embedding-2');
  const localQueryVec = buildLocalEmbedding(query);
  let remoteQueryVec: number[] | null = null;

  if (hasRemoteChunks) {
    const res = await embedTexts([query], true);
    if (res.model === 'gemini-embedding-2' && res.vectors[0]?.length) {
      remoteQueryVec = res.vectors[0];
    }
  }

  const terms = extractSearchTerms(query);
  const codeTokens = extractCodeTokens(query);

  // Compute IDF across authorized chunks so distinctive terms (collateral, jpy, shell) outweigh generic terms (2026)
  const docCount = authorizedChunks.length;
  const idfMap = new Map<string, number>();
  for (const term of terms) {
    let df = 0;
    for (const c of authorizedChunks) {
      const text = `${c.docId} ${c.docTitle} ${c.category} ${c.department} ${c.text}`.toLowerCase();
      if (text.includes(term)) df += 1;
    }
    idfMap.set(term, Math.log((docCount + 1) / (df + 0.5)) + 0.5);
  }

  const scored: RetrievedChunk[] = authorizedChunks.map((chunk) => {
    let semanticScore = 0;
    if (chunk.embeddingModel === 'gemini-embedding-2' && remoteQueryVec && remoteQueryVec.length === chunk.embedding.length) {
      semanticScore = Math.max(0, cosineSimilarity(remoteQueryVec, chunk.embedding));
    } else if (chunk.embeddingModel === 'local-tfidf-256' && localQueryVec.length === chunk.embedding.length) {
      semanticScore = Math.max(0, cosineSimilarity(localQueryVec, chunk.embedding));
    }
    const keywordScore = computeKeywordScore(query, chunk, terms, codeTokens, idfMap);
    const combined = semanticScore * 0.4 + keywordScore * 0.6;
    return {
      chunk,
      score: Number(combined.toFixed(4)),
      semanticScore: Number(semanticScore.toFixed(4)),
      keywordScore: Number(keywordScore.toFixed(4)),
    };
  });

  // Require meaningful relevance so unrelated questions abstain cleanly
  return scored
    .filter((item) => item.keywordScore >= 0.14 || item.semanticScore >= 0.36)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function getDocumentChunkSummaries(docId: string) {
  const store = loadVectorStore();
  return store.chunks
    .filter((c) => c.docId === docId)
    .sort((a, b) => a.chunkIndex - b.chunkIndex)
    .map((c) => ({
      id: c.id,
      chunkIndex: c.chunkIndex,
      text: c.text,
      tokenEstimate: c.tokenEstimate,
      embeddingModel: c.embeddingModel,
      vectorDim: c.vectorDim,
      vectorPreview: c.embedding.slice(0, 6),
      createdAt: c.createdAt,
    }));
}

export function getVectorStoreStats(db: PlatformSnapshot) {
  const store = loadVectorStore();
  const activeDocIds = new Set(db.documents.map((d) => d.id));
  const chunks = store.chunks.filter((c) => activeDocIds.has(c.docId));
  const geminiVectorCount = chunks.filter((c) => c.embeddingModel === 'gemini-embedding-2').length;
  const localVectorCount = chunks.filter((c) => c.embeddingModel !== 'gemini-embedding-2').length;
  const dims = Array.from(new Set(chunks.map((c) => c.vectorDim)));

  return {
    totalDocs: db.documents.length,
    totalChunks: chunks.length,
    totalVectors: chunks.length,
    geminiVectorCount,
    localVectorCount,
    dimensions: dims,
    storagePath: 'data/knowledge-vectors.json',
    updatedAt: store.updatedAt,
  };
}
