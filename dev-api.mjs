process.env.API_ONLY = "1";
process.env.PORT = process.env.PORT ?? "8787";
await import("./server.mjs");
