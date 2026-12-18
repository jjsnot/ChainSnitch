import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Readable, Writable } from "node:stream";
import { test, type TestContext } from "node:test";
import ts from "typescript";
import { replayServer } from "../dev/replay.ts";
import { applyEvent, emptyCase, type CaseEvent } from "../src/contract.ts";

const raw = readFileSync(new URL("../../contract/ronin_events.json", import.meta.url), "utf8");
const fixture: CaseEvent[] = JSON.parse(raw);
const start = fixture[0];
if (start.type !== "case_started") throw Error("Missing seed");
const input = { chain: start.data.chain, tx_hash: start.data.seed.tx_hash, replay: "ronin" };

test("the complete Ronin recording satisfies the original TypeScript contract", () => {
  // Contextually type the JSON literal without modifying the supplied file.
  const path = resolve(import.meta.dirname, "recording.ts");
  const opts = { strict: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.NodeNext, allowImportingTsExtensions: true };
  const host = ts.createCompilerHost(opts);
  const read = host.readFile;
  host.readFile = file => file === path
    ? 'import type { CaseEvent } from "../src/contract.ts"; const events: CaseEvent[] = ' + raw
    : read(file);
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([path], opts, host));
  assert.deepEqual(diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")), []);
});

test("Ronin preserves exact amounts, parallel edges, provenance and report citations", () => {
  let state = emptyCase(start.case_id);
  for (const [i, event] of fixture.entries()) {
    assert.equal(event.seq, i + 1);
    assert.ok(event.t_ms >= (state.events.at(-1)?.t_ms ?? 0));
    const previous = state;
    state = applyEvent(state, event);
    assert.equal(applyEvent(state, event), state);
    if (event.type !== "graph_patch") assert.equal(state.edges, previous.edges);
    if (event.type === "question") {
      assert.equal(state.status, "waiting");
      assert.equal(state.pending_question?.question_id, event.data.question_id);
    }
    if (event.type === "steer") assert.equal(state.status, "running");
  }
  assert.equal(state.status, "done");
  assert.equal(state.pending_question, undefined);
  assert.equal(state.seed_tx, start.data.seed.tx_hash);
  assert.equal(state.mode, "replay");
  assert.equal(state.events.length, 23);
  assert.equal(state.nodes.length, 3);
  assert.equal(state.evidence.length, 3);
  assert.equal(state.edges.length, 3);
  assert.equal(state.edges[0].from, state.edges[2].from);
  assert.equal(state.edges[0].to, state.edges[2].to);
  assert.equal(state.edges[2].kind, "hypothesis");
  assert.equal(state.edges[2].reason, "mixed_funds");
  for (const edge of state.edges) {
    const ev = fixture.find(e => e.type === "evidence" && e.data.ev_id === edge.id);
    assert.ok(ev?.type === "evidence");
    assert.equal(typeof edge.amount_wei, "string");
    assert.equal(edge.amount_wei, ev.data.summary.amount_wei);
    assert.equal(edge.tx_hash, ev.data.summary.tx_hash);
    assert.deepEqual(edge.ev_ids, [ev.data.ev_id]);
    assert.ok(state.report?.markdown.includes(`[${edge.id}]`));
    assert.ok(state.report?.citations.some(c => c.ev_id === edge.id && c.ok));
  }
  assert.throws(() => applyEvent(state, { ...start, case_id: "another" }), /Wrong case/);
});

test("removing a node removes its edges without changing previous snapshots", () => {
  const before = fixture.slice(0, 19).reduce(applyEvent, emptyCase(start.case_id));
  const after = applyEvent(before, { ...start, seq: 20, t_ms: 10100, type: "graph_patch",
    data: { actor: "investigator", step: 5, ops: [
      { op: "remove_edge", id: "EV-01" }, { op: "remove_node", id: before.nodes[1].id },
    ] } });
  assert.equal(before.edges.length, 3);
  assert.equal(after.edges.length, 0);
  assert.equal(after.nodes.length, 2);
});

// Dispatch real request handlers without opening a listening port.
class Response extends Writable {
  code = 0;
  text = "";
  writeHead(code: number) { this.code = code; }
  flushHeaders() {}
  _write(chunk: Buffer, _: string, done: () => void) { this.text += chunk.toString(); done(); }
  json() { return JSON.parse(this.text); }
}

function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  const server = replayServer();
  t.after(() => { server.close(); });
  return async (url: string, data?: unknown, cursor = "0") => {
    const req = Object.assign(Readable.from(data ? [JSON.stringify(data)] : []), {
      url, method: data ? "POST" : "GET",
      headers: { "content-type": "application/json", "last-event-id": cursor },
    });
    const res = new Response();
    server.emit("request", req, res);
    if (!res.writableEnded && !url.endsWith("/stream")) await once(res, "finish");
    return res;
  };
}

test("HTTP replay, case isolation, SSE pacing and Last-Event-ID recovery", async t => {
  const api = setup(t);
  assert.deepEqual((await api("/api/replays/ronin")).json(), fixture);
  assert.equal((await api("/api/cases", { ...input, chain: 43114 })).code, 422);
  assert.equal((await api("/api/cases/unknown")).code, 404);
  const id = (await api("/api/cases", input)).json().case_id;
  const path = "/api/cases/" + id;
  assert.equal((await api(path + "/evidence/EV-01")).code, 404);
  const stream = await api(path + "/stream");
  assert.match(stream.text, /^id: 1\nevent: case_started/);
  assert.doesNotMatch(stream.text, /id: 2\n/);
  for (let i = 1; i < fixture.length; i++) {
    t.mock.timers.tick(fixture[i].t_ms - fixture[i - 1].t_ms);
  }
  const expected = fixture.map(e => ({ ...e, case_id: id }));
  assert.deepEqual((await api(path)).json().events, expected);
  assert.ok(stream.writableEnded);
  const resumed = await api(path + "/stream", undefined, "21");
  assert.deepEqual(resumed.text.split("\n").filter(x => x.startsWith("data: "))
    .map(x => JSON.parse(x.slice(6))), expected.slice(21));
  assert.deepEqual((await api(path + "/evidence/EV-01")).json(), fixture[3].data);
  assert.equal((await api(path + "/steer", { action: "stop" })).code, 409);
});

test("steering only takes the recorded branch, stop cancels pending events", async t => {
  const api = setup(t);
  const path = "/api/cases/" + (await api("/api/cases", input)).json().case_id;
  for (let i = 1; i <= 9; i++) t.mock.timers.tick(fixture[i].t_ms - fixture[i-1].t_ms);
  assert.equal((await api(path)).json().status, "waiting");
  assert.equal((await api(path + "/steer", { action: "pin" })).code, 409);
  assert.equal((await api(path + "/steer", fixture[10].data)).code, 202);
  t.mock.timers.tick(3300);
  assert.equal((await api(path)).json().events.filter((e: CaseEvent) => e.type === "steer").length, 1);
  assert.equal((await api(path + "/steer", { action: "stop" })).code, 202);
  t.mock.timers.tick(20000);
  const state = (await api(path)).json();
  assert.equal(state.status, "stopped");
  assert.equal(state.events.at(-1).type, "case_finished");
  assert.equal(state.report, undefined);
});
