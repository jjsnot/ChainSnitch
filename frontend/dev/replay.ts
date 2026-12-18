// Fixture-only development server. No chain access, model calls or user-supplied URLs.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type ServerResponse, type IncomingMessage } from "node:http";
import type { CaseEvent, SteerRequest } from "../src/contract.ts";
import { applyEvent, emptyCase } from "../src/contract.ts";
import { serveWeb } from "./web.ts";

const recording: CaseEvent[] = JSON.parse(
  readFileSync(new URL("../../contract/ronin_events.json", import.meta.url), "utf8"),
);
const first = recording[0];
if (first.type !== "case_started" || first.data.mode !== "replay") throw Error("Invalid recording");
const seed = first.data;

function send(res: ServerResponse, event: CaseEvent) {
  res.write(`id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
}

class Replay {
  state = emptyCase(randomUUID());
  clients = new Set<ServerResponse>();
  timer?: NodeJS.Timeout;
  start = Date.now();

  constructor() {
    this.advance();
  }

  emit(event: CaseEvent) {
    this.state = applyEvent(this.state, { ...event, case_id: this.state.case_id });
    for (const res of this.clients) {
      send(res, this.state.events.at(-1)!);
      if (event.type === "case_finished") res.end();
    }
  }

  advance() {
    this.emit(recording[this.state.events.length]);
    const next = recording[this.state.events.length];
    if (next) {
      const delay = this.start + next.t_ms - Date.now();
      this.timer = setTimeout(() => this.advance(), Math.max(0, delay));
    }
  }

  subscribe(res: ServerResponse, after: number) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    for (const event of this.state.events) if (event.seq > after) send(res, event);
    if (this.state.events.at(-1)?.type === "case_finished") return res.end();
    this.clients.add(res);
    res.on("close", () => this.clients.delete(res));
  }

  steer(input: SteerRequest) {
    const { events, status } = this.state;
    const last = events.at(-1)!;
    if (last.type === "case_finished") return false;
    const next = recording[events.length];
    const t_ms = Math.max(last.t_ms, Date.now() - this.start);
    if (input.question_id !== undefined &&
        (last.type !== "question" || input.question_id !== last.data.question_id)) return false;
    if (input.action === "stop") {
      clearTimeout(this.timer);
      this.emit({ ...last, seq: last.seq + 1, t_ms, type: "steer", data: input });
      const steps = events.filter(e => e.type === "thought").length;
      this.emit({ ...last, seq: last.seq + 2, t_ms, type: "case_finished",
        data: { status: "stopped", steps, duration_ms: t_ms } });
      return true;
    }
    // A replay can only take the recorded branch. Echo the answer once
    // instead of also emitting the scripted steer when its timer fires.
    if (status !== "waiting" || next?.type !== "steer") return false;
    const dive = input.action === "deep_dive" && input.node_id === next.data.node_id;
    const answer = input.action === "answer" && input.question_id === next.data.question_id &&
      input.text === next.data.text;
    if (dive || answer) {
      clearTimeout(this.timer);
      this.emit({ ...next, t_ms, data: { ...input, question_id: next.data.question_id } });
      const following = recording[events.length + 1];
      this.timer = setTimeout(() => this.advance(), Math.max(0, following.t_ms - t_ms));
      return true;
    }
    return false;
  }
}

async function body(req: IncomingMessage) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw Error();
  let text = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 8192) throw Error();
  }
  const value = JSON.parse(text);
  if (!value || Array.isArray(value) || typeof value !== "object") throw Error();
  return value;
}

export function replayServer() {
  const cases = new Map<string, Replay>();
  const server = createServer(async (req, res) => {
    function json(code: number, data: unknown) {
      res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    }
    const route = req.url?.split("?")[0];
    const get = req.method === "GET";
    const post = req.method === "POST";
    try {
      if (get && route === "/api/replays/ronin") return json(200, recording);
      if (post && route === "/api/cases") {
        const input = await body(req);
        if (input.replay !== "ronin" || input.chain !== seed.chain || input.tx_hash !== seed.seed.tx_hash ||
            (input.goal !== undefined && input.goal !== seed.goal)) {
          return json(422, "Only the recorded Ronin seed and goal are available");
        }
        if (cases.size >= 100) {
          const finished = [...cases].find(([, run]) => run.state.events.at(-1)?.type === "case_finished");
          if (!finished) return json(429, "Too many replays");
          cases.delete(finished[0]);
        }
        const run = new Replay();
        cases.set(run.state.case_id, run);
        return json(201, { case_id: run.state.case_id });
      }
      const match = route?.match(/^\/api\/cases\/([^/]+)(?:\/(.*))?$/);
      const run = match && cases.get(match[1]);
      if (match && run) {
        const part = match[2];
        if (get && !part) return json(200, run.state);
        if (get && part === "stream") {
          const after = Number(req.headers["last-event-id"] ?? 0);
          if (!Number.isSafeInteger(after) || after < 0) return json(400, "Invalid cursor");
          return run.subscribe(res, after);
        }
        if (get && part.startsWith("evidence/")) {
          const ev = run.state.events.find(e => e.type === "evidence" && e.data.ev_id === part.slice(9));
          if (ev) return json(200, ev.data);
        }
        if (post && part === "steer") {
          const input = await body(req);
          if (!Object.entries(input).every(([key, value]) =>
            ["action", "node_id", "question_id", "text", "edge_id", "ev_id"].includes(key) && typeof value === "string"
          )) return json(422, "Invalid steer");
          if (!run.steer(input)) return json(409, "Replay permits only stop or the recorded answer while waiting");
          return json(202, {});
        }
      }
      if (get && route && !route.startsWith("/api/") && await serveWeb(route, res)) return;
      json(404, "Not found");
    } catch {
      json(400, "Invalid JSON request");
    }
  });
  server.on("close", () => { for (const run of cases.values()) clearTimeout(run.timer); });
  return server;
}

if (import.meta.main) {
  replayServer().listen(8000, "127.0.0.1", () => {
    console.log("Ronin replay at http://127.0.0.1:8000/api/replays/ronin");
    console.log("Screens at http://127.0.0.1:8000/ and http://127.0.0.1:8000/cases");
  });
}
