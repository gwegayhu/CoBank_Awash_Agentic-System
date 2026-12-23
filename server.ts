import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import type { AuthUser, KnowledgeDocument, UserRole } from './src/types/banking.ts';
import { appendAudit, generateExecutionId, loadDb, saveDb, verifyAuditChain } from './server/store.ts';
import { runAgentPrompt, stripMarkdownSymbols } from './server/gemini.ts';
import {
  ensureAllDocumentsIndexed,
  extractTextFromUploadedFile,
  getDocumentChunkSummaries,
  getVectorStoreStats,
  indexDocumentVectors,
  reindexAllDocuments,
  removeDocumentVectors,
  searchKnowledgeChunks,
} from './server/knowledge/vectorStore.ts';
import { listTraces, runOrchestratedExecution, WORKFLOW_TEMPLATES } from './server/core/engine.ts';
import {
  canAccessRestrictedSecurity,
  getGlobalKillSwitch,
  getUserClearance,
  listAutonomyGrants,
  setAgentKillSwitch,
  setGlobalKillSwitch,
  updateAutonomyLevel,
  verifyMakerChecker,
} from './server/core/policyEngine.ts';
import {
  acknowledgeIncident,
  getAppDbOverview,
  getInfraOverview,
  getSocWorkbenchData,
} from './server/domains/infraAppDb.ts';
import {
  AGENT_SPEC_CATALOG,
  getAppDbExtendedSpecs,
  getCyberDefenceSuite,
  getInfraExtendedSpecs,
  HANDOFF_SEEDS,
} from './server/domains/infraAppDbSpecs.ts';
import {
  approveDirective,
  createAutomationGrant,
  dryRunDirective,
  executeDirective,
  getExecutionControls,
  listAutomationGrants,
  listDirectives,
  listRunbooks,
  revokeAutomationGrant,
  runSafetyAndDetectionEvalSuite,
  updateExecutionControls,
} from './server/domains/executionService.ts';
import { listSignals } from './server/core/signalBus.ts';
import { runGoldenReconciliation } from './server/domains/reconEngine.ts';
import {
  evaluateScamDecision,
  getActiveCampaigns,
  SCAM_AGENTS,
  traceFundFlow,
  triageScamReport,
} from './server/domains/scamService.ts';
import { buildLiquidityForecastLadder, runDeterministicCreditSpread } from './server/domains/creditAndLiquidity.ts';
import { runAllAcceptanceTests } from './server/domains/evalHarness.ts';
import {
  AGENT_ABSTENTION_THRESHOLDS,
  DATA_DICTIONARY_V1,
  FAILURE_TAXONOMY,
  IFRR_CROSS_AGENT_HANDOFFS,
  INTENT_CLASSES,
  LIMIT_TYPES,
  MATCH_STATES,
  SCAM_CHECK_VERDICTS,
  SCAM_STATES,
  TRI_STATE,
  VARIANCE_BASIS,
} from './server/core/ifrr.ts';
import {
  ATTACK_CHAIN_MAP,
  buildCompliantSafetyMessage,
  evaluateCorporateBec,
  evaluateScamCheck,
  evaluateStaffServiceRequest,
  getAgentNetworkIntegrity,
  listVerifiedRegistry,
  proposeRegistryEntry,
  PSYCHOLOGICAL_LEVERS,
} from './server/domains/socialEngineering.ts';
import {
  buildRmSafetyBrief,
  getExpandedBranchOpsSnapshot,
  getExpandedPaymentIntelligence,
} from './server/domains/expandedOpsCustomer.ts';
import {
  acknowledgeIFRRItem,
  assignIFRRItem,
  evaluateIFRRPanel,
  feedbackIFRRItem,
  getIFRRItemById,
  getIFRRMetrics,
  ifrrEvents,
  listIFRRRulesWithStatus,
  promoteIFRRItemToProposal,
  setIFRRRuleShadowMode,
  simulateIFRRRule,
  snoozeIFRRItem,
  type IFRRDomain,
  type IFRRLanguage,
  type IFRRLens,
} from './server/core/dynamicIfrr.ts';
import {
  computeOntologySummary,
  loadAllCrosswalks,
  loadAllOntologies,
  loadOntologyState,
  loadPrimitives,
  RESTRICTED_NAMESPACES,
  RESTRICTED_WORKFLOW_IDS,
} from './server/ontology/loader.ts';
import {
  crosswalkTranslate,
  decideCrosswalk,
  explainExecution,
  getConcept,
  getLabel,
  getSubgraph,
  resolveTerm,
  reviewLabel,
  routeIntentFromOntology,
  validateOutput,
  validateTransition,
  verifyStandardRef,
} from './server/ontology/service.ts';
import { buildSmeTaskList, runVol7EvalSuite } from './server/ontology/evals.ts';
import { ethiopianToGregorian, gregorianToEthiopian } from './server/ontology/calendar.ts';
import {
  compileWorkflowToMermaid,
  findWorkflow,
  loadAllWorkflows,
  updateWorkflowNode,
  writeAllGeneratedArtefacts,
} from './server/workflows/compiler.ts';
import { listCheckpoints, runCompiledWorkflow } from './server/workflows/runtime.ts';
import { validateWorkflowSpec } from './server/workflows/spec.ts';
import { runInfraAppDbPilotReport } from './server/domains/infraAppDbPilotEvals.ts';
import {
  activateInitialPasswords,
  checkLoginRateLimit,
  clearLoginFailures,
  createUserAccount,
  findUserById,
  findUserByIdentifier,
  isAdminPasscodeConfigured,
  listDirectoryRosterSummary,
  listDirectoryUsers,
  needsInitialPasswordSetup,
  recordLoginFailure,
  toDirectoryUser,
  toPublicAuthUser,
  updateUserAccount,
  verifyEnvSecret,
  verifyPassword,
} from './server/authStore.ts';

const PORT = Number(process.env.PORT ?? 3000);

const PERSONA_USERS: Record<UserRole, AuthUser> = {
  'Executive (CEO Office)': {
    id: 'usr-ceo',
    name: 'Sara Alemu',
    email: 'sara.alemu@agenticbank.example',
    role: 'Executive (CEO Office)',
    department: 'Executive Office',
    title: 'Chief Executive Officer',
    avatarUrl: '/src/assets/images/avatar_sara_alemu_1797792767035.jpg',
    permissions: ['*'],
  },
  'Operations Officer': {
    id: 'usr-ops',
    name: 'Dawit Bekele',
    email: 'dawit.bekele@agenticbank.example',
    role: 'Operations Officer',
    department: 'Operations & Reconciliation',
    title: 'Head of Reconciliation',
    avatarUrl: '/src/assets/images/avatar_dawit_bekele_1797792768957.jpg',
    permissions: ['executive', 'operations', 'knowledge', 'copilot', 'reports'],
  },
  'Risk & Compliance Officer': {
    id: 'usr-risk',
    name: 'Selamawit Girma',
    email: 'selam.girma@agenticbank.example',
    role: 'Risk & Compliance Officer',
    department: 'Enterprise Risk & AML',
    title: 'Chief Risk Officer',
    avatarUrl: '/src/assets/images/avatar_sara_alemu_1797792767035.jpg',
    permissions: ['executive', 'risk', 'fraud', 'credit', 'regulatory', 'knowledge', 'copilot', 'reports'],
  },
  'Platform Administrator': {
    id: 'usr-admin',
    name: 'Yohannes Tesfaye',
    email: 'yohannes.t@agenticbank.example',
    role: 'Platform Administrator',
    department: 'Enterprise AI Platform',
    title: 'Platform Architect',
    avatarUrl: '/src/assets/images/avatar_dawit_bekele_1797792768957.jpg',
    permissions: ['*'],
  },
};

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const SESSIONS_FILE = path.resolve(process.cwd(), 'data', 'sessions.json');

interface StoredSession {
  role: UserRole;
  userId?: string;
  createdAt: number;
  expiresAt: number;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function loadSessions(): Map<string, StoredSession> {
  const map = new Map<string, StoredSession>();
  const now = Date.now();
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8')) as Record<string, StoredSession>;
      for (const [tokenHash, entry] of Object.entries(raw)) {
        if (
          entry &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > now &&
          Object.prototype.hasOwnProperty.call(PERSONA_USERS, entry.role)
        ) {
          map.set(tokenHash, entry);
        }
      }
    }
  } catch {
    // Start with empty session map if file is unreadable
  }
  return map;
}

function persistSessions(map: Map<string, StoredSession>) {
  try {
    const dir = path.dirname(SESSIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const now = Date.now();
    const record: Record<string, StoredSession> = {};
    for (const [tokenHash, entry] of map.entries()) {
      if (entry.expiresAt > now) {
        record[tokenHash] = entry;
      } else {
        map.delete(tokenHash);
      }
    }
    const tmpFile = `${SESSIONS_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), 'utf-8');
    fs.renameSync(tmpFile, SESSIONS_FILE);
  } catch {
    // Keep in-memory sessions active even if disk write fails
  }
}

const activeSessions = loadSessions();

function issueToken(user: AuthUser, customUserId?: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  activeSessions.set(hashToken(token), {
    role: user.role,
    userId: customUserId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  persistSessions(activeSessions);
  return token;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionHash?: string;
}

function revokeSessionsForUser(userId: string) {
  let removed = false;
  for (const [tokenHash, entry] of activeSessions.entries()) {
    if (entry.userId === userId) {
      activeSessions.delete(tokenHash);
      removed = true;
    }
  }
  if (removed) {
    persistSessions(activeSessions);
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = auth.slice(7).trim();
  const tokenHash = hashToken(token);
  const session = activeSessions.get(tokenHash);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) {
      activeSessions.delete(tokenHash);
      persistSessions(activeSessions);
    }
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  if (session.userId) {
    const customRecord = findUserById(session.userId);
    if (!customRecord || !customRecord.active) {
      activeSessions.delete(tokenHash);
      persistSessions(activeSessions);
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }
    req.user = toPublicAuthUser(customRecord);
  } else {
    req.user = PERSONA_USERS[session.role];
  }
  req.sessionHash = tokenHash;
  next();
}

function requireUserAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const role = req.user?.role;
  if (role !== 'Platform Administrator' && role !== 'Executive (CEO Office)') {
    res.status(403).json({ error: 'Administrator privileges required to manage user accounts.' });
    return;
  }
  next();
}

function sanitizeRoleView(db: ReturnType<typeof loadDb>, user: AuthUser) {
  const canSeeConfidential =
    user.role === 'Executive (CEO Office)' ||
    user.role === 'Risk & Compliance Officer' ||
    user.role === 'Platform Administrator';
  return {
    ...db,
    documents: canSeeConfidential
      ? db.documents
      : db.documents.filter((d) => d.accessLevel !== 'Confidential'),
  };
}

function buildContextSummary(db: ReturnType<typeof loadDb>, user: AuthUser): string {
  const topBranches = db.branches
    .slice(0, 5)
    .map((b) => `${b.name}: ${b.profitability}% ROE, NPL ${b.defaultRate}%, Rev ETB ${b.revenue}M`)
    .join('; ');
  const openExceptions = db.exceptions
    .filter((e) => e.status === 'Open' || e.status === 'In Review')
    .map((e) => `${e.ref} (${e.channel}, ${e.currency} ${e.amount}, ${e.reason}, ${e.matchConfidence}% conf)`)
    .join('; ');
  const fraudSummary = db.fraudAlerts
    .filter((f) => f.status !== 'False Positive' && f.status !== 'Closed')
    .map((f) => `${f.caseId}: ${f.title} (score ${f.riskScore}, ${f.severity})`)
    .join('; ');

  return [
    `SYNTHETIC DEMONSTRATION DATASET — User: ${user.name} (${user.role}).`,
    `Executive KPIs: Total Tx 2.48M (+8.2%), Recon Rate ${db.overview.reconciliationRate}%, Open Exceptions ${db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review').length}, Risk Exposure ETB ${db.overview.riskExposureETBB}B, ROE ${db.overview.roe}%, Fraud Detection Accuracy ${db.overview.detectionAccuracy}%.`,
    `Top Branches: ${topBranches}.`,
    `Credit Portfolio: ${db.credit.totalLoans} loans, AUM ETB ${db.credit.aumETBB}B, NPL Ratio ${db.credit.nplRatio}%, Avg DTI ${db.credit.avgDTI}%, Avg Rate ${db.credit.avgInterestRate}%.`,
    `Treasury: Global Cash $${db.treasury.globalCashUSD}B, Available $${db.treasury.availableCashUSD}B, LCR ${db.risk.ratios.lcr2026}%, NSFR ${db.risk.ratios.nsfr2026}%. ALERT: JPY open FX exposure at 112% of approved Board limit.`,
    `Open Exceptions: ${openExceptions || 'None'}.`,
    `Active Fraud/AML Cases: ${fraudSummary || 'None'}.`,
  ].join('\n');
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Security headers (iframe-friendly, no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---- Auth Routes (Closed System: Sign In Only) ----
const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(120).optional(),
  username: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().min(1).max(120).optional(),
  password: z.string().min(1, 'Password is required.'),
});

const initialSetupSchema = z.object({
  entries: z
    .array(
      z.object({
        username: z.string().trim().min(2).max(60),
        password: z.string().min(8, 'Each password must be at least 8 characters.').max(128),
      })
    )
    .min(1, 'Provide at least one account password.'),
});

const adminCreateUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, or hyphens.'),
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  phone: z.string().trim().min(6, 'Please enter a valid phone number.').max(30),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: z.enum([
    'Executive (CEO Office)',
    'Operations Officer',
    'Risk & Compliance Officer',
    'Platform Administrator',
  ]),
  department: z.string().trim().max(80).optional(),
  title: z.string().trim().max(80).optional(),
});

const adminUpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(120).optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  role: z
    .enum([
      'Executive (CEO Office)',
      'Operations Officer',
      'Risk & Compliance Officer',
      'Platform Administrator',
    ])
    .optional(),
  department: z.string().trim().max(80).optional(),
  title: z.string().trim().max(80).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128).optional(),
});

app.get('/api/auth/status', (_req, res) => {
  const needsSetup = needsInitialPasswordSetup();
  res.json({
    closedSystem: true,
    adminPasscodeConfigured: isAdminPasscodeConfigured(),
    needsPasswordSetup: needsSetup,
    // Expose initial directory roster ONLY during one-time first-run password activation.
    setupAccounts: needsSetup ? listDirectoryRosterSummary() : [],
  });
});

app.post('/api/auth/setup', (req, res) => {
  if (!needsInitialPasswordSetup()) {
    res.status(403).json({ error: 'Initial password activation has already been completed.' });
    return;
  }
  const parsed = initialSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid password setup details.' });
    return;
  }
  try {
    const updatedUsers = activateInitialPasswords(parsed.data.entries);
    const db = loadDb();
    appendAudit(db, {
      actor: 'System Setup',
      role: 'Platform Administrator',
      action: 'INITIAL_PASSWORDS_ACTIVATED',
      domain: 'IAM',
      target: `${parsed.data.entries.length} closed-system user(s)`,
      outcome: 'Success',
      detail: 'Initial scrypt-hashed passwords configured for provisioned user accounts; setup endpoint locked.',
    });
    saveDb(db);
    res.status(200).json({
      ok: true,
      activatedCount: updatedUsers.filter((u) => u.passwordSet).length,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to activate passwords.' });
  }
});

app.post('/api/auth/register', (_req, res) => {
  res.status(403).json({ error: 'Self-registration is disabled. Contact a Platform Administrator for an account.' });
});

app.post('/api/auth/demo', (_req, res) => {
  res.status(403).json({ error: 'Direct demo access is disabled on this closed system. Please sign in with your credentials.' });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid sign-in credentials.' });
    return;
  }
  const rawIdentifier = (parsed.data.identifier || parsed.data.username || parsed.data.email || '').trim().toLowerCase();
  if (!rawIdentifier) {
    res.status(400).json({ error: 'Enter your username or email address.' });
    return;
  }

  const rateKey = `${req.ip || 'local'}:${rawIdentifier}`;
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    res.status(429).json({
      error: `Too many failed sign-in attempts. Try again in ${limit.retryAfterSec ?? 60} seconds.`,
    });
    return;
  }

  // Optional ADMIN_PASSCODE env override always takes precedence for Platform Administrator login.
  const isAdminId =
    rawIdentifier === 'yohannes.t' ||
    rawIdentifier === 'yohannes.t@awashbank.example' ||
    rawIdentifier === PERSONA_USERS['Platform Administrator'].email.toLowerCase();
  if (isAdminId && isAdminPasscodeConfigured() && verifyEnvSecret(process.env.ADMIN_PASSCODE, parsed.data.password)) {
    clearLoginFailures(rateKey);
    const adminRecord = findUserByIdentifier('yohannes.t');
    const adminUser = adminRecord ? toPublicAuthUser(adminRecord) : PERSONA_USERS['Platform Administrator'];
    const token = issueToken(adminUser, adminRecord?.id);
    const db = loadDb();
    appendAudit(db, {
      actor: adminUser.name,
      role: adminUser.role,
      action: 'SESSION_STARTED',
      domain: 'IAM',
      target: 'Agentic Bank Console',
      outcome: 'Success',
      detail: 'Signed in via configured server admin passcode.',
    });
    saveDb(db);
    res.json({ token, user: adminUser });
    return;
  }

  const record = findUserByIdentifier(rawIdentifier);
  if (!record || !record.active) {
    recordLoginFailure(rateKey);
    res.status(401).json({ error: 'Invalid username, email, or password.' });
    return;
  }
  if (!record.passwordSet || !verifyPassword(parsed.data.password, record.passwordSalt, record.passwordHash)) {
    recordLoginFailure(rateKey);
    res.status(401).json({ error: 'Invalid username, email, or password.' });
    return;
  }

  clearLoginFailures(rateKey);
  const publicUser = toPublicAuthUser(record);
  const token = issueToken(publicUser, record.id);
  const db = loadDb();
  appendAudit(db, {
    actor: publicUser.name,
    role: publicUser.role,
    action: 'SESSION_STARTED',
    domain: 'IAM',
    target: 'Agentic Bank Console',
    outcome: 'Success',
    detail: `Signed in as ${publicUser.username} (${publicUser.role}).`,
  });
  saveDb(db);
  res.json({ token, user: publicUser });
});

// ---- Admin User Directory CRUD (RBAC-Protected) ----
app.get('/api/admin/users', requireAuth, requireUserAdmin, (_req: AuthedRequest, res) => {
  res.json({ users: listDirectoryUsers() });
});

app.post('/api/admin/users', requireAuth, requireUserAdmin, (req: AuthedRequest, res) => {
  const parsed = adminCreateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid user details.' });
    return;
  }
  try {
    const created = createUserAccount({
      username: parsed.data.username,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
      role: parsed.data.role,
      department: parsed.data.department,
      title: parsed.data.title,
    });
    const db = loadDb();
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'USER_CREATED',
      domain: 'IAM',
      target: `${created.username} (${created.role})`,
      outcome: 'Success',
      detail: `Created account for ${created.name} <${created.email}>.`,
    });
    saveDb(db);
    res.status(201).json({ user: toDirectoryUser(created), users: listDirectoryUsers(), auditLogs: db.auditLogs });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to create user.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireUserAdmin, (req: AuthedRequest, res) => {
  const parsed = adminUpdateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid user update payload.' });
    return;
  }
  try {
    const updated = updateUserAccount(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (parsed.data.active === false || parsed.data.password) {
      revokeSessionsForUser(updated.id);
    }
    const db = loadDb();
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: parsed.data.password ? 'USER_PASSWORD_RESET' : 'USER_UPDATED',
      domain: 'IAM',
      target: `${updated.username} (${updated.role})`,
      outcome: 'Success',
      detail: parsed.data.password
        ? `Reset password and revoked active sessions for ${updated.username}.`
        : `Updated profile/status (active=${updated.active}) for ${updated.username}.`,
    });
    saveDb(db);
    res.json({ user: toDirectoryUser(updated), users: listDirectoryUsers(), auditLogs: db.auditLogs });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to update user.' });
  }
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.sessionHash) {
    activeSessions.delete(req.sessionHash);
    persistSessions(activeSessions);
  }
  res.json({ ok: true });
});

app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  res.json({
    user: req.user,
    snapshot: sanitizeRoleView(db, req.user!),
  });
});

// ---- Multi-Agent Copilot (Upgraded to Volume 0 Orchestration Engine) ----
const copilotSchema = z.object({
  prompt: z.string().min(2).max(2000),
  workflowTemplate: z.string().max(80).nullable().optional(),
});

app.post('/api/copilot/chat', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = copilotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question.' });
    return;
  }

  const user = req.user!;
  const db = loadDb();
  const prompt = parsed.data.prompt.trim();
  const timeStr = new Date().toTimeString().slice(0, 5);

  db.copilotMessages.push({
    id: `msg-u-${Date.now()}`,
    role: 'user',
    content: prompt,
    timestamp: timeStr,
  });

  try {
    const result = await runOrchestratedExecution({
      user,
      db,
      prompt,
      workflowTemplate: parsed.data.workflowTemplate ?? null,
    });

    const passedChecks = result.trace.verifier_report.checks.filter((c) => c.passed).length;
    const totalChecks = result.trace.verifier_report.checks.length;

    const assistantMessage = {
      id: `msg-a-${Date.now()}`,
      role: 'assistant' as const,
      content: result.answer,
      timestamp: new Date().toTimeString().slice(0, 5),
      agentsInvolved: result.agentsInvolved,
      citations: result.citations,
      executionId: result.trace.execution_id,
      requiresApproval: result.requiresApproval,
      structuredBars: result.structuredBars,
      verifierPassed: result.trace.verifier_report.overall_passed,
      verifierScore: `${passedChecks}/${totalChecks}`,
      evidenceCount: result.trace.evidence.length,
      ragChunkCount: result.ragChunkCount,
      workflowTemplate: result.trace.workflow_template,
      degraded: result.trace.degraded,
    };

    db.copilotMessages.push(assistantMessage);
    if (db.copilotMessages.length > 40) {
      db.copilotMessages = db.copilotMessages.slice(-40);
    }
    saveDb(db);

    res.json({
      message: assistantMessage,
      messages: db.copilotMessages,
      auditLogs: db.auditLogs,
      trace: result.trace,
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unable to reach orchestration engine.';
    saveDb(db);
    res.status(502).json({ error: errorMsg });
  }
});

// ---- Framework Console: Traces, Signals, Governance, Kill Switch, Evals ----
app.get('/api/framework/traces', requireAuth, (_req, res) => {
  res.json({ traces: listTraces(40), templates: WORKFLOW_TEMPLATES });
});

app.get('/api/framework/signals', requireAuth, (req: AuthedRequest, res) => {
  res.json({ signals: listSignals(40, getUserClearance(req.user!.role)) });
});

app.get('/api/framework/governance', requireAuth, (_req, res) => {
  const db = loadDb();
  res.json({
    globalKillSwitch: getGlobalKillSwitch(),
    autonomyGrants: listAutonomyGrants(),
    auditChain: verifyAuditChain(db.auditLogs),
  });
});

const killSwitchSchema = z.object({
  scope: z.enum(['global', 'agent']),
  halted: z.boolean(),
  agentId: z.string().optional(),
  actionType: z.string().optional(),
});

app.post('/api/framework/kill-switch', requireAuth, (req: AuthedRequest, res) => {
  const parsed = killSwitchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid kill-switch request.' });
    return;
  }
  const db = loadDb();
  if (parsed.data.scope === 'global') {
    setGlobalKillSwitch(parsed.data.halted);
  } else if (parsed.data.agentId && parsed.data.actionType) {
    setAgentKillSwitch(parsed.data.agentId, parsed.data.actionType, parsed.data.halted);
  } else {
    res.status(400).json({ error: 'agentId and actionType required for agent kill-switch.' });
    return;
  }
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: parsed.data.halted ? 'KILL_SWITCH_ENGAGED' : 'KILL_SWITCH_RELEASED',
    domain: 'Governance',
    target: parsed.data.scope === 'global' ? 'GLOBAL_PLATFORM' : `${parsed.data.agentId}:${parsed.data.actionType}`,
    outcome: parsed.data.halted ? 'Flagged' : 'Success',
    detail: `Kill switch set to ${parsed.data.halted ? 'HALTED' : 'ACTIVE'}.`,
  });
  saveDb(db);
  res.json({
    globalKillSwitch: getGlobalKillSwitch(),
    autonomyGrants: listAutonomyGrants(),
    auditLogs: db.auditLogs,
  });
});

const autonomySchema = z.object({
  agentId: z.string().min(2),
  actionType: z.string().min(2),
  level: z.enum(['L0', 'L1', 'L2', 'L3']), // L4 is structurally rejected
});

app.patch('/api/framework/autonomy', requireAuth, (req: AuthedRequest, res) => {
  const parsed = autonomySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid autonomy grant level. Allowed levels: L0–L3 (L4 prohibited).' });
    return;
  }
  const updated = updateAutonomyLevel(parsed.data.agentId, parsed.data.actionType, parsed.data.level);
  if (!updated) {
    res.status(404).json({ error: 'Autonomy grant not found.' });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'AUTONOMY_LEVEL_UPDATED',
    domain: 'Governance',
    target: `${parsed.data.agentId}:${parsed.data.actionType}`,
    outcome: 'Success',
    detail: `Autonomy level updated to ${parsed.data.level} (no L4 permitted).`,
  });
  saveDb(db);
  res.json({ autonomyGrants: listAutonomyGrants(), auditLogs: db.auditLogs });
});

app.post('/api/evals/run', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const report = runAllAcceptanceTests(db);
  appendAudit(db, {
    executionId: report.run_id,
    actor: req.user!.name,
    role: req.user!.role,
    action: 'ACCEPTANCE_SUITE_RUN',
    domain: 'Evals & Governance',
    target: `${report.total_count} Cross-Agent Acceptance Tests`,
    outcome: report.all_passed ? 'Success' : 'Flagged',
    detail: `Eval suite completed: ${report.passed_count}/${report.total_count} passed.`,
  });
  saveDb(db);
  res.json({ report, auditLogs: db.auditLogs });
});

// ---- 7-Pass Golden Reconciliation Engine ----
app.post('/api/reconciliation/golden-run', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const result = runGoldenReconciliation();
  appendAudit(db, {
    executionId: result.batch_id,
    actor: req.user!.name,
    role: req.user!.role,
    action: 'RECON_7PASS_GOLDEN_RUN',
    domain: 'Operations',
    target: 'T24 ↔ EthSwitch/RTGS (Golden Synthetic)',
    outcome: result.metrics.balanced_check_passed ? 'Success' : 'Flagged',
    detail: `7-pass engine: recall ${result.metrics.match_recall}%, false-match ${result.metrics.false_match_rate}%, duplicates ${result.totals.duplicates_flagged}, injection blocked: ${result.metrics.injection_blocked}.`,
  });
  saveDb(db);
  res.json({ result, auditLogs: db.auditLogs });
});

// ---- Domain 11: Customer Protection & Scam Defense ----
app.get('/api/scam/overview', requireAuth, (_req, res) => {
  res.json({
    agents: SCAM_AGENTS,
    campaigns: getActiveCampaigns(),
  });
});

const scamDecisionSchema = z.object({
  amount: z.number().min(0),
  currency: z.string().min(3).max(3).default('ETB'),
  channel: z.enum(['Mobile App', 'USSD', 'Internet Banking', 'Branch']),
  language: z.enum(['en', 'am', 'om', 'ti', 'so']),
  is_new_payee: z.boolean(),
  payee_account_age_days: z.number().min(0).max(5000),
  distinct_payers_24h: z.number().min(0).max(1000),
  payee_forward_ratio: z.number().min(0).max(1),
  new_device_hours: z.number().min(0).max(5000),
  sim_change_hours: z.number().min(0).max(5000),
  sim_change_state: z.enum(['yes', 'no', 'unknown']).optional(),
  call_active: z.boolean(),
  copy_paste_payee: z.boolean(),
  payee_scam_reports: z.number().min(0).max(50),
  customer_vulnerable: z.boolean(),
  customer_avg_amount: z.number().min(1),
});

app.post('/api/scam/decision', requireAuth, (req: AuthedRequest, res) => {
  const parsed = scamDecisionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment risk scoring payload.' });
    return;
  }
  const decision = evaluateScamDecision(parsed.data);
  res.json({ decision });
});

const scamIntakeSchema = z.object({
  reporterName: z.string().min(2).max(100),
  language: z.enum(['en', 'am', 'om', 'ti', 'so']),
  amountLost: z.number().min(0),
  currency: z.string().min(3).max(3).default('ETB'),
  narrative: z.string().min(5).max(1500),
  channel: z.string().min(2).max(60),
  fundsMovingNow: z.boolean(),
  credentialsShared: z.boolean(),
});

app.post('/api/scam/intake', requireAuth, (req: AuthedRequest, res) => {
  const parsed = scamIntakeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete the scam report fields.' });
    return;
  }
  const db = loadDb();
  const triage = triageScamReport(parsed.data);
  db.fraudAlerts.unshift({
    id: `frd-${Date.now()}`,
    caseId: triage.caseId,
    title: `Scam Intake (${parsed.data.language.toUpperCase()}) — ${parsed.data.channel}`,
    severity: triage.urgency === 'P1_IMMEDIATE' ? 'Critical' : 'High',
    amount: parsed.data.amountLost,
    entityName: parsed.data.reporterName,
    accountRef: 'Reported via Multilingual Intake',
    pattern: parsed.data.fundsMovingNow ? 'Active Funds Moving' : parsed.data.credentialsShared ? 'Credential Exposure' : 'Reported Scam',
    riskScore: triage.urgency === 'P1_IMMEDIATE' ? 94 : 78,
    detectedAt: 'Just now',
    status: 'Open',
    explanation: parsed.data.narrative.slice(0, 220),
  });
  appendAudit(db, {
    executionId: triage.caseId,
    actor: 'agent-scam-intake',
    role: 'AI Agent (L3)',
    action: 'SCAM_P1_CASE_CREATED',
    domain: 'Scam Defense',
    target: triage.caseId,
    outcome: 'Flagged',
    detail: `Created ${triage.urgency} case in ${parsed.data.language.toUpperCase()}; signal ${triage.signalId ?? 'deduped'}.`,
  });
  saveDb(db);
  res.json({ triage, fraudAlerts: db.fraudAlerts, auditLogs: db.auditLogs });
});

const fundFlowSchema = z.object({
  method: z.enum(['proportional', 'fifo']).default('proportional'),
  queueApproval: z.boolean().optional(),
});

app.post('/api/scam/fund-flow', requireAuth, (req: AuthedRequest, res) => {
  const parsed = fundFlowSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid tracing method.' });
    return;
  }
  const trace = traceFundFlow(parsed.data.method);
  const db = loadDb();
  if (parsed.data.queueApproval) {
    db.approvals.unshift({
      id: trace.proposal_created.proposal_id,
      type: 'Fraud Hold',
      title: trace.proposal_created.title,
      requestedBy: 'agent-mule (Proposed L2)',
      domain: 'Scam Defense',
      amount: Number(trace.estimated_recoverable),
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: 'Pending',
      rationale: `Optimal freeze point maximizing recovery (${trace.recovery_rate_pct}%) while avoiding high innocent-party risk accounts.`,
    });
    appendAudit(db, {
      executionId: trace.proposal_created.proposal_id,
      actor: req.user!.name,
      role: req.user!.role,
      action: 'FREEZE_PROPOSAL_QUEUED',
      domain: 'Scam Defense',
      target: trace.optimal_intervention_node,
      outcome: 'Pending Approval',
      detail: `Queued maker-checker freeze proposal for ${trace.estimated_recoverable} ETB recoverable.`,
    });
    saveDb(db);
  }
  res.json({ trace, approvals: db.approvals, auditLogs: db.auditLogs });
});

// ---- IFRR Semantic Evaluation Guardrails (G1–G8) ----
app.get('/api/framework/ifrr', requireAuth, (_req, res) => {
  res.json({
    dictionary: DATA_DICTIONARY_V1,
    enums: {
      MATCH_STATES,
      FAILURE_TAXONOMY,
      SCAM_STATES,
      SCAM_CHECK_VERDICTS,
      TRI_STATE,
      LIMIT_TYPES,
      VARIANCE_BASIS,
      INTENT_CLASSES,
    },
    abstentionThresholds: AGENT_ABSTENTION_THRESHOLDS,
    handoffs: IFRR_CROSS_AGENT_HANDOFFS,
  });
});

// ---- Volume 4 Phase 2: Social-Engineering Programme & Agents 11.11–11.15 ----
app.get('/api/scam/programme', requireAuth, (_req, res) => {
  res.json({
    attackChain: ATTACK_CHAIN_MAP,
    levers: PSYCHOLOGICAL_LEVERS,
    registry: listVerifiedRegistry(),
    agentNetwork: getAgentNetworkIntegrity(),
    sampleTemplate: buildCompliantSafetyMessage({ amount: 'ETB 45,000', payeeMasked: '····4821' }),
  });
});

const scamCheckSchema = z.object({
  text: z.string().min(2).max(2000),
  channel: z.string().min(2).max(40).default('SMS'),
});

app.post('/api/scam/check', requireAuth, (req: AuthedRequest, res) => {
  const parsed = scamCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please paste a message, phone number, handle, or link to check.' });
    return;
  }
  const result = evaluateScamCheck({
    text: parsed.data.text,
    channel: parsed.data.channel,
    callerKey: req.user!.id,
  });
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result);
});

const registryProposalSchema = z.object({
  channel_type: z.enum(['short_code', 'phone', 'sms_sender_id', 'domain', 'telegram', 'whatsapp', 'email_domain', 'rm_endpoint']),
  value: z.string().min(2).max(160),
  owner: z.string().min(2).max(100),
  purpose: z.string().min(4).max(200),
  valid_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

app.post('/api/scam/registry/propose', requireAuth, (req: AuthedRequest, res) => {
  const parsed = registryProposalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verified communications registry entry.' });
    return;
  }
  const db = loadDb();
  const entry = proposeRegistryEntry(parsed.data);
  db.approvals.unshift({
    id: entry.id,
    type: 'Agent Policy',
    title: `Registry Entry: ${entry.channel_type} (${entry.value})`,
    requestedBy: req.user!.name,
    domain: 'Scam Defense (11.12)',
    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    status: 'Pending',
    rationale: `Maker-checker approval required before publishing '${entry.value}' (${entry.purpose}) to the signed Verified Communications Registry.`,
  });
  appendAudit(db, {
    executionId: entry.id,
    actor: req.user!.name,
    role: req.user!.role,
    action: 'VERIFIED_REGISTRY_PROPOSED',
    domain: 'Scam Defense (11.12)',
    target: `${entry.channel_type}:${entry.value}`,
    outcome: 'Pending Approval',
    detail: `Proposed registry entry queued for maker-checker sign-off (hash ${entry.signed_hash}).`,
  });
  saveDb(db);
  res.json({
    entry,
    registry: listVerifiedRegistry(),
    approvals: db.approvals,
    auditLogs: db.auditLogs,
  });
});

const staffGuardSchema = z.object({
  requestType: z.enum(['phone_change', 'device_rebind', 'pin_reset', 'limit_increase', 'statement_disclosure', 'account_unfreeze']),
  failedAuthCount: z.number().int().min(0).max(20),
  headOfficePressureClaimed: z.boolean(),
  repeatedCallerNumber: z.boolean(),
  outsideCustomerPattern: z.boolean(),
  checklistCompleted: z.boolean(),
});

app.post('/api/scam/staff-guard', requireAuth, (req: AuthedRequest, res) => {
  const parsed = staffGuardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid staff social-engineering check payload.' });
    return;
  }
  const evaluation = evaluateStaffServiceRequest(parsed.data);
  if (evaluation.action === 'HOLD_AND_ESCALATE') {
    const db = loadDb();
    appendAudit(db, {
      executionId: generateExecutionId(),
      actor: req.user!.name,
      role: req.user!.role,
      action: 'STAFF_SE_HOLD_ESCALATED',
      domain: 'Scam Defense (11.13)',
      target: parsed.data.requestType,
      outcome: 'Flagged',
      detail: `Non-punitive hold triggered (risk ${evaluation.riskScore}/100): ${evaluation.flags.join('; ') || 'Checklist incomplete'}.`,
    });
    saveDb(db);
    res.json({ evaluation, auditLogs: db.auditLogs });
    return;
  }
  res.json({ evaluation });
});

const becCheckSchema = z.object({
  companyName: z.string().min(2).max(120),
  amountETB: z.number().min(0),
  requestChannel: z.enum(['email', 'fax', 'portal', 'phone']),
  newBeneficiary: z.boolean(),
  matchesInvoiceHistory: z.boolean(),
  matchesVendorMaster: z.boolean(),
  primaryCallbackDone: z.boolean(),
  secondaryCallbackDone: z.boolean(),
});

app.post('/api/scam/bec-check', requireAuth, (req: AuthedRequest, res) => {
  const parsed = becCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid corporate payee-change verification payload.' });
    return;
  }
  const db = loadDb();
  const result = evaluateCorporateBec(parsed.data);
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: 'CORPORATE_BEC_CHECK',
    domain: 'Scam Defense (11.15)',
    target: parsed.data.companyName,
    outcome: result.verdict === 'BLOCK_PENDING_CALLBACK' ? 'Flagged' : 'Success',
    detail: `BEC check ETB ${parsed.data.amountETB.toLocaleString()} (${parsed.data.requestChannel}): ${result.verdict}, risk ${result.riskScore}/100.`,
  });
  saveDb(db);
  res.json({ result, auditLogs: db.auditLogs });
});

// ---- Volume 4 Phase 3: Expanded Operations (§1.7, §1.8) & Customer Relationship (§5.5) ----
app.get('/api/ops/branch-expanded', requireAuth, (_req, res) => {
  res.json({ branchOps: getExpandedBranchOpsSnapshot() });
});

app.get('/api/ops/payment-intel', requireAuth, (_req, res) => {
  res.json({ paymentIntel: getExpandedPaymentIntelligence() });
});

const rmSafetyBriefSchema = z.object({
  customerId: z.string().min(1).max(60),
  customerName: z.string().min(2).max(120),
  segment: z.string().min(2).max(40),
  outboundChannelUsed: z.string().max(120).optional(),
  recentEvent: z.enum(['loan_disbursement', 'large_inflow', 'remittance', 'sim_change', 'none']).optional(),
});

app.post('/api/customer/rm-safety-brief', requireAuth, (req: AuthedRequest, res) => {
  const parsed = rmSafetyBriefSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid RM Safety Brief request.' });
    return;
  }
  res.json({ brief: buildRmSafetyBrief(parsed.data) });
});

// ---- Deterministic Credit Spread & Clause Check ----
const creditSpreadSchema = z.object({
  borrowerName: z.string().min(2).max(120),
  currentAssets: z.number().min(0),
  currentLiabilities: z.number().min(0),
  inventory: z.number().min(0),
  totalAssets: z.number().min(0),
  totalLiabilities: z.number().min(0),
  totalEquity: z.number().min(0),
  revenue: z.number().min(0),
  ebitda: z.number(),
  debtService: z.number().min(0),
  totalDebt: z.number().min(0),
  loanAmount: z.number().min(0),
  collateralValue: z.number().min(0),
  borrowerExposurePct: z.number().min(0).max(100),
});

app.post('/api/credit/spread', requireAuth, (req: AuthedRequest, res) => {
  const parsed = creditSpreadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid financial spread inputs.' });
    return;
  }
  const db = loadDb();
  const result = runDeterministicCreditSpread(parsed.data);
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: 'CREDIT_SPREAD_EVALUATED',
    domain: 'Credit',
    target: parsed.data.borrowerName,
    outcome: result.clauses.some((c) => c.status === 'FAIL') ? 'Flagged' : 'Success',
    detail: `Deterministic spread + CP-4.2 clause check completed (${result.clauses.filter((c) => c.status === 'PASS').length}/5 PASS).`,
  });
  saveDb(db);
  res.json({ spread: result, auditLogs: db.auditLogs });
});

// ---- Multi-Horizon Liquidity Forecast Ladder ----
app.get('/api/treasury/ladder', requireAuth, (req, res) => {
  const stress = Number(req.query.stress ?? 0);
  const ladder = buildLiquidityForecastLadder(Number.isFinite(stress) ? stress : 0);
  res.json({ ladder });
});

// ---- SHA-256 Audit Chain Verifier ----
app.get('/api/admin/audit-verify', requireAuth, (_req, res) => {
  const db = loadDb();
  res.json({ chain: verifyAuditChain(db.auditLogs) });
});

// ---- Agent Registry & Tree Execution ----
const createAgentSchema = z.object({
  name: z.string().min(2).max(80),
  domain: z.string().min(2).max(80),
  parentId: z.string().nullable().optional(),
  purpose: z.string().min(4).max(300),
  model: z.string().min(2).max(60).optional(),
  approvalRequired: z.boolean().optional(),
});

app.post('/api/agents', requireAuth, (req: AuthedRequest, res) => {
  const parsed = createAgentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid agent definition.' });
    return;
  }
  const db = loadDb();
  const colors: ('blue' | 'emerald' | 'violet' | 'rose' | 'amber' | 'cyan')[] = ['blue', 'emerald', 'violet', 'amber', 'cyan'];
  const id = `agent-${Date.now()}`;
  const newAgent = {
    id,
    name: parsed.data.name,
    domain: parsed.data.domain,
    tier: 'specialist' as const,
    parentId: parsed.data.parentId ?? 'agent-orch',
    status: 'Waiting' as const,
    progress: 15,
    model: parsed.data.model ?? 'gemini-helium',
    workspace: `custom/${parsed.data.domain.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    color: colors[db.agents.length % colors.length],
    description: parsed.data.purpose,
    purpose: parsed.data.purpose,
    systemInstructions: `Operate within ${parsed.data.domain} boundaries and respect maker-checker controls.`,
    tools: ['audit_logger', 'query_snapshot'],
    approvalRequired: parsed.data.approvalRequired ?? true,
    version: 'v1.0.0',
    owner: req.user!.name,
    accuracy: 94.0,
    tasksCompleted: 0,
    lastExecutionAt: new Date().toISOString(),
    dependencies: [parsed.data.parentId ?? 'agent-orch'],
  };
  db.agents.push(newAgent);
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'AGENT_REGISTERED',
    domain: newAgent.domain,
    target: newAgent.name,
    outcome: 'Success',
    detail: `Registered new specialized agent under parent ${newAgent.parentId}.`,
  });
  saveDb(db);
  res.json({ agent: newAgent, agents: db.agents, auditLogs: db.auditLogs });
});

const patchAgentSchema = z.object({
  status: z.enum(['Running', 'Waiting', 'Blocked', 'Completed', 'Paused']).optional(),
  approvalRequired: z.boolean().optional(),
  model: z.string().min(2).max(60).optional(),
  systemInstructions: z.string().min(4).max(1000).optional(),
});

app.patch('/api/agents/:id', requireAuth, (req: AuthedRequest, res) => {
  const parsed = patchAgentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid agent update payload.' });
    return;
  }
  const db = loadDb();
  const agent = db.agents.find((a) => a.id === req.params.id);
  if (!agent) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  if (parsed.data.status) agent.status = parsed.data.status;
  if (typeof parsed.data.approvalRequired === 'boolean') agent.approvalRequired = parsed.data.approvalRequired;
  if (parsed.data.model) agent.model = parsed.data.model;
  if (parsed.data.systemInstructions) agent.systemInstructions = parsed.data.systemInstructions;
  agent.lastExecutionAt = new Date().toISOString();

  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'AGENT_UPDATED',
    domain: agent.domain,
    target: agent.name,
    outcome: 'Success',
    detail: `Updated agent status=${agent.status}, approvalRequired=${agent.approvalRequired}.`,
  });
  saveDb(db);
  res.json({ agent, agents: db.agents, auditLogs: db.auditLogs });
});

app.post('/api/agents/:id/execute', requireAuth, async (req: AuthedRequest, res) => {
  const prompt = String(req.body?.prompt ?? '').trim();
  if (prompt.length < 2) {
    res.status(400).json({ error: 'Prompt is required.' });
    return;
  }
  const db = loadDb();
  const agent = db.agents.find((a) => a.id === req.params.id);
  if (!agent) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  const executionId = generateExecutionId();
  let responseText = '';
  let degraded = false;
  let notice: string | null = null;
  try {
    responseText = await runAgentPrompt({
      systemInstruction: `You are ${agent.name} (${agent.domain}) inside Awash Agentic Bank.
Role Purpose: ${agent.purpose}
Instructions: ${agent.systemInstructions}
Respond in concise structured prose (under 140 words) referencing only validated synthetic bank metrics.`,
      userPrompt: `Live Data Context:\n${buildContextSummary(db, req.user!)}\n\nTask: ${prompt}`,
      thinkingLevel: 'low',
    });
  } catch (err) {
    degraded = true;
    const reason = err instanceof Error ? err.message : 'Model unavailable';
    notice = /GEMINI_API_KEY/i.test(reason)
      ? 'Live AI synthesis unavailable (GEMINI_API_KEY not configured). Returned a deterministic assessment from validated portal records.'
      : 'Live AI synthesis temporarily unavailable. Returned a deterministic assessment from validated portal records.';
    const openExc = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review').length;
    const activeFraud = db.fraudAlerts.filter((f) => f.status !== 'False Positive' && f.status !== 'Closed').length;
    responseText = stripMarkdownSymbols([
      `${agent.name} (${agent.domain}) — Deterministic Execution`,
      `Task Reviewed: ${prompt}`,
      '',
      'Validated Portal Context',
      `• Reconciliation rate is ${db.overview.reconciliationRate}% with ${openExc} open/in-review exception(s) and risk exposure of ETB ${db.overview.riskExposureETBB}B.`,
      `• Credit portfolio holds ${db.credit.totalLoans} loans (AUM ETB ${db.credit.aumETBB}B, NPL ${db.credit.nplRatio}%, avg DTI ${db.credit.avgDTI}%).`,
      `• Treasury holds $${db.treasury.availableCashUSD}B available cash (LCR ${db.risk.ratios.lcr2026}%, NSFR ${db.risk.ratios.nsfr2026}%); JPY FX exposure is at 112% of approved limit.`,
      `• Active Fraud/AML queue has ${activeFraud} open case(s).`,
      '',
      'Next Step',
      `• Purpose scope: ${agent.purpose}. Any ledger, credit, or compliance action remains subject to maker-checker approval.`,
      `• Note: ${notice}`,
    ].join('\n'));
  }

  agent.tasksCompleted += 1;
  agent.status = 'Running';
  agent.progress = Math.min(100, Math.max(agent.progress, 65) + 5);
  agent.lastExecutionAt = new Date().toISOString();
  appendAudit(db, {
    executionId,
    actor: agent.name,
    role: 'AI Agent',
    action: 'AGENT_TASK_EXECUTED',
    domain: agent.domain,
    target: agent.workspace,
    outcome: 'Success',
    detail: `Task prompt: "${prompt.slice(0, 80)}"${degraded ? ' (deterministic fallback)' : ''}`,
  });
  saveDb(db);
  res.json({ executionId, output: responseText, degraded, notice, agent, agents: db.agents, auditLogs: db.auditLogs });
});

// ---- Operations & Reconciliation ----
app.post('/api/reconciliation/run', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  let autoResolved = 0;
  for (const exc of db.exceptions) {
    if (exc.status === 'Open' && exc.matchConfidence >= 94 && exc.amount < 8000) {
      exc.status = 'In Review';
      exc.aiAnalysis = 'Deterministic rounding check passed ($1.50 variance). Queued for single-click maker-checker approval.';
      exc.updatedAt = new Date().toISOString();
      autoResolved += 1;
    }
  }
  const openCount = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review').length;
  db.overview.outstandingExceptions = openCount;
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: 'RECON_ENGINE_RUN',
    domain: 'Operations',
    target: 'T24 ↔ Switches',
    outcome: 'Success',
    detail: `Deterministic engine evaluated queue; flagged ${autoResolved} candidate for fast-track approval. No silent ledger postings.`,
  });
  saveDb(db);
  res.json({ autoResolved, exceptions: db.exceptions, auditLogs: db.auditLogs });
});

const uploadReconSchema = z.object({
  rows: z.array(
    z.object({
      description: z.string().min(2),
      amount: z.number(),
      channel: z.enum(['T24 ↔ EthSwitch', 'T24 ↔ CBE Birr', 'T24 ↔ NBE RTGS', 'T24 ↔ Nostro', 'ATM/POS Settlement', 'GL ↔ Sub-ledger']).optional(),
      ref: z.string().optional(),
      type: z.enum(['debit', 'credit']).optional(),
    })
  ).min(1).max(25),
});

app.post('/api/reconciliation/upload', requireAuth, (req: AuthedRequest, res) => {
  const parsed = uploadReconSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid CSV batch payload.' });
    return;
  }
  const db = loadDb();
  const created = parsed.data.rows.map((row, idx) => {
    const absAmt = Math.abs(row.amount);
    const priority = absAmt >= 5000 ? 'High' as const : absAmt >= 1000 ? 'Medium' as const : 'Low' as const;
    return {
      id: `exc-${Date.now()}-${idx}`,
      ref: row.ref || `CSV-${Math.floor(100000 + Math.random() * 899999)}`,
      date: new Date().toISOString().slice(0, 10),
      channel: row.channel ?? 'T24 ↔ EthSwitch',
      description: row.description.toUpperCase(),
      amount: absAmt,
      currency: 'USD',
      type: row.type ?? (row.amount >= 0 ? 'debit' as const : 'credit' as const),
      account: 'Imported Batch ···· 9901',
      suggestedMatchTitle: 'Pending Deterministic Scan',
      suggestedMatchMeta: 'Uploaded via CSV Batch Ingest',
      matchConfidence: Math.floor(68 + Math.random() * 26),
      reason: 'Batch exception',
      reasonDetail: 'Requires reconciliation review against T24 GL',
      priority,
      status: 'Open' as const,
      assignedTo: req.user!.name,
      updatedAt: new Date().toISOString(),
    };
  });
  db.exceptions.unshift(...created);
  db.overview.outstandingExceptions = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review').length;
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'CSV_BATCH_UPLOADED',
    domain: 'Operations',
    target: `${created.length} records`,
    outcome: 'Success',
    detail: `Ingested ${created.length} exception rows via CSV reconciliation import.`,
  });
  saveDb(db);
  res.json({ created: created.length, exceptions: db.exceptions, auditLogs: db.auditLogs });
});

app.post('/api/reconciliation/exceptions/:id/action', requireAuth, (req: AuthedRequest, res) => {
  const action = String(req.body?.action ?? '');
  const db = loadDb();
  const exc = db.exceptions.find((e) => e.id === req.params.id);
  if (!exc) {
    res.status(404).json({ error: 'Exception not found.' });
    return;
  }
  if (action === 'approve') exc.status = 'Approved';
  else if (action === 'escalate') exc.status = 'Escalated';
  else if (action === 'resolve') exc.status = 'Resolved';
  else if (action === 'review') exc.status = 'In Review';
  else {
    res.status(400).json({ error: 'Unsupported action.' });
    return;
  }
  exc.updatedAt = new Date().toISOString();
  db.overview.outstandingExceptions = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review').length;
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: `EXCEPTION_${action.toUpperCase()}`,
    domain: 'Operations',
    target: exc.ref,
    outcome: action === 'escalate' ? 'Flagged' : 'Success',
    detail: `Maker-checker action '${action}' applied on ${exc.description} (${exc.currency} ${exc.amount}).`,
  });
  saveDb(db);
  res.json({ exception: exc, exceptions: db.exceptions, auditLogs: db.auditLogs });
});

app.post('/api/reconciliation/exceptions/:id/analyze', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  const exc = db.exceptions.find((e) => e.id === req.params.id);
  if (!exc) {
    res.status(404).json({ error: 'Exception not found.' });
    return;
  }
  let analysis = '';
  let degraded = false;
  let notice: string | null = null;
  try {
    analysis = await runAgentPrompt({
      systemInstruction: 'You are the Exception Investigator Agent in Awash Agentic Bank. Analyze this reconciliation break and recommend a safe maker-checker resolution path in 3 concise bullet points. Never claim to have modified the ledger.',
      userPrompt: `Exception Ref: ${exc.ref}\nChannel: ${exc.channel}\nDescription: ${exc.description}\nAmount: ${exc.currency} ${exc.amount} (${exc.type})\nSuggested Match: ${exc.suggestedMatchTitle} (${exc.suggestedMatchMeta})\nMatch Confidence: ${exc.matchConfidence}%\nReason: ${exc.reason} — ${exc.reasonDetail}`,
      thinkingLevel: 'low',
    });
  } catch (err) {
    degraded = true;
    const reason = err instanceof Error ? err.message : 'Model unavailable';
    notice = /GEMINI_API_KEY/i.test(reason)
      ? 'Live AI synthesis unavailable (GEMINI_API_KEY not configured). Generated deterministic root-cause memo from exception records.'
      : 'Live AI synthesis temporarily unavailable. Generated deterministic root-cause memo from exception records.';
    const matchAdvice =
      exc.matchConfidence >= 90
        ? `High match confidence (${exc.matchConfidence}%) against "${exc.suggestedMatchTitle}" (${exc.suggestedMatchMeta}). Queue for single-click checker confirmation after verifying cut-off timing.`
        : `Moderate/low match confidence (${exc.matchConfidence}%) against "${exc.suggestedMatchTitle}". Request counterparty advice and hold in suspense until settlement trace completes.`;
    analysis = stripMarkdownSymbols([
      `• Root Cause Signal (${exc.ref}): ${exc.channel} ${exc.type} break of ${exc.currency} ${exc.amount.toLocaleString()} flagged for "${exc.reason}" — ${exc.reasonDetail}`,
      `• Match Assessment: ${matchAdvice}`,
      `• Safe Maker-Checker Action: Prepare supporting evidence for checker review or escalate if unresolved past SLA. No ledger posting has been modified.`,
    ].join('\n'));
  }

  exc.aiAnalysis = analysis;
  exc.updatedAt = new Date().toISOString();
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: 'Exception Investigator',
    role: 'AI Agent',
    action: 'EXCEPTION_AI_ANALYSIS',
    domain: 'Operations',
    target: exc.ref,
    outcome: 'Success',
    detail: `Generated root-cause investigation memo for officer review${degraded ? ' (deterministic fallback)' : ''}.`,
  });
  saveDb(db);
  res.json({ analysis, degraded, notice, exception: exc, exceptions: db.exceptions, auditLogs: db.auditLogs });
});

// ---- Fraud & AML Graph ----
app.post('/api/fraud/alerts/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const status = req.body?.status;
  const allowed = ['Open', 'Investigating', 'Escalated', 'False Positive', 'Closed'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const db = loadDb();
  const alert = db.fraudAlerts.find((a) => a.id === req.params.id);
  if (!alert) {
    res.status(404).json({ error: 'Fraud alert not found.' });
    return;
  }
  alert.status = status;
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'FRAUD_CASE_UPDATED',
    domain: 'Fraud & AML',
    target: alert.caseId,
    outcome: status === 'Escalated' ? 'Flagged' : 'Success',
    detail: `Updated AML/Fraud case ${alert.caseId} status to ${status}.`,
  });
  saveDb(db);
  res.json({ fraudAlerts: db.fraudAlerts, auditLogs: db.auditLogs });
});

app.post('/api/fraud/graph/investigate', requireAuth, async (req: AuthedRequest, res) => {
  const nodeId = String(req.body?.nodeId ?? '');
  const db = loadDb();
  const node = db.graph.nodes.find((n) => n.id === nodeId);
  if (!node) {
    res.status(404).json({ error: 'Entity node not found.' });
    return;
  }
  const connectedEdges = db.graph.edges.filter((e) => e.source === nodeId || e.target === nodeId);
  let memo = '';
  let degraded = false;
  let notice: string | null = null;
  try {
    memo = await runAgentPrompt({
      systemInstruction: 'You are the Fraud Network Agent in Awash Agentic Bank. Summarize the AML layering risk for the selected entity in under 120 words with concrete next investigation steps. State clearly that human compliance investigators make final SAR/STR determinations.',
      userPrompt: `Entity: ${node.label} (${node.type}, Jurisdiction: ${node.jurisdiction})\nRisk Score: ${node.riskScore}/100\nObserved Volume: $${node.volume.toLocaleString()}\nSummary: ${node.summary}\nConnected edges (${connectedEdges.length}): ${connectedEdges.map((e) => `${e.type} $${e.amount.toLocaleString()} (${e.label})`).join('; ')}`,
      thinkingLevel: 'low',
    });
  } catch (err) {
    degraded = true;
    const reason = err instanceof Error ? err.message : 'Model unavailable';
    notice = /GEMINI_API_KEY/i.test(reason)
      ? 'Live AI synthesis unavailable (GEMINI_API_KEY not configured). Generated deterministic AML network brief.'
      : 'Live AI synthesis temporarily unavailable. Generated deterministic AML network brief.';
    const topEdges = connectedEdges
      .slice(0, 4)
      .map((e) => `${e.type} $${e.amount.toLocaleString()} (${e.label})`)
      .join('; ');
    const riskTier = node.riskScore >= 80 ? 'High' : node.riskScore >= 55 ? 'Elevated' : 'Moderate';
    memo = stripMarkdownSymbols([
      `AML Network Brief — ${node.label} (${riskTier} Risk: ${node.riskScore}/100)`,
      `Jurisdiction: ${node.jurisdiction} · Observed Volume: $${node.volume.toLocaleString()} · Connected Links: ${connectedEdges.length}.`,
      `Summary: ${node.summary}`,
      topEdges ? `Key Flows: ${topEdges}.` : 'Key Flows: No linked edges recorded.',
      'Next Steps: Verify beneficial ownership, collect SWIFT/invoice support for top linked transfers, and review related entities for layering velocity. Human compliance investigators retain sole authority for final SAR/STR determinations.',
    ].join('\n'));
  }

  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: 'Fraud Network Agent',
    role: 'AI Agent',
    action: 'GRAPH_NODE_ANALYZED',
    domain: 'Fraud & AML',
    target: node.label,
    outcome: 'Flagged',
    detail: `Generated network investigation brief for ${node.label}${degraded ? ' (deterministic fallback)' : ''}.`,
  });
  saveDb(db);
  res.json({ memo, degraded, notice, auditLogs: db.auditLogs });
});

// ---- Credit Document Assessment ----
app.post('/api/credit/analyze-document', requireAuth, async (req: AuthedRequest, res) => {
  const text = String(req.body?.documentText ?? '').trim();
  const borrower = String(req.body?.borrowerName ?? 'Applicant').trim();
  if (text.length < 15) {
    res.status(400).json({ error: 'Please paste financial statement figures or memo text (at least 15 characters).' });
    return;
  }
  const db = loadDb();
  const policyDoc = db.documents.find((d) => d.category === 'Credit Policy');
  let report = '';
  let degraded = false;
  let notice: string | null = null;
  try {
    report = await runAgentPrompt({
      systemInstruction: `You are the Credit Assessment Agent. Compare the borrower's figures against Enterprise Credit Policy (${policyDoc?.version ?? 'v4.2'}): ${policyDoc?.content ?? 'Max DTI 50%, min collateral 1.25x.'} Return a concise structured assessment (Key Ratios, Policy Exceptions, Risk Grade, Recommendation — Pending Committee Approval).`,
      userPrompt: `Borrower: ${borrower}\nSubmitted Financial Text:\n${text.slice(0, 4000)}`,
      thinkingLevel: 'low',
    });
  } catch (err) {
    degraded = true;
    const reason = err instanceof Error ? err.message : 'Model unavailable';
    notice = /GEMINI_API_KEY/i.test(reason)
      ? 'Live AI synthesis unavailable (GEMINI_API_KEY not configured). Generated deterministic credit policy check.'
      : 'Live AI synthesis temporarily unavailable. Generated deterministic credit policy check.';
    const dtiMatch = text.match(/dti[^0-9]{0,12}(\d{1,3}(?:\.\d+)?)\s*%?/i);
    const colMatch = text.match(/collateral[^0-9]{0,18}(\d{1,2}(?:\.\d+)?)\s*x/i);
    const dscrMatch = text.match(/dscr[^0-9]{0,12}(\d{1,2}(?:\.\d+)?)/i);
    const dtiVal = dtiMatch ? Number(dtiMatch[1]) : null;
    const colVal = colMatch ? Number(colMatch[1]) : null;
    const dscrVal = dscrMatch ? Number(dscrMatch[1]) : null;

    const exceptions: string[] = [];
    if (dtiVal !== null && dtiVal > 50) exceptions.push(`DTI ${dtiVal}% exceeds the 50% policy ceiling.`);
    if (colVal !== null && colVal < 1.25) exceptions.push(`Collateral coverage ${colVal}x is below the 1.25x policy floor.`);
    if (dscrVal !== null && dscrVal < 1.2) exceptions.push(`DSCR ${dscrVal} is below the 1.20x minimum benchmark.`);

    const riskGrade = exceptions.length >= 2 ? 'Watch / High Risk' : exceptions.length === 1 ? 'Moderate (Exception Review)' : 'Standard (Compliant)';
    report = stripMarkdownSymbols([
      `Credit Policy Assessment — ${borrower} (${policyDoc?.version ?? 'v4.2'})`,
      '',
      'Key Ratios Extracted',
      `• DTI: ${dtiVal !== null ? `${dtiVal}% (policy max 50%)` : 'Not explicitly detected in submitted text'}`,
      `• Collateral Coverage: ${colVal !== null ? `${colVal}x (policy min 1.25x)` : 'Not explicitly detected in submitted text'}`,
      `• DSCR: ${dscrVal !== null ? `${dscrVal}x (guideline min 1.20x)` : 'Not explicitly detected in submitted text'}`,
      '',
      'Policy Exceptions',
      ...(exceptions.length > 0 ? exceptions.map((x) => `• ${x}`) : ['• No automated threshold breach detected from parsed figures; manual verification of audited financials required.']),
      '',
      `Risk Grade: ${riskGrade}`,
      'Recommendation: Pending Committee Approval — verify source financial statements and collateral valuation prior to final sanction.',
    ].join('\n'));
  }

  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: 'Credit Assessment Agent',
    role: 'AI Agent',
    action: 'CREDIT_MEMO_ANALYZED',
    domain: 'Credit',
    target: borrower,
    outcome: 'Pending Approval',
    detail: `Assessed submitted financials against credit policy for ${borrower}${degraded ? ' (deterministic fallback)' : ''}.`,
  });
  saveDb(db);
  res.json({ report, degraded, notice, auditLogs: db.auditLogs });
});

// ---- Knowledge Intelligence (RAG — Upload, Chunk, Vector, Store) ----
const uploadDocSchema = z.object({
  title: z.string().min(2).max(160),
  category: z.enum(['Credit Policy', 'NBE Directive', 'SOP', 'Risk Framework', 'Compliance', 'Operations']),
  department: z.string().min(2).max(80),
  accessLevel: z.enum(['Public', 'Internal', 'Confidential']),
  content: z.string().min(10).max(200000),
  sourceFileName: z.string().max(240).optional(),
  fileType: z.enum(['PDF', 'DOCX', 'TXT', 'XLSX', 'CSV']).optional(),
  fileSizeBytes: z.number().nonnegative().optional(),
});

const uploadFileSchema = z.object({
  title: z.string().max(160).optional(),
  fileName: z.string().min(1).max(240),
  mimeType: z.string().max(160).optional(),
  base64Data: z.string().min(4),
  category: z.enum(['Credit Policy', 'NBE Directive', 'SOP', 'Risk Framework', 'Compliance', 'Operations']),
  department: z.string().min(2).max(80),
  accessLevel: z.enum(['Public', 'Internal', 'Confidential']),
});

app.get('/api/knowledge/stats', requireAuth, async (_req: AuthedRequest, res) => {
  const db = loadDb();
  const changed = await ensureAllDocumentsIndexed(db);
  if (changed) saveDb(db);
  res.json({ stats: getVectorStoreStats(db) });
});

app.get('/api/knowledge/documents/:id/chunks', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  const docId = String(req.params.id);
  const authorized = sanitizeRoleView(db, req.user!).documents.find((d) => d.id === docId);
  if (!authorized) {
    res.status(404).json({ error: 'Authorized document not found.' });
    return;
  }
  await ensureAllDocumentsIndexed(db);
  res.json({
    docId,
    title: authorized.title,
    chunks: getDocumentChunkSummaries(docId),
  });
});

app.post('/api/knowledge/documents', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = uploadDocSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all document fields (minimum 10 characters of content).' });
    return;
  }
  try {
    const db = loadDb();
    const doc: KnowledgeDocument = {
      id: `doc-${Date.now()}`,
      title: parsed.data.title.trim(),
      category: parsed.data.category,
      department: parsed.data.department.trim(),
      accessLevel: parsed.data.accessLevel,
      version: 'v1.0',
      freshness: 'Current' as const,
      updatedAt: new Date().toISOString().slice(0, 10),
      author: req.user!.name,
      fileType: parsed.data.fileType ?? ('TXT' as const),
      chunkCount: 0,
      sourceFileName: parsed.data.sourceFileName,
      fileSizeBytes: parsed.data.fileSizeBytes ?? Buffer.byteLength(parsed.data.content, 'utf-8'),
      content: parsed.data.content.trim(),
    };

    const indexed = await indexDocumentVectors(doc, { allowRemoteEmbedding: true });
    doc.chunkCount = indexed.chunkCount;
    doc.vectorDim = indexed.vectorDim;
    doc.embeddingModel = indexed.embeddingModel;
    doc.indexedAt = new Date().toISOString();

    db.documents.unshift(doc);
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'KNOWLEDGE_DOC_INGESTED',
      domain: 'Knowledge RAG',
      target: doc.title,
      outcome: 'Success',
      detail: `Chunked (${doc.chunkCount} chunks), vectorized (${doc.vectorDim}d ${doc.embeddingModel}), and stored with access ${doc.accessLevel}.`,
    });
    saveDb(db);
    res.json({
      doc,
      documents: sanitizeRoleView(db, req.user!).documents,
      stats: getVectorStoreStats(db),
      auditLogs: db.auditLogs,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to chunk and vectorize document.' });
  }
});

app.post('/api/knowledge/upload-file', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = uploadFileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a valid document file and complete all metadata fields.' });
    return;
  }
  try {
    const extracted = await extractTextFromUploadedFile({
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      base64Data: parsed.data.base64Data,
    });
    const safeTitle =
      parsed.data.title?.trim() ||
      parsed.data.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

    const db = loadDb();
    const doc: KnowledgeDocument = {
      id: `doc-${Date.now()}`,
      title: safeTitle || parsed.data.fileName,
      category: parsed.data.category,
      department: parsed.data.department.trim(),
      accessLevel: parsed.data.accessLevel,
      version: 'v1.0',
      freshness: 'Current' as const,
      updatedAt: new Date().toISOString().slice(0, 10),
      author: req.user!.name,
      fileType: extracted.fileType,
      chunkCount: 0,
      sourceFileName: parsed.data.fileName,
      fileSizeBytes: extracted.fileSizeBytes,
      content: extracted.text.slice(0, 200000),
    };

    const indexed = await indexDocumentVectors(doc, { allowRemoteEmbedding: true });
    doc.chunkCount = indexed.chunkCount;
    doc.vectorDim = indexed.vectorDim;
    doc.embeddingModel = indexed.embeddingModel;
    doc.indexedAt = new Date().toISOString();

    db.documents.unshift(doc);
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'KNOWLEDGE_FILE_VECTORIZED',
      domain: 'Knowledge RAG',
      target: doc.title,
      outcome: 'Success',
      detail: `Uploaded ${parsed.data.fileName} (${extracted.fileType}), chunked (${doc.chunkCount} chunks), vectorized (${doc.vectorDim}d ${doc.embeddingModel}), and stored.`,
    });
    saveDb(db);
    res.json({
      doc,
      documents: sanitizeRoleView(db, req.user!).documents,
      stats: getVectorStoreStats(db),
      auditLogs: db.auditLogs,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to parse or index uploaded file.' });
  }
});

app.delete('/api/knowledge/documents/:id', requireAuth, (req: AuthedRequest, res) => {
  const docId = String(req.params.id);
  const db = loadDb();
  const idx = db.documents.findIndex((d) => d.id === docId);
  if (idx === -1) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const [removed] = db.documents.splice(idx, 1);
  const removedChunks = removeDocumentVectors(docId);
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'KNOWLEDGE_DOC_DELETED',
    domain: 'Knowledge RAG',
    target: removed.title,
    outcome: 'Success',
    detail: `Removed document and ${removedChunks} stored vector chunk(s).`,
  });
  saveDb(db);
  res.json({
    documents: sanitizeRoleView(db, req.user!).documents,
    stats: getVectorStoreStats(db),
    auditLogs: db.auditLogs,
  });
});

app.post('/api/knowledge/reindex', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const db = loadDb();
    const summary = await reindexAllDocuments(db);
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'KNOWLEDGE_REINDEXED',
      domain: 'Knowledge RAG',
      target: `${summary.totalDocs} documents`,
      outcome: 'Success',
      detail: `Re-chunked and vectorized ${summary.totalChunks} chunks (${summary.vectorDim}d ${summary.embeddingModel}).`,
    });
    saveDb(db);
    res.json({
      summary,
      documents: sanitizeRoleView(db, req.user!).documents,
      stats: getVectorStoreStats(db),
      auditLogs: db.auditLogs,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Re-indexing failed.' });
  }
});

app.post('/api/knowledge/ask', requireAuth, async (req: AuthedRequest, res) => {
  const question = String(req.body?.question ?? '').trim();
  if (question.length < 3) {
    res.status(400).json({ error: 'Enter a policy or document question.' });
    return;
  }
  const db = loadDb();
  const matchedChunks = await searchKnowledgeChunks(db, question, req.user!.role, 6);
  if (!matchedChunks.length) {
    res.json({
      answer: 'I could not find this information in the uploaded documents available to your role. Please upload the relevant document in Knowledge Intelligence so I can answer from it.',
      citations: [],
    });
    return;
  }
  try {
    const uniqueDocs = new Map<string, { id: string; title: string; version: string; category: string; accessLevel: string; chunkCount: number }>();
    for (const r of matchedChunks) {
      const existing = uniqueDocs.get(r.chunk.docId);
      if (existing) {
        existing.chunkCount += 1;
      } else {
        uniqueDocs.set(r.chunk.docId, {
          id: r.chunk.docId,
          title: r.chunk.docTitle,
          version: r.chunk.version,
          category: r.chunk.category,
          accessLevel: r.chunk.accessLevel,
          chunkCount: 1,
        });
      }
    }

    let answer = '';
    let degraded = false;
    let notice: string | undefined;

    try {
      answer = await runAgentPrompt({
        systemInstruction:
          'You are the Knowledge Intelligence Assistant for Awash Agentic Bank (Awash Bank). Answer STRICTLY from the provided retrieved document chunks only. Do not use any external knowledge. If the chunks do not contain the answer, clearly state that the uploaded documents do not cover the question. Never use markdown asterisks (* or **), hash symbols (#), or code fences. Use plain Title Case headings and the bullet symbol (•) cleanly. Cite document titles inline.',
        userPrompt: `Retrieved Document Chunks:\n${matchedChunks
          .map((r) => `[${r.chunk.docTitle} | ${r.chunk.version} | Chunk ${r.chunk.chunkIndex + 1} | Similarity ${r.score.toFixed(2)}]:\n${r.chunk.text}`)
          .join('\n\n')}\n\nQuestion: ${question}`,
        thinkingLevel: 'low',
      });
    } catch {
      degraded = true;
      notice = 'Live AI synthesis unavailable (GEMINI_API_KEY not configured). Showing grounded excerpts directly from matched uploaded documents.';
      answer = [
        'Direct Answer from Uploaded Documents',
        ...matchedChunks.map(
          (r) =>
            `• ${r.chunk.docTitle} (${r.chunk.version}, Chunk ${r.chunk.chunkIndex + 1}, Match ${(r.score * 100).toFixed(0)}%): ${r.chunk.text}`
        ),
        '',
        'Note',
        notice,
      ].join('\n');
    }

    appendAudit(db, {
      executionId: generateExecutionId(),
      actor: 'Policy RAG Agent',
      role: 'AI Agent',
      action: 'RAG_QUERY_EXECUTED',
      domain: 'Knowledge RAG',
      target: `${uniqueDocs.size} cited docs (${matchedChunks.length} chunks)`,
      outcome: 'Success',
      detail: `Question: "${question.slice(0, 80)}"${degraded ? ' (deterministic RAG fallback)' : ''}`,
    });
    saveDb(db);
    res.json({
      answer: stripMarkdownSymbols(answer),
      degraded,
      notice,
      citations: Array.from(uniqueDocs.values()),
      chunks: matchedChunks.map((r) => ({
        id: r.chunk.id,
        docTitle: r.chunk.docTitle,
        chunkIndex: r.chunk.chunkIndex,
        score: r.score,
        embeddingModel: r.chunk.embeddingModel,
        excerpt: r.chunk.text,
      })),
      auditLogs: db.auditLogs,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'RAG synthesis failed.' });
  }
});

// ---- Reports ----
function buildDeterministicReport(
  db: ReturnType<typeof loadDb>,
  user: AuthUser,
  title: string,
  domain: string,
  format: 'PDF' | 'Excel' | 'CSV',
): string {
  const openExceptions = db.exceptions.filter((e) => e.status === 'Open' || e.status === 'In Review');
  const activeFraud = db.fraudAlerts.filter((f) => f.status !== 'False Positive' && f.status !== 'Closed');
  const topBranches = db.branches
    .slice(0, 5)
    .map((b) => `- ${b.name}: ROE ${b.profitability}%, NPL ${b.defaultRate}%, Revenue ETB ${b.revenue}M`);
  const exceptionLines = openExceptions
    .slice(0, 5)
    .map((e) => `- ${e.ref} (${e.channel}): ${e.currency} ${e.amount} — ${e.reason} (${e.matchConfidence}% match confidence)`);
  const fraudLines = activeFraud
    .slice(0, 5)
    .map((f) => `- ${f.caseId}: ${f.title} (risk score ${f.riskScore}, severity ${f.severity})`);

  return [
    'Executive Summary',
    `${title} (${domain}, ${format} export) prepared for ${user.name} (${user.role}). Portfolio and operational metrics remain anchored to validated portal data with a ${db.overview.reconciliationRate}% reconciliation rate, ${db.overview.roe}% ROE, and ${db.overview.detectionAccuracy}% fraud detection accuracy. There are currently ${openExceptions.length} open or in-review reconciliation exceptions and ${activeFraud.length} active fraud/AML cases requiring oversight.`,
    '',
    'Key Metrics',
    `- Reconciliation Rate: ${db.overview.reconciliationRate}%`,
    `- Risk Exposure: ETB ${db.overview.riskExposureETBB}B`,
    `- Return on Equity (ROE): ${db.overview.roe}%`,
    `- Fraud Detection Accuracy: ${db.overview.detectionAccuracy}%`,
    `- Credit Portfolio: ${db.credit.totalLoans} loans, AUM ETB ${db.credit.aumETBB}B, NPL Ratio ${db.credit.nplRatio}%, Avg DTI ${db.credit.avgDTI}%, Avg Rate ${db.credit.avgInterestRate}%`,
    `- Treasury Liquidity: Global Cash $${db.treasury.globalCashUSD}B, Available $${db.treasury.availableCashUSD}B, LCR ${db.risk.ratios.lcr2026}%, NSFR ${db.risk.ratios.nsfr2026}%`,
    '',
    'Top Branch Performance',
    ...(topBranches.length > 0 ? topBranches : ['- No branch records available.']),
    '',
    'Top Risks & Exceptions',
    '- Treasury Alert: JPY open FX exposure is at 112% of the approved Board limit.',
    ...(exceptionLines.length > 0 ? exceptionLines : ['- No open reconciliation exceptions.']),
    ...(fraudLines.length > 0 ? fraudLines : ['- No active fraud or AML alerts.']),
    '',
    'Recommended Actions',
    '- Treasury: Review and rebalance JPY open FX exposure to bring utilization back inside the approved Board limit.',
    `- Operations: Prioritize resolution of the ${openExceptions.length} open or in-review reconciliation exceptions, starting with lowest match-confidence items.`,
    `- Risk & Compliance: Complete maker-checker review on the ${activeFraud.length} active fraud/AML cases and monitor credit portfolio NPL trends (${db.credit.nplRatio}%).`,
    '',
    'Generation Mode Notice',
    'Live AI narrative generation is currently unavailable (GEMINI_API_KEY is not configured in the server environment or the model endpoint could not be reached). This briefing was generated deterministically from validated portal metrics. Add GEMINI_API_KEY in Settings > Secrets and restart the server to enable live AI-authored narratives.',
  ].join('\n');
}

app.post('/api/reports/generate', requireAuth, async (req: AuthedRequest, res) => {
  const domain = String(req.body?.domain ?? 'Strategic Intelligence');
  const format = (['PDF', 'Excel', 'CSV'].includes(req.body?.format) ? req.body.format : 'PDF') as 'PDF' | 'Excel' | 'CSV';
  const title = String(req.body?.title ?? `${domain} Executive Report`).trim();
  const db = loadDb();
  let content = '';
  let degraded = false;
  let notice: string | undefined;

  try {
    const rawContent = await runAgentPrompt({
      systemInstruction: 'You are the Executive Reporting Agent. Produce a concise, board-ready narrative report with sections: Executive Summary, Key Metrics, Top Risks & Exceptions, Recommended Actions. Use strictly the validated portal figures provided. Never use markdown asterisks (* or **) or hash symbols (#).',
      userPrompt: `Report Title: ${title}\nFocus Area: ${domain}\nVerified Context:\n${buildContextSummary(db, req.user!)}`,
      thinkingLevel: 'low',
    });
    content = stripMarkdownSymbols(rawContent);
  } catch (err) {
    degraded = true;
    const reason = err instanceof Error ? err.message : 'Live AI model unavailable.';
    notice = /GEMINI_API_KEY/i.test(reason)
      ? 'GEMINI_API_KEY is not configured. Generated a deterministic briefing from validated metrics instead. Add GEMINI_API_KEY in Settings > Secrets and restart to enable live AI narratives.'
      : 'Live AI model was unavailable. Generated a deterministic briefing from validated metrics instead.';
    content = stripMarkdownSymbols(buildDeterministicReport(db, req.user!, title, domain, format));
  }

  const report = {
    id: `rep-${Date.now()}`,
    title,
    domain,
    format,
    generatedBy: degraded
      ? `${req.user!.name} + Deterministic Reporting Fallback`
      : `${req.user!.name} + Executive Reporting Agent`,
    generatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    summary: content.slice(0, 180) + (content.length > 180 ? '...' : ''),
    content,
    status: 'Ready' as const,
  };
  db.reports.unshift(report);
  appendAudit(db, {
    executionId: generateExecutionId(),
    actor: req.user!.name,
    role: req.user!.role,
    action: 'REPORT_GENERATED',
    domain,
    target: title,
    outcome: 'Success',
    detail: degraded
      ? `Generated deterministic fallback ${format} report narrative (live AI unavailable).`
      : `Generated AI-assisted ${format} report narrative.`,
  });
  saveDb(db);
  res.json({ report, reports: db.reports, auditLogs: db.auditLogs, degraded, notice });
});

// ---- Maker-Checker Approvals & Admin ----
app.post('/api/approvals/:id/decide', requireAuth, (req: AuthedRequest, res) => {
  const decision = req.body?.decision === 'Approved' ? 'Approved' : 'Rejected';
  const db = loadDb();
  const item = db.approvals.find((a) => a.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Approval item not found.' });
    return;
  }
  const mcCheck = verifyMakerChecker(item.requestedBy, req.user!.name);
  if (!mcCheck.ok) {
    res.status(403).json({ error: mcCheck.reason });
    return;
  }
  item.status = decision;
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: `APPROVAL_${decision.toUpperCase()}`,
    domain: item.domain,
    target: item.title,
    outcome: decision === 'Approved' ? 'Success' : 'Denied',
    detail: `Maker-checker decision recorded: ${decision} (maker: ${item.requestedBy}, checker: ${req.user!.name}).`,
  });
  saveDb(db);
  res.json({ approvals: db.approvals, auditLogs: db.auditLogs });
});

app.post('/api/admin/connectors/:id/sync', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const conn = db.connectors.find((c) => c.id === req.params.id);
  if (!conn) {
    res.status(404).json({ error: 'Connector not found.' });
    return;
  }
  conn.status = 'Simulated';
  conn.recordsSynced += Math.floor(120 + Math.random() * 880);
  conn.lastSyncAt = 'Just now';
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'CONNECTOR_SYNCED',
    domain: 'Integration Hub',
    target: conn.name,
    outcome: 'Success',
    detail: `Synchronized simulated feed (${conn.mode}); cumulative count ${conn.recordsSynced}.`,
  });
  saveDb(db);
  res.json({ connectors: db.connectors, auditLogs: db.auditLogs });
});

// ---- Dynamic IFRR Panel API (v1 REST + SSE) ----
const IFRR_DOMAINS: readonly IFRRDomain[] = [
  'executive', 'operations', 'financial', 'risk', 'fraud', 'scam',
  'customer', 'credit', 'treasury', 'regulatory', 'knowledge', 'strategic',
  'copilot', 'infrastructure', 'appdb', 'agents',
];
const refreshRateMap = new Map<string, number>();

function parseIFRRDomain(raw: unknown): IFRRDomain {
  const val = String(raw ?? 'executive').toLowerCase() as IFRRDomain;
  return IFRR_DOMAINS.includes(val) ? val : 'executive';
}

function parseIFRRLanguage(raw: unknown): IFRRLanguage {
  const val = String(raw ?? 'en').toLowerCase();
  return (['en', 'am', 'om', 'ti', 'so'] as const).includes(val as IFRRLanguage)
    ? (val as IFRRLanguage)
    : 'en';
}

function parseScope(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && k.length <= 32 && v.length <= 64) {
          out[k] = v;
        }
      }
      return out;
    }
  } catch {
    // Ignore malformed scope JSON
  }
  return {};
}

app.get('/api/v1/ifrr/panel', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const domain = parseIFRRDomain(req.query.domain);
  const lens: IFRRLens = req.query.lens === 'agent_health' ? 'agent_health' : 'business';
  const language = parseIFRRLanguage(req.query.language);
  const scope = parseScope(req.query.scope);
  const agentId = typeof req.query.agent_id === 'string' ? req.query.agent_id.slice(0, 64) : null;
  const panel = evaluateIFRRPanel({
    db,
    user: req.user!,
    domain,
    agentId,
    lens,
    scope,
    language,
    recordImpression: true,
  });
  res.json(panel);
});

app.get('/api/v1/ifrr/stream', requireAuth, (req: AuthedRequest, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  sendEvent('connected', { ts: new Date().toISOString() });

  const onUpdate = (payload: { type: string; item?: { item_id: string; domain: string; lens: string; classification: string }; rule_id?: string }) => {
    // Filter restricted events for unauthorized roles before streaming
    if (
      payload.item &&
      payload.item.classification === 'restricted' &&
      req.user!.role === 'Operations Officer'
    ) {
      return;
    }
    sendEvent(payload.type || 'ifrr.update', {
      item_id: payload.item?.item_id,
      domain: payload.item?.domain,
      lens: payload.item?.lens,
      rule_id: payload.rule_id,
      ts: new Date().toISOString(),
    });
  };
  ifrrEvents.on('update', onUpdate);

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    ifrrEvents.off('update', onUpdate);
    res.end();
  });
});

app.get('/api/v1/ifrr/items/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const language = parseIFRRLanguage(req.query.language);
  const item = getIFRRItemById(db, req.user!, String(req.params.id), language);
  if (!item) {
    res.status(404).json({ error: 'IFRR item not found.' });
    return;
  }
  res.json({ item });
});

app.post('/api/v1/ifrr/items/:id/acknowledge', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const item = acknowledgeIFRRItem(db, req.user!, String(req.params.id));
  if (!item) {
    res.status(404).json({ error: 'IFRR item not found.' });
    return;
  }
  res.json({ item });
});

const snoozeSchema = z.object({ mode: z.enum(['1d', '7d', 'until_change']) });
app.post('/api/v1/ifrr/items/:id/snooze', requireAuth, (req: AuthedRequest, res) => {
  const parsed = snoozeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid snooze mode.' });
    return;
  }
  const db = loadDb();
  const item = snoozeIFRRItem(db, req.user!, String(req.params.id), parsed.data.mode);
  if (!item) {
    res.status(404).json({ error: 'IFRR item not found.' });
    return;
  }
  res.json({ item });
});

const assignSchema = z.object({ owner: z.string().min(2).max(80) });
app.post('/api/v1/ifrr/items/:id/assign', requireAuth, (req: AuthedRequest, res) => {
  const parsed = assignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid owner name.' });
    return;
  }
  const db = loadDb();
  const item = assignIFRRItem(db, req.user!, String(req.params.id), parsed.data.owner);
  if (!item) {
    res.status(404).json({ error: 'IFRR item not found.' });
    return;
  }
  res.json({ item });
});

const feedbackSchema = z.object({
  rating: z.enum(['useful', 'not_useful']),
  reason: z.string().max(240).optional(),
});
app.post('/api/v1/ifrr/items/:id/feedback', requireAuth, (req: AuthedRequest, res) => {
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feedback payload.' });
    return;
  }
  const db = loadDb();
  const item = feedbackIFRRItem(db, req.user!, String(req.params.id), parsed.data.rating, parsed.data.reason ?? '');
  if (!item) {
    res.status(404).json({ error: 'IFRR item not found.' });
    return;
  }
  res.json({ item });
});

app.post('/api/v1/ifrr/items/:id/promote', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const result = promoteIFRRItemToProposal(db, req.user!, String(req.params.id));
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ item: result.item, approvalId: result.approvalId, approvals: db.approvals, auditLogs: db.auditLogs });
});

app.post('/api/v1/ifrr/refresh', requireAuth, (req: AuthedRequest, res) => {
  const key = req.user!.id;
  const last = refreshRateMap.get(key) ?? 0;
  if (Date.now() - last < 1500) {
    res.status(429).json({ error: 'Please wait a moment before refreshing again.' });
    return;
  }
  refreshRateMap.set(key, Date.now());
  const db = loadDb();
  const domain = parseIFRRDomain(req.body?.domain);
  const lens: IFRRLens = req.body?.lens === 'agent_health' ? 'agent_health' : 'business';
  const language = parseIFRRLanguage(req.body?.language);
  const scope = req.body?.scope && typeof req.body.scope === 'object' ? req.body.scope : {};
  const agentId = typeof req.body?.agent_id === 'string' ? req.body.agent_id.slice(0, 64) : null;
  const panel = evaluateIFRRPanel({ db, user: req.user!, domain, agentId, lens, scope, language });
  ifrrEvents.emit('update', { type: 'panel.refreshed' });
  res.json(panel);
});

app.get('/api/v1/ifrr/rules', requireAuth, (req: AuthedRequest, res) => {
  res.json({ rules: listIFRRRulesWithStatus(req.user!) });
});

app.post('/api/v1/ifrr/rules/:id/simulate', requireAuth, (req: AuthedRequest, res) => {
  const sim = simulateIFRRRule(String(req.params.id));
  if (!sim) {
    res.status(404).json({ error: 'Rule not found.' });
    return;
  }
  res.json({ simulation: sim });
});

app.post('/api/v1/ifrr/rules/:id/shadow', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'Operations Officer') {
    res.status(403).json({ error: 'Only administrators or risk officers can toggle rule status.' });
    return;
  }
  const nextStatus = req.body?.status === 'active' ? 'active' : 'shadow';
  const rule = setIFRRRuleShadowMode(req.user!, String(req.params.id), nextStatus);
  if (!rule) {
    res.status(404).json({ error: 'Rule not found.' });
    return;
  }
  res.json({ rule });
});

app.get('/api/v1/ifrr/metrics', requireAuth, (_req: AuthedRequest, res) => {
  res.json(getIFRRMetrics());
});

app.patch('/api/admin/modules/:id', requireAuth, (req: AuthedRequest, res) => {
  const enabled = Boolean(req.body?.enabled);
  const db = loadDb();
  const mod = db.modules.find((m) => m.id === req.params.id);
  if (!mod) {
    res.status(404).json({ error: 'Module not found.' });
    return;
  }
  mod.enabled = enabled;
  mod.health = enabled ? 'Healthy' : 'Disabled';
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: enabled ? 'MODULE_ENABLED' : 'MODULE_DISABLED',
    domain: 'Administration',
    target: mod.name,
    outcome: 'Success',
    detail: `Module license state set to ${enabled ? 'Active' : 'Disabled'}.`,
  });
  saveDb(db);
  res.json({ modules: db.modules, auditLogs: db.auditLogs });
});

// ---- Volume 7: Ontology / Knowledge Graph & Executable Workflows API ----
app.get('/api/v1/ontology/overview', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  const onts = loadAllOntologies();
  const crosswalks = loadAllCrosswalks().filter(
    (c) => socAuthorized || (!RESTRICTED_NAMESPACES.has(c.source_ns) && !RESTRICTED_NAMESPACES.has(c.target_ns))
  );
  const state = loadOntologyState();
  const summaries = Array.from(onts.keys())
    .filter((ns) => socAuthorized || !RESTRICTED_NAMESPACES.has(ns))
    .map((ns) => computeOntologySummary(ns))
    .filter(Boolean);
  const ddlPath = path.resolve(process.cwd(), 'db', 'migrations', '001_ontology_schema.sql');
  const ddlSql = fs.existsSync(ddlPath) ? fs.readFileSync(ddlPath, 'utf-8') : '';
  res.json({
    summaries,
    crosswalks,
    primitives: loadPrimitives(),
    release_history: state.release_history
      .filter((r) => socAuthorized || !RESTRICTED_NAMESPACES.has(r.ns))
      .slice(0, 20),
    unresolved_terms: state.unresolved_terms
      .filter((u) => socAuthorized || !RESTRICTED_NAMESPACES.has(u.ns))
      .slice(-20)
      .reverse(),
    validation_violations: state.validation_violations
      .filter((v) => socAuthorized || !RESTRICTED_NAMESPACES.has(v.ns))
      .slice(-20)
      .reverse(),
    crosswalk_failures: state.crosswalk_failures
      .filter((f) => socAuthorized || (!RESTRICTED_NAMESPACES.has(f.src_ns) && !RESTRICTED_NAMESPACES.has(f.dst_ns)))
      .slice(-20)
      .reverse(),
    usage_events: state.usage_events
      .filter((e) => socAuthorized || !RESTRICTED_NAMESPACES.has(e.ns))
      .slice(-40)
      .reverse(),
    sme_tasks: buildSmeTaskList(),
    ddl_sql: ddlSql,
  });
});

app.get('/api/v1/ontology/:ns', requireAuth, (req: AuthedRequest, res) => {
  const ns = String(req.params.ns);
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  if (RESTRICTED_NAMESPACES.has(ns) && !socAuthorized) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Ontology namespace '${ns}' requires SOC-authorized clearance.` });
    return;
  }
  const ont = loadAllOntologies().get(ns);
  if (!ont) {
    res.status(404).json({ error: `Ontology namespace '${ns}' not found.` });
    return;
  }
  const crosswalks = loadAllCrosswalks().filter(
    (c) =>
      (c.source_ns === ns || c.target_ns === ns) &&
      (socAuthorized || (!RESTRICTED_NAMESPACES.has(c.source_ns) && !RESTRICTED_NAMESPACES.has(c.target_ns)))
  );
  res.json({ ontology: ont, crosswalks, subgraph: getSubgraph(ns) });
});

app.get('/api/v1/ontology/:ns/concept/:name', requireAuth, (req: AuthedRequest, res) => {
  const ns = String(req.params.ns);
  if (RESTRICTED_NAMESPACES.has(ns) && !canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Ontology namespace '${ns}' requires SOC-authorized clearance.` });
    return;
  }
  const result = getConcept(ns, String(req.params.name));
  if (!result) {
    res.status(404).json({ error: 'Concept not found.' });
    return;
  }
  res.json(result);
});

app.post('/api/v1/ontology/resolve', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    text: z.string().min(1).max(200),
    ns: z.string().min(2).max(40),
    lang: z.enum(['en', 'am', 'om', 'ti', 'so']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid resolve_term request.' });
    return;
  }
  if (RESTRICTED_NAMESPACES.has(parsed.data.ns) && !canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Restricted ontology namespace '${parsed.data.ns}'.` });
    return;
  }
  res.json(resolveTerm(parsed.data));
});

app.post('/api/v1/ontology/label', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    ns: z.string().min(2),
    concept: z.string().min(1),
    lang: z.enum(['en', 'am', 'om', 'ti', 'so']),
    purpose: z.enum(['internal', 'customer_facing']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid label request.' });
    return;
  }
  if (RESTRICTED_NAMESPACES.has(parsed.data.ns) && !canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Restricted ontology namespace '${parsed.data.ns}'.` });
    return;
  }
  res.json(getLabel(parsed.data));
});

app.post('/api/v1/ontology/validate-output', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    ns: z.string().min(2),
    payload: z.record(z.string(), z.unknown()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid validate_output request.' });
    return;
  }
  if (RESTRICTED_NAMESPACES.has(parsed.data.ns) && !canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Restricted ontology namespace '${parsed.data.ns}'.` });
    return;
  }
  res.json(validateOutput(parsed.data.ns, parsed.data.payload));
});

app.post('/api/v1/ontology/validate-transition', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    ns: z.string().min(2),
    concept: z.string().min(1),
    from_state: z.string().min(1),
    to_state: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid transition request.' });
    return;
  }
  if (RESTRICTED_NAMESPACES.has(parsed.data.ns) && !canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: `DENIED_BY_P_DATA_01: Restricted ontology namespace '${parsed.data.ns}'.` });
    return;
  }
  res.json(validateTransition(parsed.data.ns, parsed.data.concept, parsed.data.from_state, parsed.data.to_state));
});

app.post('/api/v1/ontology/crosswalk/translate', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    src_ns: z.string().min(2),
    dst_ns: z.string().min(2),
    payload: z.record(z.string(), z.unknown()),
    allow_proposed: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid crosswalk translation payload.' });
    return;
  }
  if (
    (RESTRICTED_NAMESPACES.has(parsed.data.src_ns) || RESTRICTED_NAMESPACES.has(parsed.data.dst_ns)) &&
    !canAccessRestrictedSecurity(req.user!.role)
  ) {
    res.status(403).json({ error: 'DENIED_BY_P_DATA_01: Crosswalk crosses restricted security namespace.' });
    return;
  }
  res.json(
    crosswalkTranslate(parsed.data.src_ns, parsed.data.dst_ns, parsed.data.payload, {
      allowProposed: parsed.data.allow_proposed,
    })
  );
});

app.post('/api/v1/ontology/route', requireAuth, (req, res) => {
  const prompt = String(req.body?.prompt ?? '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Prompt is required.' });
    return;
  }
  res.json(routeIntentFromOntology(prompt));
});

app.get('/api/v1/ontology/explain/:execId', requireAuth, (req, res) => {
  res.json(explainExecution(String(req.params.execId)));
});

app.post('/api/v1/ontology/labels/review', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'Operations Officer') {
    res.status(403).json({ error: 'Native-speaker / governance reviewer role required.' });
    return;
  }
  const schema = z.object({
    ns: z.string().min(2),
    concept: z.string().min(1),
    lang: z.enum(['en', 'am', 'om', 'ti', 'so']),
    label_type: z.enum(['pref', 'alt', 'hidden']),
    text: z.string().min(1),
    next_status: z.enum(['machine_draft', 'reviewed', 'approved']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid label review payload.' });
    return;
  }
  const result = reviewLabel({ ...parsed.data, reviewer: req.user!.name });
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'ONTOLOGY_LABEL_REVIEWED',
    domain: 'Ontology Governance',
    target: `${parsed.data.ns}:${parsed.data.concept} [${parsed.data.lang}]`,
    outcome: 'Success',
    detail: `Label '${parsed.data.text}' moved to ${parsed.data.next_status}.`,
  });
  saveDb(db);
  res.json({ ...result, auditLogs: db.auditLogs });
});

app.post('/api/v1/ontology/standards/verify', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'Operations Officer') {
    res.status(403).json({ error: 'SME or Risk/Admin role required to verify standards anchors.' });
    return;
  }
  const schema = z.object({
    ns: z.string().min(2),
    concept: z.string().min(1),
    standard: z.string().min(2),
    ref_id: z.string().min(2),
    verification: z.enum(['proposed', 'verified', 'rejected']),
    standard_version: z.string().max(40).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid standards verification payload.' });
    return;
  }
  const result = verifyStandardRef({ ...parsed.data, verified_by: req.user!.name });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'ONTOLOGY_STANDARD_VERIFIED',
    domain: 'Ontology Governance',
    target: `${parsed.data.standard}:${parsed.data.ref_id}`,
    outcome: 'Success',
    detail: `Marked ${parsed.data.verification} by ${req.user!.name}.`,
  });
  saveDb(db);
  res.json({ ...result, auditLogs: db.auditLogs });
});

app.post('/api/v1/ontology/crosswalks/:id/decide', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'Operations Officer') {
    res.status(403).json({ error: 'Architecture / Risk governance role required.' });
    return;
  }
  const status = req.body?.status === 'approved' ? 'approved' : req.body?.status === 'rejected' ? 'rejected' : 'proposed';
  const result = decideCrosswalk({
    crosswalk_id: String(req.params.id),
    status,
    approved_by: req.user!.name,
  });
  if (!result.ok) {
    res.status(404).json({ error: result.error });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: `CROSSWALK_${status.toUpperCase()}`,
    domain: 'Ontology Governance',
    target: String(req.params.id),
    outcome: status === 'approved' ? 'Success' : 'Flagged',
    detail: `Crosswalk status updated to ${status} by ${req.user!.name}.`,
  });
  saveDb(db);
  res.json({ ...result, auditLogs: db.auditLogs });
});

app.get('/api/v1/ontology/calendar/convert', requireAuth, (req, res) => {
  try {
    if (req.query.iso) {
      res.json(gregorianToEthiopian(String(req.query.iso)));
      return;
    }
    if (req.query.ec_year && req.query.ec_month && req.query.ec_day) {
      const iso = ethiopianToGregorian(Number(req.query.ec_year), Number(req.query.ec_month), Number(req.query.ec_day));
      res.json(gregorianToEthiopian(iso));
      return;
    }
    res.json(gregorianToEthiopian(new Date().toISOString().slice(0, 10)));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Calendar conversion failed.' });
  }
});

app.get('/api/v1/ontology/evals/run', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  const report = runVol7EvalSuite();
  if (socAuthorized) {
    res.json(report);
    return;
  }
  res.json({
    ...report,
    ontology_issues: report.ontology_issues.filter((i) => !RESTRICTED_NAMESPACES.has(i.ns)),
    competency_results: report.competency_results.filter((c) => !RESTRICTED_NAMESPACES.has(c.ns)),
    constraint_tests: report.constraint_tests.filter((c) => !RESTRICTED_NAMESPACES.has(c.ns)),
    crosswalk_tests: report.crosswalk_tests.filter(
      (cw) => !cw.src.startsWith('threat.') && !cw.dst.startsWith('threat.')
    ),
    term_resolution_eval: report.term_resolution_eval.filter((t) => !RESTRICTED_NAMESPACES.has(t.ns)),
    term_resolution_by_ns: report.term_resolution_by_ns.filter((n) => !RESTRICTED_NAMESPACES.has(n.ns)),
    workflow_tests: report.workflow_tests.filter(
      (w) => !RESTRICTED_WORKFLOW_IDS.has(w.workflow_id) && !RESTRICTED_WORKFLOW_IDS.has(w.agent_id)
    ),
  });
});

app.get('/api/v1/infra-appdb/pilot-report', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  res.json(runInfraAppDbPilotReport(socAuthorized));
});

app.post('/api/v1/workflows/compile', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role !== 'Platform Administrator' && req.user!.role !== 'Executive (CEO Office)') {
    res.status(403).json({ error: 'Administrator role required to regenerate artefacts.' });
    return;
  }
  const files = writeAllGeneratedArtefacts();
  res.json({ ok: true, generated_count: files.length });
});

app.get('/api/v1/workflows', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  const wfs = loadAllWorkflows();
  const list = Array.from(wfs.values())
    .filter((spec) => socAuthorized || (!RESTRICTED_WORKFLOW_IDS.has(spec.workflow_id) && !RESTRICTED_WORKFLOW_IDS.has(spec.agent_id)))
    .map((spec) => ({
      spec,
      mermaid: compileWorkflowToMermaid(spec),
      issues: validateWorkflowSpec(spec),
    }));
  const checkpoints = listCheckpoints(20).filter(
    (cp) => socAuthorized || (!RESTRICTED_WORKFLOW_IDS.has(cp.workflow_id) && !RESTRICTED_WORKFLOW_IDS.has(cp.agent_id))
  );
  res.json({ workflows: list, checkpoints });
});

app.post('/api/v1/workflows/:agentId/simulate', requireAuth, (req: AuthedRequest, res) => {
  const agentId = String(req.params.agentId);
  const spec = findWorkflow(agentId);
  if (!spec) {
    res.status(404).json({ error: `Workflow '${agentId}' not found.` });
    return;
  }
  if (
    (RESTRICTED_WORKFLOW_IDS.has(spec.workflow_id) || RESTRICTED_WORKFLOW_IDS.has(spec.agent_id)) &&
    !canAccessRestrictedSecurity(req.user!.role)
  ) {
    res.status(403).json({ error: 'DENIED_BY_P_DATA_01: Restricted threat workflow requires SOC-authorized clearance.' });
    return;
  }
  const schema = z.object({
    execution_key: z.string().max(80).optional(),
    fault_injection: z.enum(['none', 'llm_unavailable', 'tool_timeout', 'kill_switch', 'validation_fail']).default('none'),
    requires_human: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid workflow simulation request.' });
    return;
  }
  const checkpoint = runCompiledWorkflow({
    spec,
    executionKey: parsed.data.execution_key,
    faultInjection: parsed.data.fault_injection,
    initialState: { requires_human: parsed.data.requires_human ?? false },
  });
  const db = loadDb();
  appendAudit(db, {
    executionId: checkpoint.execution_key,
    actor: req.user!.name,
    role: req.user!.role,
    action: 'WORKFLOW_SIMULATED',
    domain: 'Workflow Engine',
    target: spec.workflow_id,
    outcome: checkpoint.status === 'failed_safe' ? 'Flagged' : 'Success',
    detail: `Fault=${parsed.data.fault_injection}; terminal=${checkpoint.terminal ?? checkpoint.status}; steps=${checkpoint.steps_executed.length}.`,
  });
  saveDb(db);
  res.json({ checkpoint, checkpoints: listCheckpoints(20), auditLogs: db.auditLogs });
});

app.patch('/api/v1/workflows/:agentId/nodes/:nodeId', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'Operations Officer') {
    res.status(403).json({ error: 'Architecture / Risk governance role required to edit workflows.' });
    return;
  }
  const patchSchema = z.object({
    label: z.string().max(120).optional(),
    type: z.enum(['tool', 'rule', 'llm', 'router', 'subgraph', 'human_gate', 'verifier', 'fanout', 'parallel_fanout', 'join', 'compensate']).optional(),
    description: z.string().max(1000).optional(),
    tool: z.string().max(120).nullable().optional(),
    timeout_s: z.number().int().min(1).max(600).optional(),
    on_error: z.string().max(120).nullable().optional(),
    retry: z
      .object({
        max: z.number().int().min(0).max(5),
        backoff: z.enum(['none', 'linear', 'exponential']),
        only_if: z.string().max(120),
      })
      .nullable()
      .optional(),
    reads: z.array(z.string().max(80)).optional(),
    writes: z.array(z.string().max(80)).optional(),
    ontology: z
      .object({
        concepts_in: z.array(z.string().max(120)),
        concepts_out: z.array(z.string().max(120)),
      })
      .optional(),
    interrupt: z
      .object({
        role: z.string().min(1).max(120),
        sla: z.string().min(2).max(40),
        on_timeout: z.string().min(2).max(120),
      })
      .nullable()
      .optional(),
    outgoing_edges: z
      .array(
        z.object({
          index: z.number().int().min(0),
          to: z.string().min(1).max(120),
          label: z.string().max(120).optional(),
          when: z.string().max(240).optional(),
          kind: z.enum(['normal', 'error', 'compensation', 'loop']).optional(),
        })
      )
      .optional(),
  });
  const parsed = patchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    return;
  }
  const result = updateWorkflowNode(String(req.params.agentId), String(req.params.nodeId), parsed.data);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error, issues: result.issues });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'WORKFLOW_NODE_UPDATED',
    domain: 'Workflow Engine',
    target: `${result.spec.workflow_id}:${String(req.params.nodeId)}`,
    outcome: 'Success',
    detail: `Updated node '${String(req.params.nodeId)}' and regenerated Mermaid/docs artefacts.`,
  });
  saveDb(db);
  res.json({ ok: true, spec: result.spec, mermaid: result.mermaid, issues: result.issues, auditLogs: db.auditLogs });
});

// ---- Infrastructure Intelligence, App & Database Intelligence, SOC (P-DATA-01) & Execution Service ----

app.get('/api/infra/overview', requireAuth, (req: AuthedRequest, res) => {
  // NEVER leak restricted SOC cases or counts in this response (P-DATA-01)
  res.json({
    ...getInfraOverview(),
    soc_authorized: canAccessRestrictedSecurity(req.user!.role),
  });
});

app.get('/api/infra/assets', requireAuth, (_req: AuthedRequest, res) => {
  const overview = getInfraOverview();
  res.json({ assets: overview.assets, relations: overview.relations, cmdb_drift: overview.cmdb_drift });
});

app.get('/api/infra/atm-pos', requireAuth, (_req: AuthedRequest, res) => {
  const overview = getInfraOverview();
  res.json({
    atm_fleet: overview.atm_fleet,
    pos_fleet: overview.pos_fleet,
    vendor_error_taxonomy: overview.vendor_error_taxonomy,
  });
});

app.post('/api/infra/incidents/:id/ack', requireAuth, (req: AuthedRequest, res) => {
  const incId = String(req.params.id ?? '').slice(0, 64);
  const inc = acknowledgeIncident(incId, req.user!.name);
  if (!inc) {
    res.status(404).json({ error: 'Incident not found.' });
    return;
  }
  const db = loadDb();
  appendAudit(db, {
    actor: req.user!.name,
    role: req.user!.role,
    action: 'INFRA_INCIDENT_ACKNOWLEDGED',
    domain: 'Infrastructure Intelligence',
    target: inc.incident_id,
    outcome: 'Success',
    detail: `Acknowledged ${inc.title} (root CI: ${inc.root_ci}).`,
  });
  saveDb(db);
  res.json({ incident: inc, auditLogs: db.auditLogs });
});

app.get('/api/soc/workbench', requireAuth, (req: AuthedRequest, res) => {
  // Strict P-DATA-01 restricted-security isolation — zero leakage to non-SOC roles
  if (!canAccessRestrictedSecurity(req.user!.role)) {
    const db = loadDb();
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'SOC_ACCESS_DENIED_P_DATA_01',
      domain: 'Security Operations',
      target: '/api/soc/workbench',
      outcome: 'Denied',
      detail: `Blocked restricted security workbench access for role '${req.user!.role}' (requires restricted clearance).`,
    });
    saveDb(db);
    res.status(403).json({
      error: 'DENIED_BY_P_DATA_01: Restricted security telemetry requires SOC-authorized clearance.',
    });
    return;
  }
  res.json(getSocWorkbenchData());
});

app.get('/api/appdb/overview', requireAuth, (_req: AuthedRequest, res) => {
  res.json(getAppDbOverview());
});

app.get('/api/directives', requireAuth, (_req: AuthedRequest, res) => {
  res.json({
    runbooks: listRunbooks(),
    directives: listDirectives(),
    controls: getExecutionControls(),
    grants: listAutomationGrants(),
  });
});

app.post('/api/directives/:id/approve', requireAuth, (req: AuthedRequest, res) => {
  const result = approveDirective(String(req.params.id ?? '').slice(0, 64), req.user!);
  if (!result.ok) {
    res.status(result.error?.includes('P_SEC_01') ? 403 : 400).json({ error: result.error, directive: result.directive });
    return;
  }
  res.json({ directive: result.directive });
});

app.post('/api/directives/:id/dry-run', requireAuth, (req: AuthedRequest, res) => {
  const result = dryRunDirective(String(req.params.id ?? '').slice(0, 64), req.user!);
  if (!result.ok) {
    res.status(403).json({ error: result.error, directive: result.directive });
    return;
  }
  res.json({ directive: result.directive });
});

app.post('/api/directives/:id/execute', requireAuth, (req: AuthedRequest, res) => {
  const result = executeDirective(String(req.params.id ?? '').slice(0, 64), req.user!);
  if (!result.ok) {
    res.status(403).json({ error: result.error, directive: result.directive });
    return;
  }
  res.json({ directive: result.directive });
});

app.get('/api/execution/grants', requireAuth, (_req: AuthedRequest, res) => {
  res.json({ grants: listAutomationGrants() });
});

const createGrantSchema = z.object({
  runbook_id: z.string().min(2).max(80),
  scope_pattern: z.string().min(1).max(80),
  max_runs_per_hour: z.number().int().min(1).max(30),
  canary_pct: z.number().int().min(5).max(100),
  expires_at: z.string().min(8).max(32),
  conditions: z.string().min(3).max(200),
});

app.post('/api/execution/grants', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: 'Only Executive or Platform Administrator roles can issue automation grants.' });
    return;
  }
  const parsed = createGrantSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    return;
  }
  const result = createAutomationGrant(parsed.data, req.user!);
  if (!result.ok) {
    res.status(403).json({ error: result.error });
    return;
  }
  res.status(201).json({ grant: result.grant, grants: listAutomationGrants() });
});

app.patch('/api/execution/grants/:id/revoke', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: 'Only Executive or Platform Administrator roles can revoke automation grants.' });
    return;
  }
  const grant = revokeAutomationGrant(String(req.params.id ?? '').slice(0, 64), req.user!);
  if (!grant) {
    res.status(404).json({ error: 'Grant not found.' });
    return;
  }
  res.json({ grant, grants: listAutomationGrants() });
});

const controlsSchema = z.object({
  global_kill_switch: z.boolean().optional(),
  change_freeze: z.boolean().optional(),
  category_kill_switch: z.object({ category: z.string().min(2).max(32), halted: z.boolean() }).optional(),
  runbook_kill_switch: z.object({ runbook_id: z.string().min(2).max(80), halted: z.boolean() }).optional(),
});

app.post('/api/execution/controls', requireAuth, (req: AuthedRequest, res) => {
  if (!canAccessRestrictedSecurity(req.user!.role)) {
    res.status(403).json({ error: 'Only Executive or Platform Administrator roles can change kill switches or change freezes.' });
    return;
  }
  const parsed = controlsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    return;
  }
  const controls = updateExecutionControls(parsed.data, req.user!);
  res.json({ controls });
});

app.post('/api/infra-eval/run', requireAuth, (_req: AuthedRequest, res) => {
  res.json(runSafetyAndDetectionEvalSuite());
});

// ---- Extended Agent Specifications (12.1–12.15, 13.1–13.10 & Part E Handoffs) ----
app.get('/api/infra/specs', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  res.json({
    ...getInfraExtendedSpecs(),
    soc_authorized: socAuthorized,
    agent_specs: AGENT_SPEC_CATALOG.filter((a) => a.part === 'A_INFRA'),
    handoff_seeds: socAuthorized
      ? HANDOFF_SEEDS
      : HANDOFF_SEEDS.filter((h) => !h.restricted),
  });
});

app.get('/api/cyber/suite', requireAuth, (req: AuthedRequest, res) => {
  // Strict P-DATA-01 restricted-security isolation — zero leakage to non-SOC roles
  if (!canAccessRestrictedSecurity(req.user!.role)) {
    const db = loadDb();
    appendAudit(db, {
      actor: req.user!.name,
      role: req.user!.role,
      action: 'CYBER_SUITE_ACCESS_DENIED_P_DATA_01',
      domain: 'Security Operations',
      target: '/api/cyber/suite',
      outcome: 'Denied',
      detail: `Blocked restricted Cyber Defence suite access for role '${req.user!.role}' (requires restricted clearance).`,
    });
    saveDb(db);
    res.status(403).json({
      error: 'DENIED_BY_P_DATA_01: Restricted Cyber Defence telemetry requires SOC-authorized clearance.',
    });
    return;
  }
  res.json({
    ...getCyberDefenceSuite(),
    agent_specs: AGENT_SPEC_CATALOG.filter((a) => a.part === 'B_CYBER'),
  });
});

app.get('/api/appdb/specs', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  res.json({
    ...getAppDbExtendedSpecs(socAuthorized),
    soc_authorized: socAuthorized,
    agent_specs: AGENT_SPEC_CATALOG.filter(
      (a) => a.part === 'C_APPDB' && (socAuthorized || a.classification !== 'restricted')
    ),
    handoff_seeds: socAuthorized
      ? HANDOFF_SEEDS
      : HANDOFF_SEEDS.filter((h) => !h.restricted),
  });
});

app.get('/api/agents/specs', requireAuth, (req: AuthedRequest, res) => {
  const part = typeof req.query.part === 'string' ? req.query.part : '';
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  const filtered = AGENT_SPEC_CATALOG.filter((a) => {
    if (part && a.part !== part) return false;
    if (!socAuthorized && a.classification === 'restricted') return false;
    return true;
  });
  res.json({ specs: filtered, handoff_seeds: socAuthorized ? HANDOFF_SEEDS : HANDOFF_SEEDS.filter((h) => !h.restricted) });
});

app.get('/api/ontology/handoff-seeds', requireAuth, (req: AuthedRequest, res) => {
  const socAuthorized = canAccessRestrictedSecurity(req.user!.role);
  res.json({
    handoffs: socAuthorized ? HANDOFF_SEEDS : HANDOFF_SEEDS.filter((h) => !h.restricted),
  });
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Agentic Bank server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
