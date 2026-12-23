import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RuangSeduhDatabase } from '../src/shared/types.ts';
import { createInitialDatabase } from './seed.ts';

const PRIMARY_DATA_DIR = path.resolve(process.cwd(), 'data');
const FALLBACK_DATA_DIR = path.join(os.tmpdir(), 'ruang-seduh-data');

let activeDataDir: string | null = null;
let cachedDb: RuangSeduhDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function resolveWritableDataDir(): string | null {
  if (activeDataDir) {
    return activeDataDir;
  }
  for (const candidate of [PRIMARY_DATA_DIR, FALLBACK_DATA_DIR]) {
    try {
      if (!fs.existsSync(candidate)) {
        fs.mkdirSync(candidate, { recursive: true });
      }
      fs.accessSync(candidate, fs.constants.R_OK | fs.constants.W_OK);
      activeDataDir = candidate;
      return activeDataDir;
    } catch {
      // Try next candidate directory
    }
  }
  return null;
}

export function loadDatabase(): RuangSeduhDatabase {
  if (cachedDb) {
    return cachedDb;
  }
  const dataDir = resolveWritableDataDir();
  if (dataDir) {
    const dbFile = path.join(dataDir, 'ruang-seduh-db.json');
    if (fs.existsSync(dbFile)) {
      try {
        const raw = fs.readFileSync(dbFile, 'utf-8');
        const parsed = JSON.parse(raw) as RuangSeduhDatabase;
        if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.products)) {
          const seedDefaults = new Map(
            createInitialDatabase()
              .products.filter((p) => Boolean(p.image_url))
              .map((p) => [p.id, p.image_url]),
          );
          let updated = false;
          for (const product of parsed.products) {
            if (!product.image_url && seedDefaults.has(product.id)) {
              product.image_url = seedDefaults.get(product.id)!;
              updated = true;
            }
          }
          if (updated) {
            try {
              fs.writeFileSync(dbFile, JSON.stringify(parsed, null, 2), 'utf-8');
            } catch {
              // Keep updated in-memory db even if write fails
            }
          }
          cachedDb = parsed;
          return cachedDb;
        }
      } catch {
        // Fall through to re-seed cleanly if file is corrupted
      }
    }
    cachedDb = createInitialDatabase();
    try {
      fs.writeFileSync(dbFile, JSON.stringify(cachedDb, null, 2), 'utf-8');
    } catch {
      // Continue with in-memory database if write fails
    }
    return cachedDb;
  }

  cachedDb = createInitialDatabase();
  return cachedDb;
}

export function saveDatabase(db: RuangSeduhDatabase): Promise<void> {
  cachedDb = db;
  writeQueue = writeQueue.then(async () => {
    try {
      const dataDir = resolveWritableDataDir();
      if (!dataDir) {
        return;
      }
      const dbFile = path.join(dataDir, 'ruang-seduh-db.json');
      const tmpFile = `${dbFile}.tmp`;
      await fs.promises.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
      await fs.promises.rename(tmpFile, dbFile);
    } catch {
      // Keep in-memory state intact and prevent writeQueue from rejecting subsequent saves
    }
  });
  return writeQueue;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, actual);
}

export function generateQrToken(tableNumber: string): string {
  const clean = tableNumber
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RS-${clean || 'MEJA'}-${rand}`;
}
