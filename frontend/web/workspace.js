// @ts-check
// Screen 2: investigation workspace, and Screen 3: the final report.
// Live: GET /api/cases/{id} snapshot, then the SSE stream.
// ?replay=<name>: plays GET /api/replays/<name> in the browser at 1×, 2× or instantly.
import { caseApi } from "/src/api.ts";
import { applyEvent, emptyCase } from "/src/contract.ts";
import { GraphView, esc, short } from "/graph.js";
import { addMissingTxLinks, linkTxIds, txUrl } from "./transactions.js";
import { renderMarkdown } from "/markdown.js";
import { pulseFrom } from "/raster.js";
import { ReplayPlayer } from "/replay-player.js";

/** @typedef {import("/src/contract.ts").CaseEvent} CaseEvent */
/** @typedef {import("/src/contract.ts").CaseSnapshot} CaseSnapshot */
/** @typedef {import("/src/contract.ts").Evidence} Evidence */
/** @typedef {import("/src/contract.ts").SteerRequest} SteerRequest */
/** @typedef {import("/src/contract.ts").GraphNode} GraphNode */
/** @typedef {import("/src/contract.ts").GraphEdge} GraphEdge */

const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s));
const api = caseApi();
const params = new URLSearchParams(location.search);
const urlId = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() ?? "");
const replayName = params.get("replay");

const CHAINS = { 1: "ETH", 43114: "AVAX", btc: "BTC" };
const STATE_LABEL = { running: "Running", waiting: "Needs you", done: "Done", stopped: "Stopped", error: "Error" };

/** @type {CaseSnapshot} */ let state = emptyCase(urlId || "case");
/** @type {ReplayPlayer | null} */ let player = null;
/** @type {Map<string, Evidence>} */ const evidence = new Map();
/** @type {Map<string, HTMLElement>} */ const toolRows = new Map();
/** @type {Map<string, HTMLElement>} */ const questionCards = new Map();
/** @type {any} */ let started = null;
/** @type {any} */ let finished = null;
/** @type {import("/src/contract.ts").ReportData | null} */ let report = null;
/** @type {{kind: "node" | "edge" | "evidence", id: string} | null} */ let selection = null;
let tab = "details";
let loading = true;

// ---------- small UI helpers ----------

const tipEl = $("[data-tip]");
/** @param {string | null} html */
function tip(html, x = 0, y = 0) {
  if (html === null) { tipEl.hidden = true; return; }
  if (html) tipEl.innerHTML = html;
  tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect();
  tipEl.style.left = Math.min(x + 16, innerWidth - r.width - 12) + "px";
  tipEl.style.top = Math.min(y + 16, innerHeight - r.height - 12) + "px";
}

const toastEl = $("[data-toast]");
/** @type {ReturnType<typeof setTimeout> | undefined} */ let toastTimer;
function toast(/** @type {string} */ text, tone = "") {
  toastEl.textContent = text;
  toastEl.dataset.tone = tone;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3600);
}

async function copy(/** @type {string} */ text, label = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    toast("Copy failed: the browser blocked clipboard access", "warn");
  }
}

/** FastAPI answers {"detail": "…"}; show the human part. */
function readError(/** @type {unknown} */ err) {
  const msg = (err instanceof Error ? err.message : String(err)).replace(/^ChainSnitch HTTP \d+: /, "");
  try {
    const { detail } = JSON.parse(msg);
    if (typeof detail === "string") return detail;
  } catch { /* plain text */ }
  return msg.replace(/^"|"$/g, "");
}

/** The recording from the backend, else the copy in contract/ (the backend may ship none). */
async function loadRecording(/** @type {string} */ name) {
  try {
    return await api.replay(name);
  } catch (err) {
    const response = await fetch(`/recordings/${encodeURIComponent(name)}.json`);
    if (!response.ok) throw err;
    return /** @type {Promise<CaseEvent[]>} */ (response.json());
  }
}

const fmtTime = (/** @type {number} */ ms) => `+${(ms / 1000).toFixed(1)}s`;
function fmtDuration(/** @type {number} */ ms) {
  const s = ms / 1000;
  return s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60)} m ${String(Math.round(s % 60)).padStart(2, "0")} s`;
}
const evChips = (/** @type {string[]} */ ids) => ids.map(id => `<button type="button" class="chip" data-ev="${esc(id)}">${esc(id)}</button>`).join("");
const safeUrl = (/** @type {string} */ u) => /^https?:\/\//i.test(u) ? u : null;

// ---------- graph ----------

const graph = new GraphView($("[data-graph]"), {
  select(kind, id) {
    if (!kind) { select(null); return; }
    select({ kind, id });
  },
  action(action, nodeId) { send({ action, node_id: nodeId }); },
  contextMenu(node, x, y) { openMenu(node, x, y); },
  tip,
  added() { /* new nodes just pop in; no ripple across the background */ },
});

// ---------- the log ----------

const logEl = $("[data-log]");
let logCount = 0;

/** Run a log change; keep the log pinned to the newest entry if it was. */
function stick(/** @type {() => void} */ change) {
  const pinned = loading || logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 120;
  change();
  if (pinned) logEl.scrollTop = logEl.scrollHeight;
}

function logRow(/** @type {string} */ cls, /** @type {string} */ html, /** @type {CaseEvent} */ event) {
  logEl.querySelector(".log__empty")?.remove();
  const li = document.createElement("li");
  li.className = `ev ${cls}`;
  li.dataset.seq = String(event.seq);
  li.innerHTML = html;
  stick(() => logEl.append(li));
  logCount++;
  $("[data-log-count]").textContent = String(logCount);
  return li;
}

const head = (/** @type {string} */ tag, /** @type {CaseEvent} */ e, extra = "") =>
  `<div class="ev__head"><span class="ev__tag">${tag}</span>${extra}<time>${fmtTime(e.t_ms)}</time></div>`;

/** @param {CaseEvent & {type: "tool_call" | "tool_result"}} e */
function toolRow(e) {
  let li = toolRows.get(e.data.call_id);
  if (!li) {
    li = logRow("ev--tool", "", e);
    toolRows.set(e.data.call_id, li);
  }
  const call = /** @type {any} */ (li).call ?? (e.type === "tool_call" ? e.data : null);
  const result = e.type === "tool_result" ? e.data : /** @type {any} */ (li).result;
  Object.assign(li, { call, result });
  const state = result ? (result.ok ? "ok" : "error") : "pending";
  const row = li;
  const network = call?.args?.chain ?? started?.chain ?? 1;
  stick(() => {
    row.dataset.state = state;
    row.innerHTML =
      `<details${row.querySelector("details")?.open ? " open" : ""}>` +
      `<summary>` +
        `<span class="ev__head"><span class="ev__tag ev__tag--tool">${esc((call ?? result).tool)}</span>` +
        `<span class="pill pill--${state}">${state === "pending" ? "running" : state}</span>` +
        `<time>${fmtTime(e.t_ms)}</time></span>` +
        `<span class="ev__summary">${linkTxIds(esc(result ? (result.error ?? result.summary) : "Calling…"), network)}</span>` +
        (result?.ev_ids?.length ? `<span class="ev__chips">${evChips(result.ev_ids)}</span>` : "") +
      `</summary>` +
      `<pre class="ev__args">${linkTxIds(esc(JSON.stringify(call?.args ?? {}, null, 2)), network)}</pre>` +
      `</details>`;
  });
}

/** @param {CaseEvent & {type: "question"}} e */
function questionCard(e) {
  const { question_id, text, options = [] } = e.data;
  const li = logRow("ev--question",
    head("Question", e) +
    `<p class="ev__text">${esc(text)}</p>` +
    `<div class="ev__options">${options.map(o => `<button type="button" class="opt" data-option="${esc(o)}">${esc(o)}</button>`).join("")}</div>`,
    e);
  li.dataset.question = question_id;
  li.addEventListener("click", ev => {
    const btn = /** @type {HTMLElement} */ (ev.target).closest("[data-option]");
    if (!btn || li.classList.contains("is-answered")) return;
    send(optionToSteer(question_id, /** @type {string} */ (/** @type {HTMLElement} */ (btn).dataset.option)));
  });
  questionCards.set(question_id, li);
}

function optionToSteer(/** @type {string} */ question_id, /** @type {string} */ option) {
  if (/^stop\b/i.test(option)) return /** @type {SteerRequest} */ ({ action: "stop", question_id });
  const m = option.match(/^(deep dive|prune|pin)\s+(.+)$/i);
  const node = m && state.nodes.find(n => n.id === m[2] || n.address === m[2] || short(n.address) === m[2] || n.label === m[2]);
  if (m && node) {
    const action = /** @type {SteerRequest["action"]} */ (m[1].toLowerCase().replace(" ", "_"));
    return /** @type {SteerRequest} */ ({ action, question_id, node_id: node.id, text: option });
  }
  return /** @type {SteerRequest} */ ({ action: "answer", question_id, text: option });
}

// ---------- events ----------

/** @param {CaseEvent} event */
function handle(event) {
  const before = state;
  try {
    state = applyEvent(state, event);
  } catch (err) {
    console.warn("Skipped event", event.seq, err);
    return;
  }
  if (state === before) return;

  switch (event.type) {
    case "case_started":
      started = event.data;
      if (state.seed_tx) {
        const href = txUrl(state.chain, state.seed_tx);
        if (href) {
          const code = $("[data-seed-hash]");
          const link = document.createElement("a");
          Object.assign(link, { href, className: "tx-link", target: "_blank", rel: "noopener noreferrer" });
          code.replaceWith(link);
          link.append(code);
        }
      }
      logRow("ev--start", head("Case started", event) + `<p class="ev__text">${linkTxIds(esc(event.data.goal), state.chain)}</p>`, event);
      break;
    case "thought":
      logRow("ev--thought", head(`Step ${event.data.step}`, event) + `<p class="ev__text">${linkTxIds(esc(event.data.text), state.chain)}</p>`, event);
      break;
    case "tool_call":
    case "tool_result":
      toolRow(/** @type {any} */ (event));
      break;
    case "evidence":
      evidence.set(event.data.ev_id, event.data);
      break;
    case "graph_patch":
      graph.update(state.nodes, state.edges);
      if (event.data.actor === "investigator") {
        logRow("ev--steer", head("You edited the graph", event) + `<p class="ev__text">${event.data.ops.length} change(s)</p>`, event);
      }
      break;
    case "steer": {
      const d = event.data;
      const target = d.node_id ? state.nodes.find(n => n.id === d.node_id) : undefined;
      logRow("ev--steer",
        head("You", event, `<span class="ev__action">${esc(d.action.replace("_", " "))}</span>`) +
        (d.text ? `<p class="ev__text">${linkTxIds(esc(d.text), state.chain)}</p>` : "") +
        (target ? `<button type="button" class="link" data-node="${esc(target.id)}">${esc(target.label ?? short(target.address))}</button>` : ""),
        event);
      const card = d.question_id && questionCards.get(d.question_id);
      if (card) {
        card.classList.add("is-answered");
        for (const b of card.querySelectorAll("[data-option]")) {
          const o = /** @type {HTMLElement} */ (b).dataset.option ?? "";
          b.classList.toggle("is-chosen", o === d.text || (d.action === "stop" && /^stop/i.test(o)));
          /** @type {HTMLButtonElement} */ (b).disabled = true;
        }
      }
      break;
    }
    case "question":
      questionCard(event);
      break;
    case "report":
      report = event.data.audit ? event.data :
        { ...event.data, markdown: addMissingTxLinks(event.data.markdown, evidence) };
      logRow("ev--report", head("Report ready", event) + `<button type="button" class="btn btn--primary btn--sm" data-open-report>Open report</button>`, event);
      if (!loading) pulseFrom($(".bar [data-open-report]"));
      break;
    case "case_finished":
      finished = event.data;
      logRow("ev--finish", head(`Finished · ${event.data.status}`, event) +
        `<p class="ev__text">${event.data.steps} steps in ${fmtDuration(event.data.duration_ms)}</p>`, event);
      break;
    case "error":
      logRow("ev--error", head(event.data.recoverable ? "Error · recoverable" : "Error · stopped", event) +
        `<p class="ev__text">${esc(event.data.message)}</p>`, event);
      showBanner(event.data.message, event.data.recoverable);
      break;
  }

  renderHeader();
  renderComposer();
  if (event.type === "evidence" || event.type === "graph_patch" || event.type === "case_finished") renderInspector();
  if (!player) remember();
}

// ---------- header ----------

function renderHeader() {
  const status = state.status;
  const s = $("[data-state]");
  s.dataset.state = status;
  $("[data-state-label]").textContent = STATE_LABEL[status] ?? status;
  if (started) {
    $("[data-chain]").textContent = CHAINS[/** @type {1 | 43114} */ (started.chain)] ?? String(started.chain);
    const mode = $("[data-mode]");
    mode.hidden = false;
    mode.textContent = started.mode === "replay" ? "REPLAY" : "LIVE";
    mode.dataset.kind = started.mode;
    $("[data-seed]").hidden = false;
    $("[data-seed-hash]").textContent = short(state.seed_tx ?? state.seed_address);
    $("[data-seed-hash]").title = state.seed_tx ?? state.seed_address;
    $("[data-model]").textContent = started.model;
    $("[data-goal]").textContent = started.goal;
    $("[data-goal]").title = started.goal;
    document.title = `ChainSnitch — ${started.goal}`;
  }
  const stats = $("[data-stats]");
  if (finished) {
    const parts = [`${finished.steps} steps`, fmtDuration(finished.duration_ms)];
    if (finished.tokens != null) parts.push(`${finished.tokens.toLocaleString("en")} tokens`);
    if (finished.cost_usd != null) parts.push(`$${finished.cost_usd.toFixed(finished.cost_usd < 1 ? 3 : 2)}`);
    stats.textContent = parts.join(" · ");
    stats.hidden = false;
  }
  const active = !finished && (status === "running" || status === "waiting");
  /** @type {HTMLButtonElement} */ ($("[data-stop]")).disabled = !active;
  for (const b of document.querySelectorAll("[data-open-report]")) /** @type {HTMLButtonElement} */ (b).disabled = !report;
  $("[data-ev-count]").textContent = String(state.evidence.length);
}

function showBanner(/** @type {string} */ message, /** @type {boolean} */ recoverable) {
  const b = $("[data-banner]");
  b.hidden = false;
  b.dataset.recoverable = String(recoverable);
  $("[data-banner-title]").textContent = recoverable ? "Recoverable error" : "Investigation stopped";
  $("[data-banner-text]").textContent = recoverable
    ? message
    : `${message} The graph collected so far stays available.`;
}

// ---------- composer ----------

const composer = /** @type {HTMLFormElement} */ ($("[data-composer]"));
const composerText = /** @type {HTMLTextAreaElement} */ ($("[data-composer-text]"));

function openQuestion() {
  if (state.status !== "waiting") return null;
  const last = [...state.events].reverse().find(e => e.type === "question");
  return last?.type === "question" ? last.data : null;
}

function renderComposer() {
  const q = openQuestion();
  const closed = Boolean(finished) || state.status === "error";
  composerText.disabled = closed;
  composer.classList.toggle("is-answer", Boolean(q));
  composerText.placeholder = closed ? "The case has ended" : q ? "Answer the agent’s question…" : "Message the agent…";
}

composer.addEventListener("submit", async e => {
  e.preventDefault();
  const text = composerText.value.trim();
  if (!text) return;
  const q = openQuestion();
  const ok = await send(q ? { action: "answer", question_id: q.question_id, text } : { action: "message", text });
  if (ok) composerText.value = "";
});
composerText.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    composer.requestSubmit();
  }
});

/** @param {SteerRequest} input */
async function send(input) {
  if (player) {
    const r = player.steer(input);
    if (!r.ok) toast(r.message, "warn");
    return r.ok;
  }
  try {
    await api.steer(state.case_id, input);
    return true;
  } catch (err) {
    toast(readError(err), "warn");
    return false;
  }
}

// ---------- inspector ----------

const inspector = $("[data-inspector]");

/** @param {{kind: "node" | "edge" | "evidence", id: string} | null} sel */
function select(sel) {
  selection = sel;
  graph.select(sel && sel.kind !== "evidence" ? { kind: sel.kind, id: sel.id } : null);
  if (sel) tab = "details";
  renderInspector();
}

function renderTabs() {
  for (const b of document.querySelectorAll("[data-tab]")) {
    b.setAttribute("aria-selected", String(/** @type {HTMLElement} */ (b).dataset.tab === tab));
  }
}

function renderInspector() {
  renderTabs();
  if (tab === "evidence") {
    inspector.innerHTML = state.evidence.length
      ? `<ul class="ev-list">${state.evidence.map(ev =>
          `<li><button type="button" class="ev-list__item${selection?.kind === "evidence" && selection.id === ev.ev_id ? " is-selected" : ""}" data-ev="${esc(ev.ev_id)}">` +
          `<span class="chip chip--static">${esc(ev.ev_id)}</span><span class="ev-list__kind">${esc(ev.kind)}</span>` +
          `<span class="ev-list__title">${esc(ev.title)}</span></button></li>`).join("")}</ul>`
      : `<p class="inspector__hint">No evidence yet. Each fetched record lands here as the agent works.</p>`;
    return;
  }
  if (!selection) {
    inspector.innerHTML = `<p class="inspector__hint">Click a wallet, a transfer or an <span class="chip chip--static">EV</span> chip to inspect it.</p>`;
    return;
  }
  if (selection.kind === "node") {
    const n = state.nodes.find(x => x.id === selection?.id);
    inspector.innerHTML = n ? nodeView(n) : gone("This wallet was removed from the graph.");
  } else if (selection.kind === "edge") {
    const e = state.edges.find(x => x.id === selection?.id);
    inspector.innerHTML = e ? edgeView(e) : gone("This transfer was removed from the graph.");
  } else {
    showEvidence(selection.id);
  }
  inspector.scrollTop = 0;
}

const gone = (/** @type {string} */ t) => `<p class="inspector__hint">${esc(t)}</p>`;

const row = (/** @type {string} */ k, /** @type {string} */ v, copyValue = "") =>
  `<div class="kv"><dt>${esc(k)}</dt><dd>${v}${copyValue ? `<button type="button" class="copy" data-copy="${esc(copyValue)}" aria-label="Copy ${esc(k)}">⧉</button>` : ""}</dd></div>`;

/** @param {GraphNode} n */
function nodeView(n) {
  const related = state.edges.filter(e => e.from === n.id || e.to === n.id);
  return `<header class="insp-head"><span class="badge">${CHAINS[n.chain] ?? n.chain}</span><span class="badge badge--role" data-role="${esc(n.role)}">${esc(n.role)}</span><span class="badge">${esc(n.status)}</span></header>` +
    `<h3 class="insp-title">${esc(n.label ?? short(n.address))}</h3>` +
    `<dl class="kvs">` +
      row("address", `<code class="wrap">${esc(n.address)}</code>`, n.address) +
      (n.label ? row("label", esc(n.label)) : "") +
      (n.label_source ? row("label source", esc(n.label_source)) : "") +
      row("role", esc(n.role)) + row("status", esc(n.status)) +
    `</dl>` +
    (n.note ? `<p class="insp-note">${linkTxIds(esc(n.note), n.chain)}</p>` : "") +
    `<div class="insp-actions">` +
      `<button type="button" class="btn btn--ghost btn--sm" data-act="deep_dive" data-node-act="${esc(n.id)}">Deep Dive</button>` +
      `<button type="button" class="btn btn--ghost btn--sm" data-act="prune" data-node-act="${esc(n.id)}">Prune</button>` +
      `<button type="button" class="btn btn--ghost btn--sm" data-act="pin" data-node-act="${esc(n.id)}">Pin</button>` +
    `</div>` +
    `<h4 class="insp-sub">Transfers (${related.length})</h4>` +
    `<ul class="rel">${related.map(e => {
      const out = e.from === n.id;
      const other = state.nodes.find(x => x.id === (out ? e.to : e.from));
      return `<li><button type="button" class="rel__item" data-edge="${esc(e.id)}">` +
        `<span class="rel__dir">${out ? "out →" : "in ←"}</span><span class="rel__amt">${esc(e.amount)}</span>` +
        `<span class="rel__who">${esc(other ? other.label ?? short(other.address) : "?")}</span></button>` +
        `<span class="rel__chips">${evChips(e.ev_ids)}</span></li>`;
    }).join("")}</ul>`;
}

/** @param {GraphEdge} e */
function edgeView(e) {
  const from = state.nodes.find(x => x.id === e.from), to = state.nodes.find(x => x.id === e.to);
  const style = e.ev_ids.length ? e.kind : "no source";
  return `<header class="insp-head"><span class="badge">${CHAINS[e.chain] ?? e.chain}</span><span class="badge badge--kind" data-kind="${esc(style)}">${esc(style)}</span>${e.reason ? `<span class="badge badge--reason">${esc(e.reason)}</span>` : ""}</header>` +
    `<h3 class="insp-title insp-title--amount">${esc(e.amount)}</h3>` +
    `<p class="insp-route"><button type="button" class="link" data-node="${esc(e.from)}">${esc(from?.label ?? short(from?.address ?? e.from))}</button> → ` +
    `<button type="button" class="link" data-node="${esc(e.to)}">${esc(to?.label ?? short(to?.address ?? e.to))}</button></p>` +
    `<dl class="kvs">` +
      row("amount_wei", `<code class="wrap">${esc(e.amount_wei)}</code>`, e.amount_wei) +
      row("asset", esc(e.asset)) +
      (e.token_contract ? row("token_contract", `<code class="wrap">${esc(e.token_contract)}</code>`, e.token_contract) : "") +
      (e.tx_hash ? row("tx_hash", `<code class="wrap">${linkTxIds(esc(e.tx_hash), e.chain)}</code>`, e.tx_hash) : "") +
      (e.target_tx_hash ? row("target_tx_hash", `<code class="wrap">${linkTxIds(esc(e.target_tx_hash), e.target_chain ?? e.chain)}</code>`, e.target_tx_hash) : "") +
      row("block", esc(String(e.block))) +
      row("timestamp", esc(e.timestamp)) +
      row("kind", esc(e.kind)) +
      (e.reason ? row("reason", esc(e.reason)) : "") +
    `</dl>` +
    (e.note ? `<p class="insp-note">${linkTxIds(esc(e.note), e.chain)}</p>` : "") +
    `<h4 class="insp-sub">Evidence</h4>` +
    (e.ev_ids.length ? `<p class="ev__chips">${evChips(e.ev_ids)}</p>` : `<p class="inspector__hint">No source: this edge cites no evidence.</p>`);
}

async function showEvidence(/** @type {string} */ id) {
  let ev = evidence.get(id);
  if (!ev && !player) {
    inspector.innerHTML = `<p class="inspector__hint">Loading ${esc(id)}…</p>`;
    try {
      ev = await api.evidence(state.case_id, id);
      evidence.set(id, ev);
    } catch (err) {
      if (selection?.id === id) inspector.innerHTML = gone(`Could not load ${id}: ${readError(err)}`);
      return;
    }
  }
  if (selection?.kind !== "evidence" || selection.id !== id) return;
  if (!ev) { inspector.innerHTML = gone(`${id} is not in this case.`); return; }
  const raw = JSON.stringify(ev.raw, null, 2);
  inspector.innerHTML =
    `<header class="insp-head"><span class="chip chip--static">${esc(ev.ev_id)}</span><span class="badge">${esc(ev.kind)}</span><span class="badge">${ev.kind === "page" ? "Off-chain" : CHAINS[ev.chain] ?? ev.chain}</span></header>` +
    `<h3 class="insp-title">${esc(ev.title)}</h3>` +
    `<dl class="kvs">${Object.entries(ev.summary).map(([k, v]) => {
      const s = String(v);
      const long = s.length > 24;
      if (["tx_hash", "btc_txid", "target_tx_hash"].includes(k)) {
        return row(k, `<code class="wrap">${linkTxIds(esc(s), ev.chain)}</code>`, s);
      }
      return row(k, long ? `<code class="wrap">${esc(s)}</code>` : esc(s), long ? s : "");
    }).join("")}</dl>` +
    `<h4 class="insp-sub">Sources (${ev.sources.length})</h4>` +
    `<ul class="sources">${ev.sources.map(src => {
      const url = safeUrl(src.url);
      let host = src.url;
      try { const u = new URL(src.url); host = u.host + u.pathname; } catch { /* keep raw */ }
      return `<li>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(url)}">${esc(host)}<span aria-hidden="true"> ↗</span></a>` : `<span>${esc(src.url)}</span>`}` +
        `<span class="sources__meta">fetched ${esc(src.fetched_at)}</span>` +
        (src.sha256 ? `<span class="sources__meta">sha256 <code title="${esc(src.sha256)}">${esc(src.sha256.slice(0, 16))}…</code></span>` : "") +
        `</li>`;
    }).join("")}</ul>` +
    `<details class="raw"><summary>Raw response <button type="button" class="copy" data-copy-raw aria-label="Copy raw JSON">⧉</button></summary>` +
    `<pre>${esc(raw)}</pre></details>`;
  inspector.querySelector("[data-copy-raw]")?.addEventListener("click", e => {
    e.preventDefault();
    copy(raw, "Raw JSON copied");
  });
}

// ---------- context menu ----------

const menu = $("[data-menu]");
function openMenu(/** @type {GraphNode} */ node, /** @type {number} */ x, /** @type {number} */ y) {
  menu.innerHTML =
    `<p class="menu__title">${esc(node.label ?? short(node.address))}</p>` +
    `<button type="button" role="menuitem" data-act="deep_dive">Deep Dive</button>` +
    `<button type="button" role="menuitem" data-act="prune">Prune branch</button>` +
    `<button type="button" role="menuitem" data-act="pin">Pin</button>`;
  menu.dataset.node = node.id;
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, innerWidth - r.width - 8) + "px";
  menu.style.top = Math.min(y, innerHeight - r.height - 8) + "px";
  /** @type {HTMLElement | null} */ (menu.querySelector("button"))?.focus();
}
menu.addEventListener("click", e => {
  const act = /** @type {HTMLElement} */ (e.target).closest("button")?.dataset.act;
  if (act && menu.dataset.node) send(/** @type {SteerRequest} */ ({ action: act, node_id: menu.dataset.node }));
  menu.hidden = true;
});

// ---------- report (Screen 3) ----------

const dialog = /** @type {HTMLDialogElement} */ ($("[data-report]"));

function openReport() {
  if (!report) return;
  $("[data-report-body]").innerHTML = renderMarkdown(report.markdown, report.citations, state.chain);
  const parts = [`Status: ${finished?.status ?? state.status}`];
  if (finished) {
    parts.push(`${finished.steps} steps`, fmtDuration(finished.duration_ms));
    if (finished.tokens != null) parts.push(`${finished.tokens.toLocaleString("en")} tokens`);
    if (finished.cost_usd != null) parts.push(`$${finished.cost_usd.toFixed(3)}`);
  }
  const bad = report.citations.filter(c => !c.ok).length;
  parts.push(bad ? `${bad} missing references` : `${report.citations.length} references found`);
  const rejected = report.claims?.filter(c => !c.ok).length ?? 0;
  if (rejected) parts.push(`${rejected} unsupported lines excluded`);
  if (report.audit?.incomplete_scans.length) parts.push("Partial scan");
  if (report.audit && (!report.audit.connected || report.audit.missing_seed_edges.length)) parts.push("Graph incomplete");
  $("[data-report-summary]").textContent = parts.join(" · ");
  dialog.showModal();
}

$("[data-report-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
$("[data-report-copy]").addEventListener("click", () => report && copy(report.markdown, "Markdown copied"));
$("[data-report-download]").addEventListener("click", () => {
  if (!report) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([report.markdown], { type: "text/markdown" }));
  a.download = `chainsnitch-${state.case_id}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("[data-report-print]").addEventListener("click", () => window.print());

// ---------- global wiring ----------

document.addEventListener("click", e => {
  const t = /** @type {HTMLElement} */ (e.target);
  if (!t.closest("[data-menu]")) menu.hidden = true;

  const ev = /** @type {HTMLElement | null} */ (t.closest("[data-ev]"));
  if (ev) {
    e.preventDefault();
    e.stopPropagation();
    if (ev.classList.contains("chip--warn")) toast(`${ev.dataset.ev} is cited but not verified against evidence`, "warn");
    if (dialog.open) dialog.close();
    select({ kind: "evidence", id: /** @type {string} */ (ev.dataset.ev) });
    return;
  }
  const node = /** @type {HTMLElement | null} */ (t.closest("[data-node]"));
  if (node?.dataset.node) return select({ kind: "node", id: node.dataset.node });
  const edge = /** @type {HTMLElement | null} */ (t.closest("[data-edge]"));
  if (edge?.dataset.edge) return select({ kind: "edge", id: edge.dataset.edge });
  const act = /** @type {HTMLElement | null} */ (t.closest("[data-node-act]"));
  if (act?.dataset.nodeAct) return void send(/** @type {SteerRequest} */ ({ action: act.dataset.act, node_id: act.dataset.nodeAct }));
  const cp = /** @type {HTMLElement | null} */ (t.closest("[data-copy]"));
  if (cp?.dataset.copy) return void copy(cp.dataset.copy);
  if (t.closest("[data-open-report]")) return openReport();
  const tabBtn = /** @type {HTMLElement | null} */ (t.closest("[data-tab]"));
  if (tabBtn?.dataset.tab) { tab = tabBtn.dataset.tab; renderInspector(); }
}, true);

document.addEventListener("keydown", e => {
  if (e.key === "Escape") { menu.hidden = true; tip(null); }
});
addEventListener("scroll", () => { menu.hidden = true; }, true);

$("[data-copy-seed]").addEventListener("click", () => started && copy(state.seed_tx ?? state.seed_address, "Seed copied"));
$("[data-stop]").addEventListener("click", () => send({ action: "stop" }));
$("[data-banner-close]").addEventListener("click", () => { $("[data-banner]").hidden = true; });

const speed = $("[data-speed]");
speed.addEventListener("click", e => {
  const b = /** @type {HTMLElement} */ (e.target).closest("button");
  if (!b || !player) return;
  for (const x of speed.querySelectorAll("button")) x.setAttribute("aria-checked", String(x === b));
  player.setRate(Number(b.dataset.rate));
});

/** Keep the case on the "my cases" screen (there is no list endpoint). */
function remember() {
  if (!started) return;
  try {
    const list = JSON.parse(localStorage.getItem("chainsnitch.cases") || "[]");
    const prev = list.find((/** @type {any} */ c) => c.case_id === state.case_id);
    const summary = {
      case_id: state.case_id, chain: started.chain, tx_hash: state.seed_tx, address: state.seed_address, goal: started.goal,
      status: state.status, created_at: prev?.created_at ?? new Date().toISOString(),
      nodes: state.nodes.length, evidence: state.evidence.length,
    };
    localStorage.setItem("chainsnitch.cases", JSON.stringify([summary, ...list.filter((/** @type {any} */ c) => c.case_id !== state.case_id)]));
  } catch { /* storage full or blocked: the list is a convenience */ }
}

// ---------- start ----------

async function start() {
  if (replayName) {
    let recording;
    try {
      recording = await loadRecording(replayName);
    } catch (err) {
      showBanner(`Could not load the “${replayName}” recording: ${readError(err)}.`, false);
      return;
    }
    player = new ReplayPlayer(recording, handle);
    state = emptyCase(player.caseId);
    speed.hidden = false;
    loading = false;
    player.play();
    return;
  }
  if (!urlId) {
    showBanner("No case id in the address.", false);
    return;
  }
  try {
    const snap = await api.snapshot(urlId);
    for (const event of snap.events) handle(event);
  } catch (err) {
    showBanner(`Could not load case ${urlId}: ${readError(err)}.`, false);
    loading = false;
    return;
  }
  loading = false;
  graph.fit();
  api.stream(urlId, handle, () => toast("Connection lost. Reconnecting…", "warn"));
}

renderHeader();
renderComposer();
start();
