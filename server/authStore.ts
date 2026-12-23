import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AuthUser, UserRole } from '../src/types/banking.ts';

const USERS_FILE = path.resolve(process.cwd(), 'data', 'users.json');
const DEFAULT_AVATAR_EXEC = '/src/assets/images/avatar_sara_alemu_1797792767035.jpg';
const DEFAULT_AVATAR_OPS = '/src/assets/images/avatar_dawit_bekele_1797792768957.jpg';

const SCRYPT_KEY_LEN = 64;
const SCRYPT_COST = 16384;
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_WINDOW_MS = 10 * 60 * 1000;

export interface StoredUserRecord {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  title: string;
  avatarUrl: string;
  permissions: string[];
  active: boolean;
  passwordSalt: string;
  passwordHash: string;
  passwordSet: boolean;
  createdAt: string;
}

export interface PublicDirectoryUser extends AuthUser {
  username: string;
  phone: string;
  active: boolean;
  passwordSet: boolean;
  createdAt: string;
}

interface ThrottleEntry {
  attempts: number;
  resetAt: number;
}

const failedLoginAttempts = new Map<string, ThrottleEntry>();
let usersCache: StoredUserRecord[] | null = null;

export function rolePermissions(role: UserRole): string[] {
  switch (role) {
    case 'Executive (CEO Office)':
    case 'Platform Administrator':
      return ['*'];
    case 'Risk & Compliance Officer':
      return ['executive', 'risk', 'fraud', 'credit', 'regulatory', 'knowledge', 'copilot', 'reports'];
    case 'Operations Officer':
    default:
      return ['executive', 'operations', 'knowledge', 'copilot', 'reports'];
  }
}

export function roleDefaults(role: UserRole): { department: string; title: string; avatarUrl: string } {
  switch (role) {
    case 'Executive (CEO Office)':
      return {
        department: 'Executive Office',
        title: 'Chief Executive Officer',
        avatarUrl: DEFAULT_AVATAR_EXEC,
      };
    case 'Platform Administrator':
      return {
        department: 'Enterprise AI Platform',
        title: 'Platform Architect',
        avatarUrl: DEFAULT_AVATAR_OPS,
      };
    case 'Risk & Compliance Officer':
      return {
        department: 'Enterprise Risk & AML',
        title: 'Chief Risk Officer',
        avatarUrl: DEFAULT_AVATAR_EXEC,
      };
    case 'Operations Officer':
    default:
      return {
        department: 'Operations & Reconciliation',
        title: 'Head of Reconciliation',
        avatarUrl: DEFAULT_AVATAR_OPS,
      };
  }
}

const SEED_DIRECTORY_PROFILES: Omit<
  StoredUserRecord,
  'passwordSalt' | 'passwordHash' | 'passwordSet' | 'createdAt'
>[] = [
  {
    id: 'usr-ceo',
    username: 'sara.alemu',
    name: 'Sara Alemu',
    email: 'sara.alemu@awashbank.example',
    phone: '+251-11-557-0101',
    role: 'Executive (CEO Office)',
    department: 'Executive Office',
    title: 'Chief Executive Officer',
    avatarUrl: DEFAULT_AVATAR_EXEC,
    permissions: ['*'],
    active: true,
  },
  {
    id: 'usr-ops',
    username: 'dawit.bekele',
    name: 'Dawit Bekele',
    email: 'dawit.bekele@awashbank.example',
    phone: '+251-11-557-0102',
    role: 'Operations Officer',
    department: 'Operations & Reconciliation',
    title: 'Head of Reconciliation',
    avatarUrl: DEFAULT_AVATAR_OPS,
    permissions: rolePermissions('Operations Officer'),
    active: true,
  },
  {
    id: 'usr-risk',
    username: 'selam.girma',
    name: 'Selamawit Girma',
    email: 'selam.girma@awashbank.example',
    phone: '+251-11-557-0103',
    role: 'Risk & Compliance Officer',
    department: 'Enterprise Risk & AML',
    title: 'Chief Risk Officer',
    avatarUrl: DEFAULT_AVATAR_EXEC,
    permissions: rolePermissions('Risk & Compliance Officer'),
    active: true,
  },
  {
    id: 'usr-admin',
    username: 'yohannes.t',
    name: 'Yohannes Tesfaye',
    email: 'yohannes.t@awashbank.example',
    phone: '+251-11-557-0104',
    role: 'Platform Administrator',
    department: 'Enterprise AI Platform',
    title: 'Platform Architect',
    avatarUrl: DEFAULT_AVATAR_OPS,
    permissions: ['*'],
    active: true,
  },
];

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, { N: SCRYPT_COST });
  return { salt, hash: derived.toString('hex') };
}

export function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  if (!salt || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN, { N: SCRYPT_COST });
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyEnvSecret(envValue: string | undefined, input: string): boolean {
  const configured = envValue?.trim();
  if (!configured) return false;
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim());
}

export function toPublicAuthUser(record: StoredUserRecord): AuthUser {
  return {
    id: record.id,
    username: record.username,
    name: record.name,
    email: record.email,
    phone: record.phone,
    role: record.role,
    department: record.department,
    title: record.title,
    avatarUrl: record.avatarUrl,
    permissions: record.permissions,
  };
}

export function toDirectoryUser(record: StoredUserRecord): PublicDirectoryUser {
  return {
    ...toPublicAuthUser(record),
    username: record.username,
    phone: record.phone,
    active: record.active,
    passwordSet: record.passwordSet,
    createdAt: record.createdAt,
  };
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '.');
}

function loadUsers(): StoredUserRecord[] {
  if (usersCache) return usersCache;
  let loaded: StoredUserRecord[] | null = null;
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        loaded = (parsed as Partial<StoredUserRecord>[]).map((u) => {
          const fallbackEmail = (u.email || `${u.id || 'user'}@awashbank.example`).toLowerCase();
          const fallbackUsername = u.username ? normalizeUsername(u.username) : fallbackEmail.split('@')[0];
          const role = (u.role || 'Operations Officer') as UserRole;
          const defaults = roleDefaults(role);
          return {
            id: u.id || `usr-${crypto.randomBytes(8).toString('hex')}`,
            username: fallbackUsername,
            name: u.name || fallbackUsername,
            email: fallbackEmail,
            phone: u.phone || '',
            role,
            department: u.department || defaults.department,
            title: u.title || defaults.title,
            avatarUrl: u.avatarUrl || defaults.avatarUrl,
            permissions: Array.isArray(u.permissions) ? u.permissions : rolePermissions(role),
            active: u.active !== false,
            passwordSalt: u.passwordSalt || '',
            passwordHash: u.passwordHash || '',
            passwordSet: Boolean(u.passwordHash && u.passwordSalt),
            createdAt: u.createdAt || new Date().toISOString(),
          };
        });
      }
    }
  } catch {
    loaded = null;
  }

  if (!loaded) {
    const now = new Date().toISOString();
    loaded = SEED_DIRECTORY_PROFILES.map((profile) => ({
      ...profile,
      passwordSalt: '',
      passwordHash: '',
      passwordSet: false,
      createdAt: now,
    }));
    persistUsers(loaded);
  } else {
    usersCache = loaded;
  }

  return usersCache!;
}

function persistUsers(users: StoredUserRecord[]) {
  const dir = path.dirname(USERS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  usersCache = users;
  const tmpFile = `${USERS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(users, null, 2), 'utf-8');
  fs.renameSync(tmpFile, USERS_FILE);
}

export function listDirectoryUsers(): PublicDirectoryUser[] {
  return loadUsers().map(toDirectoryUser);
}

export function listDirectoryRosterSummary(): {
  username: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  active: boolean;
  passwordSet: boolean;
}[] {
  return loadUsers().map((u) => ({
    username: u.username,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    active: u.active,
    passwordSet: u.passwordSet,
  }));
}

export function needsInitialPasswordSetup(): boolean {
  return !loadUsers().some((u) => u.passwordSet);
}

export function findUserByIdentifier(identifier: string): StoredUserRecord | null {
  const norm = identifier.trim().toLowerCase();
  return (
    loadUsers().find(
      (u) => u.email.toLowerCase() === norm || u.username.toLowerCase() === norm
    ) ?? null
  );
}

export function findUserById(userId: string): StoredUserRecord | null {
  return loadUsers().find((u) => u.id === userId) ?? null;
}

export function activateInitialPasswords(passwordEntries: { username: string; password: string }[]): StoredUserRecord[] {
  const users = loadUsers();
  const byUsername = new Map(passwordEntries.map((e) => [normalizeUsername(e.username), e.password]));

  const updated = users.map((u) => {
    const chosenPassword = byUsername.get(u.username.toLowerCase());
    if (!chosenPassword) return u;
    const { salt, hash } = hashPassword(chosenPassword);
    return {
      ...u,
      passwordSalt: salt,
      passwordHash: hash,
      passwordSet: true,
    };
  });

  if (!updated.some((u) => u.passwordSet)) {
    throw new Error('At least one account password must be provided.');
  }

  persistUsers(updated);
  failedLoginAttempts.clear();
  return updated;
}

export function createUserAccount(input: {
  username: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  department?: string;
  title?: string;
}): StoredUserRecord {
  const normalizedUsername = normalizeUsername(input.username);
  const normalizedEmail = input.email.trim().toLowerCase();
  const users = loadUsers();

  if (users.some((u) => u.username.toLowerCase() === normalizedUsername)) {
    throw new Error('A user with this username already exists.');
  }
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('A user with this email already exists.');
  }

  const { salt, hash } = hashPassword(input.password);
  const defaults = roleDefaults(input.role);
  const record: StoredUserRecord = {
    id: `usr-${crypto.randomBytes(8).toString('hex')}`,
    username: normalizedUsername,
    name: input.name.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    role: input.role,
    department: input.department?.trim() || defaults.department,
    title: input.title?.trim() || defaults.title,
    avatarUrl: defaults.avatarUrl,
    permissions: rolePermissions(input.role),
    active: true,
    passwordSalt: salt,
    passwordHash: hash,
    passwordSet: true,
    createdAt: new Date().toISOString(),
  };

  persistUsers([...users, record]);
  return record;
}

export function updateUserAccount(
  userId: string,
  patch: {
    name?: string;
    email?: string;
    phone?: string;
    role?: UserRole;
    department?: string;
    title?: string;
    active?: boolean;
    password?: string;
  }
): StoredUserRecord | null {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const existing = users[idx];
  const nextEmail = patch.email ? patch.email.trim().toLowerCase() : existing.email;
  if (
    nextEmail !== existing.email &&
    users.some((u) => u.id !== userId && u.email.toLowerCase() === nextEmail)
  ) {
    throw new Error('Another user already uses this email address.');
  }

  const nextRole = patch.role ?? existing.role;
  const pwdUpdate = patch.password ? hashPassword(patch.password) : null;

  const updated: StoredUserRecord = {
    ...existing,
    name: patch.name?.trim() ?? existing.name,
    email: nextEmail,
    phone: patch.phone?.trim() ?? existing.phone,
    role: nextRole,
    department: patch.department?.trim() ?? existing.department,
    title: patch.title?.trim() ?? existing.title,
    permissions: rolePermissions(nextRole),
    active: typeof patch.active === 'boolean' ? patch.active : existing.active,
    passwordSalt: pwdUpdate ? pwdUpdate.salt : existing.passwordSalt,
    passwordHash: pwdUpdate ? pwdUpdate.hash : existing.passwordHash,
    passwordSet: pwdUpdate ? true : existing.passwordSet,
  };

  const nextUsers = [...users];
  nextUsers[idx] = updated;
  persistUsers(nextUsers);
  return updated;
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = failedLoginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.attempts >= MAX_FAILED_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(key: string) {
  const now = Date.now();
  const entry = failedLoginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    failedLoginAttempts.set(key, { attempts: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.attempts += 1;
  }
}

export function clearLoginFailures(key: string) {
  failedLoginAttempts.delete(key);
}
