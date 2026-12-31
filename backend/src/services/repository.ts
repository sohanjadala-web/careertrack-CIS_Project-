import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { buildSeedState } from '../data/seedData.js';
import { logger } from '../lib/logger.js';
import { buildSslConfig, loadStateFromRds, queueRdsSync, syncStateToRds } from './rdsSync.js';
import type { DatabaseState } from '../types/models.js';

const STATE_FILE = path.join(env.localDataDir, 'careertrack-db.json');

let memoryState: DatabaseState | null = null;
let mysqlPool: mysql.Pool | null = null;
let rdsHydrated = false;
let disableDiskBackup = false;

export const isRdsConfigured = () => Boolean(env.db.host && env.db.user && env.db.name);
export const isRdsLive = () => isRdsConfigured() && rdsHydrated;

export function getMysqlPool(): mysql.Pool {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      database: env.db.name,
      user: env.db.user,
      password: env.db.password,
      waitForConnections: true,
      connectionLimit: 10,
      ssl: buildSslConfig(),
    });
  }
  return mysqlPool;
}

function ensureDir() {
  if (!fs.existsSync(env.localDataDir)) {
    fs.mkdirSync(env.localDataDir, { recursive: true });
  }
}

export async function initDatabase(): Promise<void> {
  if (!isRdsConfigured()) {
    loadState();
    return;
  }

  const pool = getMysqlPool();
  await pool.query('SELECT 1');
  const existing = await loadStateFromRds(pool);
  if (existing) {
    memoryState = existing;
    rdsHydrated = true;
    logger.info('Hydrated application state from live Amazon RDS MySQL.', {
      host: env.db.host,
      database: env.db.name,
      users: existing.users.length,
      internships: existing.internships.length,
      applications: existing.applications.length,
    });
  } else {
    // First-time RDS connection: push local JSON state (or seed data) up to MySQL.
    const initial = loadLocalFallbackState();
    await syncStateToRds(pool, initial);
    memoryState = initial;
    rdsHydrated = true;
    logger.info('Seeded empty Amazon RDS MySQL database from initial state.', {
      host: env.db.host,
      database: env.db.name,
      users: initial.users.length,
    });
  }
}

function loadLocalFallbackState(): DatabaseState {
  ensureDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      return JSON.parse(raw) as DatabaseState;
    } catch (err) {
      logger.warn('Failed to parse local DB file; re-initializing seed state.', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  const seeded = buildSeedState();
  fs.writeFileSync(STATE_FILE, JSON.stringify(seeded, null, 2), 'utf8');
  return seeded;
}

export function loadState(): DatabaseState {
  if (memoryState) return memoryState;
  memoryState = loadLocalFallbackState();
  return memoryState;
}

export function saveState(state: DatabaseState): void {
  memoryState = state;
  if (isRdsLive()) {
    queueRdsSync(getMysqlPool(), state);
    return;
  }
  if (disableDiskBackup) return;
  ensureDir();
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
}

// Used by automated tests to isolate fresh state without touching persisted dev data or RDS.
export function resetStateForTests(state?: DatabaseState): DatabaseState {
  rdsHydrated = false;
  disableDiskBackup = true;
  memoryState = state || buildSeedState();
  return memoryState;
}

export async function checkRdsConnectivity(): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
  if (!isRdsConfigured()) {
    return { ok: false, error: 'RDS MySQL environment variables not configured.' };
  }
  const start = Date.now();
  try {
    const pool = getMysqlPool();
    await pool.query('SELECT 1');
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// Helper for stripping password hashes before returning user objects.
export function toSafeUser(state: DatabaseState, userId: string) {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;
  const studentProfile =
    user.role === 'student'
      ? state.studentProfiles.find((p) => p.userId === user.id) || null
      : null;
  const facultyProfile =
    user.role === 'faculty'
      ? state.facultyProfiles.find((p) => p.userId === user.id) || null
      : null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    department: user.department,
    phone: user.phone,
    avatarInitials: user.avatarInitials,
    isActive: user.isActive,
    createdAt: user.createdAt,
    studentProfile,
    facultyProfile,
  };
}
