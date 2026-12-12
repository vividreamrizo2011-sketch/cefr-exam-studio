import { promises as fs } from "node:fs";
import path from "node:path";

const MODULES = ["reading", "listening", "writing", "speaking"];
const DEFAULT_COLLECTION_ID = "collection-001";

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function collectionNumberFromId(id) {
  const match = /^collection-(\d{3})$/.exec(String(id ?? ""));
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isInteger(number) && number >= 1 && number <= 100 ? number : null;
}

function isValidCollectionId(id) {
  return collectionNumberFromId(id) !== null;
}

function normalizeBucket(raw, collectionId) {
  if (!isRecord(raw)) return {};
  const result = {};
  for (const module of MODULES) {
    const value = raw[module];
    if (!isRecord(value)) continue;
    const score = Number(value.scoreOutOf75);
    if (!Number.isFinite(score) || score < 0 || score > 75) continue;
    const updatedAt = Number(value.updatedAt);
    result[module] = {
      module,
      scoreOutOf75: Math.round(score),
      band: typeof value.band === "string" && value.band ? value.band : "Below B1",
      updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
      collectionId,
    };
  }
  return result;
}

function mergeBuckets(first, second) {
  const merged = { ...first };
  for (const module of MODULES) {
    const next = second?.[module];
    if (!next) continue;
    const current = merged[module];
    if (!current || Number(next.updatedAt ?? 0) >= Number(current.updatedAt ?? 0)) {
      merged[module] = next;
    }
  }
  return merged;
}

function envelopeFromBuckets(buckets) {
  const cleanBuckets = {};
  for (const [collectionId, bucket] of Object.entries(buckets ?? {})) {
    if (!isValidCollectionId(collectionId)) continue;
    const clean = normalizeBucket(bucket, collectionId);
    if (Object.keys(clean).length > 0) cleanBuckets[collectionId] = clean;
  }
  const defaultBucket = cleanBuckets[DEFAULT_COLLECTION_ID] ?? {};
  return { ...defaultBucket, collections: cleanBuckets };
}

export function normalizeScoreEnvelope(raw) {
  if (!isRecord(raw)) return { collections: {} };

  let buckets = {};
  if (isRecord(raw.collections)) {
    for (const [collectionId, bucket] of Object.entries(raw.collections)) {
      if (!isValidCollectionId(collectionId)) continue;
      const clean = normalizeBucket(bucket, collectionId);
      if (Object.keys(clean).length > 0) buckets[collectionId] = clean;
    }
  }

  // Support a direct { "collection-001": {...}, ... } shape as well.
  for (const [collectionId, bucket] of Object.entries(raw)) {
    if (!isValidCollectionId(collectionId)) continue;
    const clean = normalizeBucket(bucket, collectionId);
    if (Object.keys(clean).length > 0) {
      buckets[collectionId] = mergeBuckets(buckets[collectionId] ?? {}, clean);
    }
  }

  // Legacy flat scores are Collection 001 and mirror the nested default bucket.
  const legacyBucket = normalizeBucket(raw, DEFAULT_COLLECTION_ID);
  if (Object.keys(legacyBucket).length > 0) {
    buckets[DEFAULT_COLLECTION_ID] = mergeBuckets(
      buckets[DEFAULT_COLLECTION_ID] ?? {},
      legacyBucket
    );
  }

  return envelopeFromBuckets(buckets);
}

export function getScoreBuckets(raw) {
  return normalizeScoreEnvelope(raw).collections;
}

export function getCollectionBucket(raw, collectionId = DEFAULT_COLLECTION_ID) {
  return getScoreBuckets(raw)[collectionId] ?? {};
}

export function withCollectionBucket(raw, collectionId, bucket) {
  const buckets = getScoreBuckets(raw);
  const clean = normalizeBucket(bucket, collectionId);
  if (Object.keys(clean).length > 0) {
    buckets[collectionId] = clean;
  } else {
    delete buckets[collectionId];
  }
  return envelopeFromBuckets(buckets);
}

export function withoutCollectionBucket(raw, collectionId) {
  const buckets = getScoreBuckets(raw);
  delete buckets[collectionId];
  return envelopeFromBuckets(buckets);
}

function averageOf(scores) {
  const values = MODULES.map((module) => scores?.[module]?.scoreOutOf75);
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    return null;
  }
  return Math.round((values.reduce((total, value) => total + value, 0) / 4) * 10) / 10;
}

function bucketUpdatedAt(bucket) {
  return MODULES.reduce(
    (latest, module) => Math.max(latest, Number(bucket?.[module]?.updatedAt ?? 0)),
    0
  );
}

function mapLeaderboardRows(rows, limit, collectionId) {
  return rows
    .map((row) => {
      const stored = normalizeScoreEnvelope(row.scores ?? {});
      const buckets = stored.collections;
      let selectedId = collectionId ?? null;
      let selectedBucket = collectionId ? (buckets[collectionId] ?? {}) : null;

      if (!collectionId) {
        let bestAverage = -1;
        let bestUpdatedAt = Number.POSITIVE_INFINITY;
        for (const [candidateId, candidateBucket] of Object.entries(buckets)) {
          const candidateAverage = averageOf(candidateBucket);
          if (candidateAverage === null) continue;
          const candidateUpdatedAt = bucketUpdatedAt(candidateBucket);
          if (
            candidateAverage > bestAverage ||
            (candidateAverage === bestAverage && candidateUpdatedAt < bestUpdatedAt)
          ) {
            selectedId = candidateId;
            selectedBucket = candidateBucket;
            bestAverage = candidateAverage;
            bestUpdatedAt = candidateUpdatedAt;
          }
        }
      }

      if (!selectedBucket) return null;
      const average = averageOf(selectedBucket);
      if (average === null) return null;
      const rowUpdatedAt = Number(row.updatedAt ?? row.updated_at ?? 0);
      const updatedAt = Math.max(rowUpdatedAt, bucketUpdatedAt(selectedBucket));
      return {
        userId: row.userId ?? row.user_id,
        username: row.username,
        displayName: row.displayName ?? row.display_name,
        overall: average,
        scores: Object.fromEntries(
          MODULES.map((module) => [module, selectedBucket[module]?.scoreOutOf75 ?? null])
        ),
        bands: Object.fromEntries(
          MODULES.map((module) => [module, selectedBucket[module]?.band ?? null])
        ),
        updatedAt,
        collectionId: selectedId,
        collectionNumber: collectionNumberFromId(selectedId),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.overall - a.overall || a.updatedAt - b.updatedAt)
    .slice(0, limit);
}

class FileStore {
  constructor(rootDir) {
    this.kind = "file";
    this.warning =
      "This deployment keeps leaderboard accounts on temporary server storage, so they may reset after a restart. Your scores also stay saved on this device.";
    this.filePath = path.join(rootDir, "studio-data.json");
    this.data = { version: 1, users: [], scores: {} };
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        this.data.users = Array.isArray(parsed.users) ? parsed.users : [];
        this.data.scores =
          parsed.scores && typeof parsed.scores === "object" ? parsed.scores : {};
      }
    } catch (error) {
      if (error?.code !== "ENOENT") {
        console.warn("Could not read the local account store; starting empty:", error.message);
      }
    }
  }

  async persist() {
    const payload = JSON.stringify(this.data, null, 2);
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    this.writeQueue = this.writeQueue
      .catch(() => {})
      .then(async () => {
        await fs.writeFile(temporaryPath, payload, "utf8");
        await fs.rename(temporaryPath, this.filePath);
      });
    return this.writeQueue;
  }

  async findUserByUsername(username) {
    return this.data.users.find((user) => user.username === username) ?? null;
  }

  async findUserById(id) {
    return this.data.users.find((user) => user.id === id) ?? null;
  }

  async createUser(user) {
    if (await this.findUserByUsername(user.username)) {
      const error = new Error("That username is already taken.");
      error.code = "DUPLICATE";
      throw error;
    }
    this.data.users.push(user);
    await this.persist();
    return user;
  }

  async getScores(userId) {
    return normalizeScoreEnvelope(this.data.scores[userId]?.scores ?? {});
  }

  async saveScores(userId, scores) {
    const updatedAt = Date.now();
    this.data.scores[userId] = { scores: normalizeScoreEnvelope(scores), updatedAt };
    await this.persist();
    return updatedAt;
  }

  async listLeaderboard(limit, collectionId) {
    const rows = this.data.users
      .map((user) => {
        const record = this.data.scores[user.id];
        if (!record) return null;
        return {
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          scores: record.scores,
          updatedAt: record.updatedAt,
        };
      })
      .filter(Boolean);
    return mapLeaderboardRows(rows, limit, collectionId);
  }

  async close() {
    await this.writeQueue.catch(() => {});
  }
}

class PostgresStore {
  constructor(pool) {
    this.kind = "postgres";
    this.warning = null;
    this.pool = pool;
  }

  async init() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS studio_users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at BIGINT NOT NULL
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS studio_scores (
        user_id TEXT PRIMARY KEY REFERENCES studio_users(id) ON DELETE CASCADE,
        scores JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at BIGINT NOT NULL
      )
    `);
    await this.pool.query(
      "CREATE INDEX IF NOT EXISTS studio_scores_updated_idx ON studio_scores (updated_at DESC)"
    );
  }

  async findUserByUsername(username) {
    const result = await this.pool.query(
      `SELECT id, username, display_name AS "displayName", password_hash AS "passwordHash", created_at AS "createdAt"
       FROM studio_users WHERE username = $1`,
      [username]
    );
    return result.rows[0] ?? null;
  }

  async findUserById(id) {
    const result = await this.pool.query(
      `SELECT id, username, display_name AS "displayName", password_hash AS "passwordHash", created_at AS "createdAt"
       FROM studio_users WHERE id = $1`,
      [id]
    );
    return result.rows[0] ?? null;
  }

  async createUser(user) {
    try {
      await this.pool.query(
        `INSERT INTO studio_users (id, username, display_name, password_hash, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, user.username, user.displayName, user.passwordHash, user.createdAt]
      );
      return user;
    } catch (error) {
      if (error?.code === "23505") {
        const duplicate = new Error("That username is already taken.");
        duplicate.code = "DUPLICATE";
        throw duplicate;
      }
      throw error;
    }
  }

  async getScores(userId) {
    const result = await this.pool.query(
      "SELECT scores FROM studio_scores WHERE user_id = $1",
      [userId]
    );
    return normalizeScoreEnvelope(result.rows[0]?.scores ?? {});
  }

  async saveScores(userId, scores) {
    const updatedAt = Date.now();
    await this.pool.query(
      `INSERT INTO studio_scores (user_id, scores, updated_at)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (user_id) DO UPDATE SET scores = EXCLUDED.scores, updated_at = EXCLUDED.updated_at`,
      [userId, JSON.stringify(normalizeScoreEnvelope(scores)), updatedAt]
    );
    return updatedAt;
  }

  async listLeaderboard(limit, collectionId) {
    const result = await this.pool.query(
      `SELECT u.id AS "userId", u.username, u.display_name AS "displayName",
              s.scores, s.updated_at AS "updatedAt"
       FROM studio_users u
       JOIN studio_scores s ON s.user_id = u.id
       ORDER BY s.updated_at ASC`
    );
    return mapLeaderboardRows(result.rows, limit, collectionId);
  }

  async close() {
    await this.pool.end();
  }
}

export async function createStore(rootDir) {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (connectionString) {
    let pool = null;
    try {
      const { default: pg } = await import("pg");
      const useSsl = process.env.PGSSL !== "disable";
      pool = new pg.Pool({
        connectionString,
        max: 5,
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 30_000,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      });
      const store = new PostgresStore(pool);
      await store.init();
      console.log("Account storage: Postgres");
      return store;
    } catch (error) {
      await pool?.end().catch(() => {});
      console.error(
        "Postgres connection failed; using a temporary local account store instead:",
        error.message
      );
    }
  }

  const store = new FileStore(rootDir);
  await store.init();
  console.log(`Account storage: local JSON file (${store.filePath})`);
  return store;
}
