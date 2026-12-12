import crypto from "node:crypto";
import express from "express";
import {
  bandForScore,
  createToken,
  hashPassword,
  publicUser,
  USERNAME_PATTERN,
  verifyPassword,
  verifyToken,
} from "./auth.mjs";
import {
  getCollectionBucket,
  getScoreBuckets,
  normalizeScoreEnvelope,
  withoutCollectionBucket,
  withCollectionBucket,
} from "./store.mjs";

const MODULES = ["reading", "listening", "writing", "speaking"];
const DEFAULT_COLLECTION_ID = "collection-001";
const RATE_BUCKETS = new Map();

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function takeRateLimit(key, max, windowMs) {
  const now = Date.now();
  const bucket = RATE_BUCKETS.get(key);
  if (!bucket || bucket.resetAt <= now) {
    RATE_BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

function cleanDisplayName(value, fallback) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return fallback;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!/^[\p{L}\p{N} ._'’-]{2,30}$/u.test(cleaned)) {
    throw new ApiError(
      400,
      "Display name must be 2–30 characters using letters, numbers, spaces, dots, apostrophes or hyphens."
    );
  }
  return cleaned;
}

function validateRegistration(body) {
  const username = String(body?.username ?? "").trim().toLowerCase();
  const password = typeof body?.password === "string" ? body.password : "";
  if (!USERNAME_PATTERN.test(username)) {
    throw new ApiError(
      400,
      "Username must be 3–20 characters using lowercase letters, numbers or underscores."
    );
  }
  if (password.length < 8 || password.length > 128) {
    throw new ApiError(400, "Password must be between 8 and 128 characters.");
  }
  const displayName = cleanDisplayName(body?.displayName, username);
  return { username, password, displayName };
}

function parseCollectionId(value, fallback = DEFAULT_COLLECTION_ID) {
  if (value === undefined || value === null || value === "") return fallback;
  const id = String(value);
  const match = /^collection-(\d{3})$/.exec(id);
  const number = match ? Number(match[1]) : NaN;
  if (!Number.isInteger(number) || number < 1 || number > 100) {
    throw new ApiError(400, "Invalid collection. Use a collection from 001 to 100.");
  }
  return id;
}

function sanitizeScores(raw, collectionId = DEFAULT_COLLECTION_ID) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError(400, "Scores must be an object.");
  }
  const now = Date.now();
  const clean = {};
  for (const module of MODULES) {
    const value = raw[module];
    if (value === undefined || value === null) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new ApiError(400, `The ${module} score is invalid.`);
    }
    const score = value.scoreOutOf75;
    if (!Number.isInteger(score) || score < 0 || score > 75) {
      throw new ApiError(400, `The ${module} score must be a whole number from 0 to 75.`);
    }
    const rawUpdatedAt = Number(value.updatedAt);
    const updatedAt = Number.isFinite(rawUpdatedAt)
      ? Math.min(Math.max(Math.round(rawUpdatedAt), 0), now + 300_000)
      : now;
    clean[module] = {
      module,
      scoreOutOf75: score,
      band: bandForScore(score),
      updatedAt,
      collectionId,
    };
  }
  return clean;
}

function mergeScores(existing, incoming) {
  const merged = { ...existing };
  for (const module of MODULES) {
    const next = incoming[module];
    if (!next) continue;
    const current = merged[module];
    if (!current || next.updatedAt >= (Number(current.updatedAt) || 0)) {
      merged[module] = next;
    }
  }
  return merged;
}

function sanitizeCollectionScores(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError(400, "Collection scores must be an object.");
  }
  const entries = Object.entries(raw);
  if (entries.length > 100) {
    throw new ApiError(400, "Too many collections in one score update.");
  }
  const clean = {};
  for (const [collectionId, bucket] of entries) {
    const validId = parseCollectionId(collectionId, null);
    clean[validId] = sanitizeScores(bucket, validId);
  }
  return clean;
}

function mergeCollectionScores(existing, incomingBuckets) {
  let merged = normalizeScoreEnvelope(existing);
  for (const [collectionId, bucket] of Object.entries(incomingBuckets)) {
    const current = getCollectionBucket(merged, collectionId);
    merged = withCollectionBucket(merged, collectionId, mergeScores(current, bucket));
  }
  return merged;
}

function scorePayload(stored) {
  const normalized = normalizeScoreEnvelope(stored);
  return {
    scores: getCollectionBucket(normalized, DEFAULT_COLLECTION_ID),
    collectionScores: getScoreBuckets(normalized),
  };
}

function formatLeaderboard(entries) {
  return entries.map((entry, index) => ({
    rank: index + 1,
    username: entry.username,
    displayName: entry.displayName,
    overall: entry.overall,
    band: bandForScore(Math.round(entry.overall)),
    scores: entry.scores,
    bands: entry.bands,
    updatedAt: entry.updatedAt,
    collectionId: entry.collectionId ?? null,
    collectionNumber: entry.collectionNumber ?? null,
  }));
}

function bearerToken(req) {
  const header = req.headers.authorization ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

export function registerApiRoutes(app, { store, authSecret }) {
  const api = express.Router();
  api.use(express.json({ limit: "256kb" }));

  const requireAuth = async (req, _res, next) => {
    const payload = verifyToken(bearerToken(req), authSecret);
    if (!payload) throw new ApiError(401, "Please sign in again.");
    const user = await store.findUserById(payload.sub);
    if (!user) throw new ApiError(401, "Please sign in again.");
    req.user = user;
    next();
  };

  api.get("/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      accounts: true,
      storage: store.kind,
      warning: store.warning ?? null,
    });
  });

  api.post("/auth/register", async (req, res) => {
    if (!takeRateLimit(`register:${req.ip}`, 6, 15 * 60_000)) {
      throw new ApiError(429, "Too many sign-up attempts. Wait a few minutes and try again.");
    }
    const { username, password, displayName } = validateRegistration(req.body);
    const user = {
      id: crypto.randomUUID(),
      username,
      displayName,
      passwordHash: await hashPassword(password),
      createdAt: Date.now(),
    };
    try {
      await store.createUser(user);
    } catch (error) {
      if (error?.code === "DUPLICATE") {
        throw new ApiError(409, "That username is already taken. Try another one.");
      }
      throw error;
    }
    res.status(201).json({
      token: createToken(user, authSecret),
      user: publicUser(user),
      ...scorePayload({}),
    });
  });

  api.post("/auth/login", async (req, res) => {
    if (!takeRateLimit(`login:${req.ip}`, 15, 15 * 60_000)) {
      throw new ApiError(429, "Too many sign-in attempts. Wait a few minutes and try again.");
    }
    const username = String(req.body?.username ?? "").trim().toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = USERNAME_PATTERN.test(username)
      ? await store.findUserByUsername(username)
      : null;
    const valid = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new ApiError(401, "Incorrect username or password.");
    }
    res.json({
      token: createToken(user, authSecret),
      user: publicUser(user),
      ...scorePayload(await store.getScores(user.id)),
    });
  });

  api.get("/auth/me", requireAuth, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      user: publicUser(req.user),
      ...scorePayload(await store.getScores(req.user.id)),
    });
  });

  api.post("/scores", requireAuth, async (req, res) => {
    if (!takeRateLimit(`scores:${req.user.id}`, 180, 15 * 60_000)) {
      throw new ApiError(429, "Too many score updates. Wait a moment and try again.");
    }
    const collectionId = parseCollectionId(req.query.collection ?? req.body?.collectionId);
    const incomingBuckets =
      req.body?.collectionScores !== undefined
        ? sanitizeCollectionScores(req.body.collectionScores)
        : { [collectionId]: sanitizeScores(req.body?.scores, collectionId) };
    if (req.body?.scores !== undefined && req.body?.collectionScores !== undefined) {
      incomingBuckets[collectionId] = mergeScores(
        incomingBuckets[collectionId] ?? {},
        sanitizeScores(req.body.scores, collectionId)
      );
    }
    const existing = await store.getScores(req.user.id);
    const merged = mergeCollectionScores(existing, incomingBuckets);
    const updatedAt = await store.saveScores(req.user.id, merged);
    res.json({ ...scorePayload(merged), updatedAt });
  });

  api.delete("/scores", requireAuth, async (req, res) => {
    const hasCollectionScope =
      req.query.collection !== undefined || req.body?.collectionId !== undefined;
    const existing = await store.getScores(req.user.id);
    const next = hasCollectionScope
      ? withoutCollectionBucket(
          existing,
          parseCollectionId(req.query.collection ?? req.body?.collectionId)
        )
      : { collections: {} };
    await store.saveScores(req.user.id, next);
    res.json(scorePayload(next));
  });

  api.get("/leaderboard", async (req, res) => {
    const requested = Number.parseInt(String(req.query.limit ?? "50"), 10);
    const limit = Number.isFinite(requested)
      ? Math.min(Math.max(requested, 1), 100)
      : 50;
    const collectionId =
      req.query.collection !== undefined
        ? parseCollectionId(req.query.collection)
        : null;
    const entries = await store.listLeaderboard(limit, collectionId ?? undefined);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      entries: formatLeaderboard(entries),
      total: entries.length,
      storage: store.kind,
      warning: store.warning ?? null,
      collectionId,
    });
  });

  app.use("/api", api);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  app.use("/api", (error, _req, res, _next) => {
    if (error instanceof SyntaxError && "body" in error) {
      res.status(400).json({ error: "The request body is not valid JSON." });
      return;
    }
    const status = Number.isInteger(error?.status) ? error.status : 500;
    if (status >= 500) {
      console.error("API error:", error);
      res.status(status).json({ error: "Something went wrong on the server. Please try again." });
      return;
    }
    res.status(status).json({ error: error.message || "Request failed." });
  });
}
