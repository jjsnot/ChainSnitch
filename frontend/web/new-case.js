// @ts-check
// New case: pick a network, give a transaction or address and a goal, then
// POST /api/cases and open the workspace at /cases/{case_id}.
import { caseApi } from "/src/api.ts";
import { boostOn, pulseFrom } from "/raster.js";

/** @typedef {import("/src/contract.ts").CreateCase} CreateCase */

const api = caseApi();
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const TX = /^0x[0-9a-fA-F]{64}$/;
const CASES_KEY = "chainsnitch.cases";

/** The recorded Ronin run the dev server and the real backend can replay. */
const RONIN = {
  chain: /** @type {1} */ (1),
  tx_hash: "0x47798dbe0585d1c5635ecbd7b16d18ad5d81577f523e2ea42d87190bcbda0715",
  goal: "Follow the 500 ETH from this transaction and tell me where it went.",
  replay: "ronin",
};

const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s));
const form = /** @type {HTMLFormElement} */ ($("[data-form]"));
const tx = /** @type {HTMLInputElement} */ (form.elements.namedItem("tx_hash"));
const goal = /** @type {HTMLTextAreaElement} */ (form.elements.namedItem("goal"));
const txField = $("[data-tx-field]");
const txHint = $("[data-tx-hint]");
const status = $("[data-status]");
const ok = /** @type {HTMLButtonElement} */ (form.querySelector(".ok"));
const okLabel = /** @type {HTMLElement} */ (ok.querySelector(".ok__label"));
const pill = $("[data-replay-pill]");

/** @type {string | null} */ let replay = null;
let busy = false;

const TX_HINT = "";

function chain() {
  const picked = /** @type {HTMLInputElement | null} */ (form.querySelector('input[name="chain"]:checked'));
  return /** @type {1 | 43114} */ (Number(picked?.value ?? 1));
}

function say(/** @type {string} */ text, /** @type {"ok" | "error" | ""} */ tone = "") {
  status.textContent = text;
  status.className = "status is-shown" + (tone ? " is-" + tone : "");
}

function hush() {
  status.classList.remove("is-shown");
  form.classList.remove("is-error");
  txField.classList.remove("is-bad");
}

function checkTx(/** @type {boolean} */ strict) {
  const value = tx.value.trim();
  const valid = TX.test(value) || ADDRESS.test(value);
  txField.classList.toggle("is-valid", valid);
  if (valid) {
    txHint.textContent = ""; // the check mark in the field says it
    txHint.className = "nc-hint";
  } else if (strict || value.length >= 66) {
    txHint.textContent = !value ? "Paste a transaction hash or wallet address." : "Use 0x followed by 40 hex characters for an address or 64 for a transaction.";
    txHint.className = "nc-hint is-error";
  } else {
    txHint.textContent = TX_HINT;
    txHint.className = "nc-hint";
  }
  return valid;
}

function setReplay(/** @type {string | null} */ name) {
  replay = name;
  pill.hidden = !name;
  if (name) $("[data-replay-name]").textContent = name;
}

// ---------- inputs ----------

const unpick = () => { for (const b of document.querySelectorAll(".preset.is-picked")) b.classList.remove("is-picked"); };

tx.addEventListener("input", () => {
  hush();
  unpick();
  if (replay && tx.value.trim() !== RONIN.tx_hash) setReplay(null);
  checkTx(false);
});
tx.addEventListener("blur", () => { if (tx.value.trim()) checkTx(true); });

goal.addEventListener("input", () => {
  hush();
  unpick();
  if (replay && goal.value.trim() !== RONIN.goal) setReplay(null);
});

for (const input of form.querySelectorAll('input[name="chain"]')) {
  input.addEventListener("change", () => {
    hush();
    if (replay && chain() !== RONIN.chain) setReplay(null);
    pulseFrom(/** @type {Element} */ (input.closest(".chain")));
  });
}

$("[data-paste]").addEventListener("click", async () => {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    tx.value = text;
    tx.dispatchEvent(new Event("input"));
    checkTx(true);
    tx.focus();
  } catch {
    say("The browser blocked clipboard access. Paste with ⌘V.", "error");
    tx.focus();
  }
});

for (const idea of form.querySelectorAll(".idea")) {
  idea.addEventListener("click", () => {
    goal.value = idea.textContent ?? "";
    goal.dispatchEvent(new Event("input"));
    goal.focus();
  });
}

$("[data-try-replay]").addEventListener("click", () => {
  /** @type {HTMLInputElement} */ (form.querySelector('input[name="chain"][value="1"]')).checked = true;
  tx.value = RONIN.tx_hash;
  goal.value = RONIN.goal;
  hush();
  checkTx(true);
  setReplay(RONIN.replay);
  pulseFrom(form);
  ok.focus();
});

$("[data-replay-clear]").addEventListener("click", () => setReplay(null));

// ⌘/Ctrl + Enter submits from anywhere in the form, including the goal.
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
$("[data-mod]").textContent = mac ? "⌘" : "Ctrl";
form.addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    form.requestSubmit();
  }
});

// ---------- backend capabilities ----------

const esc = (/** @type {unknown} */ v) => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CHAINS = { 1: "ETH", 43114: "AVAX" };

/** The key from screen zero; sent with each new case, kept only in this tab. */
const tabKey = () => sessionStorage.getItem("chainsnitch.grokToken") || "";

/** @type {import("/src/contract.ts").HealthResponse | null} The real backend, once it answers. */
let backend = null;

/** Grok status: the backend's /api/health when it exists, else the key from screen zero. */
async function showGrokStatus() {
  const note = $("[data-token-note]");
  try {
    backend = await api.health();
  } catch { /* the dev replay server has no health route */ }
  const missing = backend ? !backend.grok_configured && !tabKey() : !tabKey();
  note.classList.toggle("is-warn", Boolean(backend) && missing);
  if (missing) {
    note.innerHTML = `No Grok key yet. <a href="/#key">Set it up</a>`;
  } else if (backend) {
    note.textContent = `Grok ready · ${backend.model}` + (tabKey() ? " · your key" : "");
  } else {
    note.textContent = "Grok key set for this tab.";
  }
}

/** One-click demo cases from /api/presets; the Ronin replay link when there are none. */
async function showPresets() {
  /** @type {import("/src/contract.ts").PresetCase[]} */
  let presets = [];
  try {
    presets = await api.presets();
  } catch { /* older dev server */ }
  if (!Array.isArray(presets) || !presets.length) {
    $("[data-try-replay]").hidden = false;
    return;
  }
  const list = $("[data-presets-list]");
  list.innerHTML = presets.map((p, i) =>
    `<li><button type="button" class="preset" data-preset="${i}">` +
      `<svg class="frame" aria-hidden="true"><rect class="frame__rect"/></svg>` +
      `<span class="preset__top"><span class="preset__chain">${esc(CHAINS[p.chain] ?? p.chain)}</span>` +
      p.tags.slice(0, 2).map(t => `<span class="preset__tag">#${esc(t)}</span>`).join("") + `</span>` +
      `<span class="preset__title">${esc(p.title)}</span>` +
      `<span class="preset__sub">${esc(p.subtitle)}</span>` +
    `</button></li>`).join("");
  $("[data-presets]").hidden = false;
  list.addEventListener("click", e => {
    const btn = /** @type {HTMLElement} */ (e.target).closest("[data-preset]");
    if (!btn) return;
    const p = presets[Number(/** @type {HTMLElement} */ (btn).dataset.preset)];
    for (const b of list.querySelectorAll(".preset")) b.classList.toggle("is-picked", b === btn);
    /** @type {HTMLInputElement} */ (form.querySelector(`input[name="chain"][value="${p.chain}"]`)).checked = true;
    tx.value = p.tx_hash;
    goal.value = p.default_goal;
    setReplay(null);
    hush();
    checkTx(true);
    pulseFrom(btn);
    ok.focus();
  });
}

showGrokStatus();
showPresets();

boostOn(ok);

// ---------- submit ----------

function remember(/** @type {string} */ case_id, /** @type {CreateCase} */ input) {
  try {
    const list = JSON.parse(localStorage.getItem(CASES_KEY) || "[]");
    const summary = {
      case_id, chain: input.chain, tx_hash: input.tx_hash, address: input.address, goal: input.goal ?? "",
      status: "running", created_at: new Date().toISOString(), nodes: 0, evidence: 0,
    };
    localStorage.setItem(CASES_KEY, JSON.stringify([summary, ...list.filter((/** @type {any} */ c) => c.case_id !== case_id)]));
  } catch { /* the list is a convenience */ }
}

/** FastAPI answers {"detail": "…"} or {"detail": [{msg}]}; show the human part. */
function readError(/** @type {unknown} */ err) {
  const text = (err instanceof Error ? err.message : String(err)).replace(/^ChainSnitch HTTP \d+: /, "");
  try {
    const { detail } = JSON.parse(text);
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map(d => String(d.msg ?? d).replace(/^Value error, /, "")).join("; ");
  } catch { /* plain text */ }
  return text.replace(/^"|"$/g, "");
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (busy) return;
  hush();
  void form.offsetWidth; // restart the shake

  if (!checkTx(true)) {
    form.classList.add("is-error");
    txField.classList.add("is-bad");
    say("Check the transaction hash or wallet address", "error");
    tx.focus();
    return;
  }

  // The real backend has no replay mode: the browser plays the recording itself.
  if (replay && backend) {
    location.href = `/cases/${replay}-demo?replay=${encodeURIComponent(replay)}`;
    return;
  }

  if (backend && !backend.grok_configured && !tabKey()) {
    form.classList.add("is-error");
    say("Set your Grok key first", "error");
    return;
  }

  const seed = tx.value.trim();
  /** @type {CreateCase} */
  const input = { chain: chain() };
  if (ADDRESS.test(seed)) input.address = seed;
  else input.tx_hash = seed;
  const text = goal.value.trim();
  if (text) input.goal = text;
  // Only the dev replay server reads "replay"; the real backend ignores unknown fields.
  if (replay) /** @type {any} */ (input).replay = replay;

  busy = true;
  ok.classList.add("is-busy");
  okLabel.textContent = "Opening case";
  try {
    const { case_id } = await api.create(input, tabKey() || undefined);
    remember(case_id, input);
    ok.classList.remove("is-busy");
    ok.classList.add("is-done");
    okLabel.textContent = "Case opened";
    say("Taking you to the workspace", "ok");
    pulseFrom(ok);
    setTimeout(() => { location.href = "/cases/" + encodeURIComponent(case_id); }, 700);
  } catch (err) {
    busy = false;
    ok.classList.remove("is-busy");
    okLabel.textContent = "Start investigation";
    form.classList.add("is-error");
    say(readError(err) || "Could not open the case", "error");
  }
});

// Arriving with ?replay=ronin (from a demo link) prefills the recording.
if (new URLSearchParams(location.search).get("replay") === "ronin") $("[data-try-replay]").click();
