// @ts-check
// Screen 1: my cases, or an invitation to start the first one.
import { txUrl } from "./transactions.js";
import { caseApi } from "/src/api.ts";
import { boostOn, pulseFrom } from "/raster.js";

/**
 * One card. Live cases come from GET /api/cases; the browser adds what the
 * backend does not keep (when the case was opened) and the replays it played.
 * @typedef {{
 *   case_id: string,
 *   chain: 1 | 43114,
 *   tx_hash?: string,
 *   address?: string,
 *   goal?: string,
 *   status: "running" | "waiting" | "done" | "stopped" | "error",
 *   created_at?: string,
 *   nodes?: number,
 *   evidence?: number,
 *   replay?: string,
 * }} CaseSummary
 */

const CASES_KEY = "chainsnitch.cases";
const CHAINS = { 1: "ETH", 43114: "AVAX" };
const STATUS = { running: "Running", waiting: "Needs you", done: "Done", stopped: "Stopped", error: "Error" };

/** The recorded Ronin run in contract/ronin_events.json, shown with ?demo. */
/** @type {CaseSummary} */
const RONIN_REPLAY = {
  case_id: "ronin-demo",
  chain: 1,
  tx_hash: "0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715",
  goal: "Follow the 500 ETH from this transaction and tell me where it went.",
  status: "done",
  created_at: new Date(Date.now() - 2 * 3600e3).toISOString(),
  nodes: 3,
  evidence: 3,
  replay: "ronin",
};

/** @returns {CaseSummary[]} */
function localCases() {
  try {
    const list = JSON.parse(localStorage.getItem(CASES_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Backend list first (fresh status and counts), then cases only this browser knows. */
async function loadCases() {
  if (new URLSearchParams(location.search).has("demo")) return { cases: [RONIN_REPLAY], live: false };
  const local = localCases();
  /** @type {import("/src/contract.ts").CaseSummary[]} */
  let remote;
  try {
    remote = await caseApi().list();
  } catch {
    return { cases: local, live: false }; // no backend: what this browser remembers
  }
  const known = new Map(local.map(c => [c.case_id, c]));
  /** @type {CaseSummary[]} */
  const merged = remote.map(r => ({
    case_id: r.case_id,
    chain: r.chain,
    tx_hash: r.seed_tx,
    address: r.seed_address,
    goal: r.goal,
    status: r.status,
    nodes: r.nodes_count,
    evidence: r.evidence_count,
    created_at: known.get(r.case_id)?.created_at,
  }));
  const ids = new Set(remote.map(r => r.case_id));
  // Replays never reach the backend; a live case it no longer has is gone.
  return { cases: [...merged, ...local.filter(c => c.replay && !ids.has(c.case_id))], live: true };
}

const shortHash = (/** @type {string} */ h) => h.length > 14 ? `${h.slice(0, 6)}…${h.slice(-4)}` : h;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function ago(/** @type {string} */ iso) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps = /** @type {const} */ ([[60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.35, "week"], [12, "month"], [Infinity, "year"]]);
  let value = s;
  for (const [size, unit] of steps) {
    if (Math.abs(value) < size) return relative.format(Math.round(value), unit);
    value /= size;
  }
  return "";
}

function caseHref(/** @type {CaseSummary} */ c) {
  const path = "/cases/" + encodeURIComponent(c.case_id);
  return c.replay ? `${path}?replay=${encodeURIComponent(c.replay)}` : path;
}

function renderCard(/** @type {CaseSummary} */ c, /** @type {number} */ index) {
  const tpl = /** @type {HTMLTemplateElement} */ (document.getElementById("case-card"));
  const li = /** @type {HTMLLIElement} */ (tpl.content.firstElementChild?.cloneNode(true));
  li.style.setProperty("--i", String(3 + index));
  const a = /** @type {HTMLAnchorElement} */ (li.querySelector("[data-goal]"));
  a.href = caseHref(c);
  li.querySelector(".case")?.setAttribute("data-state", c.status);
  const href = txUrl(c.chain, c.tx_hash ?? "");
  if (href) li.querySelector("[data-tx]")?.setAttribute("href", href);
  const set = (/** @type {string} */ key, /** @type {string} */ text) => {
    const el = li.querySelector(`[data-${key}]`);
    if (el) el.textContent = text;
  };
  set("chain", (CHAINS[c.chain] ?? `CHAIN ${c.chain}`) + (c.replay ? " · REPLAY" : ""));
  set("status", STATUS[c.status] ?? c.status);
  set("goal", c.goal || "Trace funds from the seed transaction");
  set("tx", "seed " + shortHash(c.tx_hash ?? c.address ?? ""));
  const stats = [];
  if (c.nodes != null) stats.push(`${c.nodes} wallets`);
  if (c.evidence != null) stats.push(`${c.evidence} EV`);
  if (c.created_at) stats.push(ago(c.created_at));
  set("stats", stats.join(" · "));
  a.setAttribute("aria-label", [`${c.goal || "Case"} — ${STATUS[c.status] ?? c.status}`, c.created_at && ago(c.created_at)].filter(Boolean).join(", "));
  return li;
}

/** Ask the backend for fresh status; quietly keep the stored one if it is not there. */
async function refresh(/** @type {CaseSummary} */ c, /** @type {HTMLElement} */ card) {
  if (c.replay || c.status === "done" || c.status === "error" || c.status === "stopped") return;
  try {
    const response = await fetch(`/api/cases/${encodeURIComponent(c.case_id)}`);
    if (!response.ok) return;
    const snap = await response.json();
    card.dataset.state = snap.status;
    const status = card.querySelector("[data-status]");
    if (status) status.textContent = STATUS[/** @type {keyof typeof STATUS} */ (snap.status)] ?? snap.status;
  } catch {
    // No backend running: the stored summary is the best we have.
  }
}

// Newest first; cases opened in another browser have no time and go last.
const { cases, live } = await loadCases();
cases.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
const list = /** @type {HTMLElement} */ (document.querySelector('[data-view="list"]'));
const empty = /** @type {HTMLElement} */ (document.querySelector('[data-view="empty"]'));

if (cases.length) {
  list.hidden = false;
  const ul = /** @type {HTMLElement} */ (list.querySelector("[data-cases]"));
  cases.forEach((c, i) => {
    const li = renderCard(c, i);
    ul.append(li);
    // The backend list is already fresh; only stored summaries need a check.
    if (!live) refresh(c, /** @type {HTMLElement} */ (li.querySelector(".case")));
  });
} else {
  empty.hidden = false;
}

// Every case tile and call to action lights the raster and sends a ring on click.
for (const el of document.querySelectorAll(".case, .starter__cta")) {
  const target = /** @type {HTMLElement} */ (el);
  boostOn(target);
  target.addEventListener("click", () => pulseFrom(target));
}
