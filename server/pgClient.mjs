import fs from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

/**
 * Lightweight zero-dependency .env loader (does not overwrite existing env vars).
 */
export function loadDotEnv(rootDir) {
  const envPath = path.join(rootDir, '.env');
  if (!existsSync(envPath)) return;
  try {
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {}
}

/**
 * Initializes PostgreSQL Pool when DATABASE_URL is configured.
 * Automatically runs db/schema.sql (idempotent) and seeds default workspace 'ws_default'.
 * Returns { pool, driverName } — falls back cleanly to local JSON when DATABASE_URL is unset.
 */
export async function initDatabase(rootDir) {
  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    return { pool: null, driverName: 'local-json' };
  }

  const sslEnabled =
    connectionString.includes('sslmode=require') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('neon.tech') ||
    process.env.PGSSL === 'true';

  const pool = new Pool({
    connectionString,
    ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 20000,
  });

  try {
    await pool.query('SELECT 1');
    const schemaPath = path.join(rootDir, 'db', 'schema.sql');
    if (existsSync(schemaPath)) {
      const sql = await fs.readFile(schemaPath, 'utf8');
      await pool.query(sql);
    }
    // Seed default studio workspace so guest & team assets always have a valid workspace
    await pool.query(
      `INSERT INTO workspaces (id, name, invite_code, owner_id)
       VALUES ('ws_default', 'Default Team Studio', 'FORGE-TEAM', 'system')
       ON CONFLICT (id) DO NOTHING`,
    );
    return { pool, driverName: 'postgresql' };
  } catch (err) {
    console.warn(`[DB] PostgreSQL unavailable (${err.message}) — falling back to local JSON storage.`);
    await pool.end().catch(() => {});
    return { pool: null, driverName: 'local-json (fallback)' };
  }
}
