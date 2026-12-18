// Serves the static screens in web/ and the shared modules in src/ next to the
// replay API, so pages and /api share one origin. Development only.
import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const web = resolve(root, "web");
const src = resolve(root, "src");
const contract = resolve(root, "..", "contract");

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".ts": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
};

// Pretty routes for the screens.
function route(path: string) {
  if (path === "/") return "/index.html";
  if (path === "/cases" || path === "/cases/") return "/cases.html";
  if (path === "/new-case") return "/new-case.html";
  if (/^\/cases\/[^/]+$/.test(path)) return "/case.html";
  return path;
}

/** Returns false when the path is not a web file, so the caller can 404. */
export async function serveWeb(path: string, res: ServerResponse) {
  let decoded: string;
  try {
    decoded = decodeURIComponent(route(path));
  } catch {
    return false;
  }
  // Recorded runs from contract/, for replays when the backend has none: /recordings/ronin.json.
  const recording = /^\/recordings\/([a-z0-9_-]{1,64})\.json$/.exec(decoded);
  if (recording) {
    try {
      const body = await readFile(resolve(contract, `${recording[1]}_events.json`));
      res.writeHead(200, { "Content-Type": types[".json"], "Cache-Control": "no-cache" });
      res.end(body);
      return true;
    } catch {
      return false;
    }
  }
  // Browser-side TypeScript: strip types from src/*.ts, nothing else.
  const fromSrc = decoded.startsWith("/src/") && decoded.endsWith(".ts");
  const base = fromSrc ? src : web;
  const file = resolve(base, "." + (fromSrc ? decoded.slice(4) : decoded));
  const type = types[extname(file)];
  if (!file.startsWith(base + sep) || !type || (!fromSrc && [".ts", ".json"].includes(extname(file)))) return false;
  let body: Buffer | string;
  try {
    body = await readFile(file);
  } catch {
    return false;
  }
  if (fromSrc) body = stripTypeScriptTypes(body.toString("utf8"));
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
  res.end(body);
  return true;
}
