import compression from "compression";
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registerApiRoutes } from "./server/api.mjs";
import { resolveAuthSecret } from "./server/auth.mjs";
import { createStore } from "./server/store.mjs";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, "dist");
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, "data");
const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const host = process.env.HOST ?? "0.0.0.0";
const apiOnly = process.env.API_ONLY === "1";

if (!apiOnly && !existsSync(path.join(distDir, "index.html"))) {
  console.error("dist/index.html not found. Run `npm run build` before starting the server.");
  process.exit(1);
}

const store = await createStore(dataDir);
const authSecret = resolveAuthSecret();
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(compression());
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.get("/healthz", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.type("text/plain").send("ok");
});

registerApiRoutes(app, { store, authSecret });

if (apiOnly) {
  app.get("/", (_req, res) => {
    res.json({ service: "cefr-exam-studio-api", ok: true, storage: store.kind });
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
} else {
  app.use(
    express.static(distDir, {
      index: "index.html",
      etag: true,
      lastModified: true,
      setHeaders(res, filePath) {
        const normalized = filePath.split(path.sep).join("/");
        if (normalized.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (normalized.includes("/audio/") || normalized.includes("/images/")) {
          res.setHeader("Cache-Control", "public, max-age=604800");
        } else if (normalized.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    })
  );

  // Single-page app fallback: real files 404, extension-less routes get index.html.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.status(405).type("text/plain").send("Method not allowed");
      return;
    }
    if (path.extname(req.path)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(distDir, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}

const server = app.listen(port, host, () => {
  console.log(
    `CEFR Exam Studio${apiOnly ? " API" : ""} running at http://${host}:${port}`
  );
});

function shutdown(signal) {
  console.log(`Received ${signal}; shutting down.`);
  server.close(async () => {
    await store.close().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
