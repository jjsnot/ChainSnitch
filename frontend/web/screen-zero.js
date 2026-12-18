// @ts-check
// Screen zero: Grok token setup.
import { boostOn, pulseFrom } from "./raster.js";

const STORAGE_KEY = "chainsnitch.grokToken";

// ---------- The living word ----------

const link = /** @type {HTMLAnchorElement} */ (document.querySelector(".token-link"));
boostOn(link);
link.addEventListener("click", () => pulseFrom(link));

// ---------- Form ----------

const form = /** @type {HTMLFormElement} */ (document.querySelector(".token-form"));
const input = /** @type {HTMLInputElement} */ (form.elements.namedItem("token"));
const toggle = /** @type {HTMLButtonElement} */ (form.querySelector("[data-toggle]"));
const ok = /** @type {HTMLButtonElement} */ (form.querySelector(".ok"));
const okLabel = /** @type {HTMLElement} */ (ok.querySelector(".ok__label"));
const okArrow = /** @type {HTMLElement} */ (ok.querySelector(".ok__arrow"));
const status = /** @type {HTMLElement} */ (form.querySelector(".status"));

const saved = sessionStorage.getItem(STORAGE_KEY);
if (saved) input.value = saved;

// With XAI_API_KEY in the backend's .env, a key here is optional.
fetch("/api/health")
  .then(r => r.ok ? r.json() : null)
  .then(health => {
    if (!health?.grok_configured) return;
    const skip = /** @type {HTMLElement} */ (document.querySelector("[data-skip]"));
    /** @type {HTMLElement} */ (skip.querySelector("[data-skip-text]")).textContent = `This server already has a Grok key (${health.model})`;
    skip.hidden = false;
  })
  .catch(() => { /* no backend: the key here is the only one */ });

toggle.addEventListener("click", () => {
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  toggle.textContent = show ? "Hide" : "Show";
  toggle.setAttribute("aria-pressed", String(show));
  input.focus();
});

function say(/** @type {string} */ text, /** @type {"ok" | "error" | ""} */ tone = "") {
  status.textContent = text;
  status.className = "status is-shown" + (tone ? " is-" + tone : "");
}

input.addEventListener("input", () => {
  form.classList.remove("is-error");
  if (ok.classList.contains("is-done")) {
    ok.classList.remove("is-done");
    okLabel.textContent = "Submit";
    okArrow.textContent = "→";
  }
  status.classList.remove("is-shown");
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const token = input.value.trim();

  form.classList.remove("is-error");
  void form.offsetWidth; // restart the shake animation

  if (!token) {
    form.classList.add("is-error");
    say("Paste your key first", "error");
    input.focus();
    return;
  }
  if (!/^xai-[A-Za-z0-9_-]{16,}$/.test(token)) {
    form.classList.add("is-error");
    say("xAI keys start with “xai-”", "error");
    input.focus();
    return;
  }

  ok.classList.add("is-busy");
  setTimeout(() => {
    ok.classList.remove("is-busy");
    ok.classList.add("is-done");
    okLabel.textContent = "Saved";
    okArrow.textContent = "✓";
    sessionStorage.setItem(STORAGE_KEY, token);
    say("Token saved for this tab", "ok");
    pulseFrom(ok);
    document.dispatchEvent(new CustomEvent("chainsnitch:token", { detail: { token } }));
    setTimeout(() => { location.href = "/cases"; }, 1100);
  }, 450);
});
