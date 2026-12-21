import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AuditChainStatus, AuditLogEntry, PlatformSnapshot } from '../src/types/banking.ts';
import { buildSeedData } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'agentic-bank-db.json');
const GENESIS_HASH = 'GENESIS_0000000000000000';

let memoryCache: PlatformSnapshot | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function computeAuditHash(prevHash: string, entry: Omit<AuditLogEntry, 'hash' | 'prevHash'>): string {
  const payload = JSON.stringify({
    prevHash,
    id: entry.id,
    timestamp: entry.timestamp,
    actor: entry.actor,
    role: entry.role,
    action: entry.action,
    domain: entry.domain,
    target: entry.target,
    outcome: entry.outcome,
    detail: entry.detail,
  });
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 24);
}

export function loadDb(): PlatformSnapshot {
  if (memoryCache) return memoryCache;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      memoryCache = JSON.parse(raw) as PlatformSnapshot;
      return memoryCache;
    } catch {
      // Fallback to fresh seed if file corrupted
    }
  }
  const seed = buildSeedData();
  saveDb(seed);
  return seed;
}

export function saveDb(next: PlatformSnapshot): PlatformSnapshot {
  ensureDir();
  memoryCache = next;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
  return next;
}

export function appendAudit(
  db: PlatformSnapshot,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'prevHash' | 'hash'>
) {
  const now = new Date();
  const timestamp = now.toISOString().replace('T', ' ').slice(0, 19);
  const id = `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  const prevHash = db.auditLogs[0]?.hash ?? GENESIS_HASH;
  const baseEntry = { id, timestamp, ...entry };
  const hash = computeAuditHash(prevHash, baseEntry);

  db.auditLogs.unshift({
    ...baseEntry,
    prevHash,
    hash,
  });
  if (db.auditLogs.length > 200) {
    db.auditLogs = db.auditLogs.slice(0, 200);
  }
}

export function verifyAuditChain(auditLogs: AuditLogEntry[]): AuditChainStatus {
  // auditLogs are stored newest-first; walk oldest-first for hash chain checks
  const chronological = [...auditLogs].reverse();
  let checkedCount = 0;
  let legacyCount = 0;
  let lastVerifiedHash = GENESIS_HASH;

  for (const entry of chronological) {
    if (!entry.hash || !entry.prevHash) {
      legacyCount += 1;
      continue;
    }
    if (checkedCount > 0 && entry.prevHash !== lastVerifiedHash) {
      return {
        valid: false,
        checkedCount,
        legacyCount,
        brokenAtId: entry.id,
        headHash: lastVerifiedHash,
      };
    }
    const recomputed = computeAuditHash(entry.prevHash, {
      id: entry.id,
      timestamp: entry.timestamp,
      executionId: entry.executionId,
      actor: entry.actor,
      role: entry.role,
      action: entry.action,
      domain: entry.domain,
      target: entry.target,
      outcome: entry.outcome,
      detail: entry.detail,
    });
    if (recomputed !== entry.hash) {
      return {
        valid: false,
        checkedCount,
        legacyCount,
        brokenAtId: entry.id,
        headHash: lastVerifiedHash,
      };
    }
    lastVerifiedHash = entry.hash;
    checkedCount += 1;
  }

  return {
    valid: true,
    checkedCount,
    legacyCount,
    headHash: lastVerifiedHash,
  };
}

export function generateExecutionId(): string {
  return `EXEC-${Math.floor(10000 + Math.random() * 89999)}`;
}

export function retrieveRelevantDocs(db: PlatformSnapshot, query: string, userRole: string, maxResults = 3) {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const canReadConfidential =
    userRole === 'Executive (CEO Office)' ||
    userRole === 'Risk & Compliance Officer' ||
    userRole === 'Platform Administrator';

  return db.documents
    .filter((doc) => canReadConfidential || doc.accessLevel !== 'Confidential')
    .map((doc) => {
      const haystack = `${doc.title} ${doc.category} ${doc.department} ${doc.content}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (haystack.includes(term)) score += 1;
        if (doc.title.toLowerCase().includes(term)) score += 2;
      }
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map((item) => item.doc);
}
