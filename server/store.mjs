import { promises as fs } from "node:fs";
import path from "node:path";

const MODULES = ["reading", "listening", "writing", "speaking"];

function averageOf(scores) {
  const values = MODULES.map((module) => scores?.[module]?.scoreOutOf75);
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    return null;
  }
  return Math.round((values.reduce((total, value) => total + value, 0) / 4) * 10) / 10;
}

function mapLeaderboardRows(rows, limit) {
  return rows
    .map((row) => {
      const scores = row.scores ?? {};
      const average = averageOf(scores);
      if (average === null) return null;
      return {
        userId: row.userId ?? row.user_id,
        username: row.username,
        displayName: row.displayName ?? row.display_name,
        overall: average,
        scores: Object.fromEntries(
          MODULES.map((module) => [module, scores[module]?.scoreOutOf75 ?? null])
        ),
        bands: Object.fromEntries(
          MODULES.map((module) => [module, scores[module]?.band ?? null])
        ),
        updatedAt: Number(row.updatedAt ?? row.updated_at ?? 0),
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
    return this.data.scores[userId]?.scores ?? {};
  }

  async saveScores(userId, scores) {
    const updatedAt = Date.now();
    this.data.scores[userId] = { scores, updatedAt };
    await this.persist();
    return updatedAt;
  }

  async listLeaderboard(limit) {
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
    return mapLeaderboardRows(rows, limit);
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
    return result.rows[0]?.scores ?? {};
  }

  async saveScores(userId, scores) {
    const updatedAt = Date.now();
    await this.pool.query(
      `INSERT INTO studio_scores (user_id, scores, updated_at)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (user_id) DO UPDATE SET scores = EXCLUDED.scores, updated_at = EXCLUDED.updated_at`,
      [userId, JSON.stringify(scores), updatedAt]
    );
    return updatedAt;
  }

  async listLeaderboard(limit) {
    const result = await this.pool.query(
      `SELECT u.id AS "userId", u.username, u.display_name AS "displayName",
              s.scores, s.updated_at AS "updatedAt"
       FROM studio_users u
       JOIN studio_scores s ON s.user_id = u.id
       WHERE s.scores ? 'reading' AND s.scores ? 'listening'
         AND s.scores ? 'writing' AND s.scores ? 'speaking'
       ORDER BY (
         (s.scores->'reading'->>'scoreOutOf75')::numeric +
         (s.scores->'listening'->>'scoreOutOf75')::numeric +
         (s.scores->'writing'->>'scoreOutOf75')::numeric +
         (s.scores->'speaking'->>'scoreOutOf75')::numeric
       ) DESC, s.updated_at ASC
       LIMIT $1`,
      [limit]
    );
    return mapLeaderboardRows(result.rows, limit);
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
