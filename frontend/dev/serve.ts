// Development server for the screens against the real FastAPI backend.
// Serves web/ (and the shared src/*.ts) and forwards /api/* to the backend,
// so the browser sees one origin: no CORS, and SSE streams pass straight through.
//
//   BACKEND=http://127.0.0.1:8000 PORT=3000 node dev/serve.ts
import { createServer, request, type IncomingMessage, type ServerResponse } from "node:http";
import { serveWeb } from "./web.ts";

const backend = new URL(process.env.BACKEND ?? "http://127.0.0.1:8000");
const port = Number(process.env.PORT ?? 3000);

function proxy(req: IncomingMessage, res: ServerResponse) {
  const headers = { ...req.headers, host: backend.host };
  const upstream = request(
    { protocol: backend.protocol, hostname: backend.hostname, port: backend.port, method: req.method, path: req.url, headers },
    answer => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  upstream.on("error", err => {
    if (res.headersSent) return res.destroy(err);
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ detail: `Backend unreachable at ${backend.origin}: ${err.message}` }));
  });
  // Close the upstream SSE stream when the browser goes away.
  res.on("close", () => upstream.destroy());
  req.pipe(upstream);
}

createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path === "/api" || path.startsWith("/api/")) return proxy(req, res);
  if (req.method === "GET" && await serveWeb(path, res)) return;
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
}).listen(port, "127.0.0.1", () => {
  console.log(`ChainSnitch screens on http://127.0.0.1:${port}/ · API → ${backend.origin}`);
});
