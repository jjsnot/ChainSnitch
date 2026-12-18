// @ts-check
// Money-trail graph: HTML nodes over an SVG edge layer, laid out top to bottom
// in rows by hop distance from the seed. Pan by dragging, zoom with the wheel.
// It only renders what graph_patch produced; it never edits the graph itself.

/** @typedef {import("/src/contract.ts").GraphNode} GraphNode */
/** @typedef {import("/src/contract.ts").GraphEdge} GraphEdge */

import { txUrl } from "./transactions.js";

const SVG = "http://www.w3.org/2000/svg";
const NODE_W = 216;
const NODE_H = 76;
const ROW_GAP = 120;   // between hops (vertical)
const SIB_GAP = 44;    // between wallets at the same hop
const CHAINS = { 1: "ETH", 43114: "AVAX" };

// Each edge fades in from its source and brightens toward its target.
const EDGE_COLORS = {
  fact: ["rgb(111 151 255 / 0.3)", "#cddbff"],
  hypothesis: ["rgb(195 169 255 / 0.28)", "#dccdff"],
  nosource: ["#5d6273", "#7a8091"],
};
let gradSeq = 0;

export const short = (/** @type {string} */ a) => a && a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;

/**
 * @typedef {{
 *   select: (kind: "node" | "edge", id: string) => void,
 *   action: (action: "deep_dive" | "prune" | "pin", nodeId: string) => void,
 *   contextMenu: (node: GraphNode, x: number, y: number) => void,
 *   tip: (html: string | null, x?: number, y?: number) => void,
 *   added: (el: HTMLElement) => void,
 * }} GraphHandlers
 */

export class GraphView {
  /**
   * @param {HTMLElement} root  the [data-graph] panel
   * @param {GraphHandlers} on
   */
  constructor(root, on) {
    this.root = root;
    this.on = on;
    this.viewport = /** @type {HTMLElement} */ (root.querySelector("[data-graph-viewport]"));
    this.world = /** @type {HTMLElement} */ (root.querySelector("[data-graph-world]"));
    this.svg = /** @type {SVGSVGElement} */ (root.querySelector("[data-graph-edges]"));
    this.empty = /** @type {HTMLElement} */ (root.querySelector("[data-graph-empty]"));
    /** @type {Map<string, HTMLElement>} */ this.nodeEls = new Map();
    /** @type {Map<string, {path: SVGPathElement, flow: SVGPathElement, hit: SVGPathElement, grad: SVGLinearGradientElement, label: HTMLElement}>} */ this.edgeEls = new Map();
    this.defs = /** @type {SVGDefsElement} */ (this.svg.querySelector("defs"));
    /** @type {Map<string, {x: number, y: number}>} */ this.pos = new Map();
    /** @type {GraphNode[]} */ this.nodes = [];
    /** @type {GraphEdge[]} */ this.edges = [];
    /** @type {{kind: "node" | "edge", id: string} | null} */ this.selected = null;
    this.view = { x: 0, y: 0, k: 1 };
    this.userMoved = false;

    this.toolbar = document.createElement("div");
    this.toolbar.className = "node-tools";
    this.toolbar.hidden = true;
    this.toolbar.innerHTML =
      `<button type="button" data-act="deep_dive">Deep Dive</button>` +
      `<button type="button" data-act="prune">Prune</button>` +
      `<button type="button" data-act="pin">Pin</button>`;
    this.toolbar.addEventListener("click", e => {
      const btn = /** @type {HTMLElement} */ (e.target).closest("button");
      if (btn && this.selected?.kind === "node") {
        this.on.action(/** @type {any} */ (btn.dataset.act), this.selected.id);
      }
    });
    this.world.append(this.toolbar);

    this.bindPanZoom();
    new ResizeObserver(() => { if (!this.userMoved) this.fit(); }).observe(this.viewport);
  }

  // ---------- layout ----------

  layout() {
    /** @type {Map<string, number>} */
    const depth = new Map();
    const incoming = new Set(this.edges.map(e => e.to));
    const roots = this.nodes.filter(n => n.role === "seed");
    if (!roots.length) roots.push(...this.nodes.filter(n => !incoming.has(n.id)));
    if (!roots.length && this.nodes[0]) roots.push(this.nodes[0]);
    const queue = roots.map(n => n.id);
    for (const id of queue) depth.set(id, 0);
    while (queue.length) {
      const id = /** @type {string} */ (queue.shift());
      for (const e of this.edges) {
        if (e.from === id && !depth.has(e.to)) {
          depth.set(e.to, /** @type {number} */ (depth.get(id)) + 1);
          queue.push(e.to);
        }
      }
    }
    let maxDepth = Math.max(0, ...depth.values());
    for (const n of this.nodes) if (!depth.has(n.id)) depth.set(n.id, ++maxDepth);

    /** @type {Map<number, string[]>} */
    const rows = new Map();
    for (const n of this.nodes) {
      const d = /** @type {number} */ (depth.get(n.id));
      rows.set(d, [...(rows.get(d) ?? []), n.id]);
    }
    for (const [d, ids] of rows) {
      const width = ids.length * NODE_W + (ids.length - 1) * SIB_GAP;
      ids.forEach((id, i) => this.pos.set(id, {
        x: i * (NODE_W + SIB_GAP) - width / 2,
        y: d * (NODE_H + ROW_GAP),
      }));
    }
  }

  // ---------- render ----------

  /**
   * @param {GraphNode[]} nodes
   * @param {GraphEdge[]} edges
   */
  update(nodes, edges) {
    this.nodes = nodes;
    this.edges = edges;
    this.empty.hidden = nodes.length > 0;
    this.layout();

    const nodeIds = new Set(nodes.map(n => n.id));
    for (const [id, el] of this.nodeEls) if (!nodeIds.has(id)) { el.remove(); this.nodeEls.delete(id); }
    for (const n of nodes) this.renderNode(n);

    const edgeIds = new Set(edges.map(e => e.id));
    for (const [id, els] of this.edgeEls) {
      if (!edgeIds.has(id)) {
        for (const el of [els.path, els.flow, els.hit, els.grad, els.label]) el.remove();
        this.edgeEls.delete(id);
      }
    }
    this.renderEdges();
    this.placeToolbar();
    if (!this.userMoved) this.fit();
  }

  /** @param {GraphNode} n */
  renderNode(n) {
    let el = this.nodeEls.get(n.id);
    const fresh = !el;
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = "gnode";
      el.dataset.id = n.id;
      el.addEventListener("click", () => this.on.select("node", n.id));
      el.addEventListener("contextmenu", e => {
        e.preventDefault();
        this.on.select("node", n.id);
        const node = this.nodes.find(x => x.id === n.id);
        if (node) this.on.contextMenu(node, e.clientX, e.clientY);
      });
      el.addEventListener("pointerenter", e => {
        const node = this.nodes.find(x => x.id === n.id);
        if (node) this.on.tip(nodeTip(node), e.clientX, e.clientY);
      });
      el.addEventListener("pointermove", e => this.on.tip("", e.clientX, e.clientY));
      el.addEventListener("pointerleave", () => this.on.tip(null));
      this.world.append(el);
      this.nodeEls.set(n.id, el);
    }
    el.dataset.role = n.role;
    el.dataset.status = n.status;
    el.setAttribute("aria-label", `${n.label ?? n.address}, ${n.role}, ${n.status}`);
    el.innerHTML =
      `<span class="gnode__top"><span class="gnode__chain">${CHAINS[n.chain] ?? n.chain}</span>` +
      `<span class="gnode__role">${n.role}</span>` +
      `<span class="gnode__status">${n.status}</span></span>` +
      `<span class="gnode__label">${esc(n.label ?? short(n.address))}</span>` +
      `<span class="gnode__addr">${esc(n.label ? short(n.address) : n.label_source ?? "")}</span>`;
    const p = this.pos.get(n.id) ?? { x: 0, y: 0 };
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    el.classList.toggle("is-selected", this.selected?.kind === "node" && this.selected.id === n.id);
    if (fresh) this.on.added(el);
  }

  renderEdges() {
    /** @type {Map<string, GraphEdge[]>} */
    const pairs = new Map();
    for (const e of this.edges) {
      const key = [e.from, e.to].sort().join("|");
      pairs.set(key, [...(pairs.get(key) ?? []), e]);
    }
    for (const group of pairs.values()) {
      group.forEach((e, i) => {
        const a = this.pos.get(e.from), b = this.pos.get(e.to);
        if (!a || !b) return;
        // Parallel transfers between one pair fan out sideways.
        const bend = (i - (group.length - 1) / 2) * 120;
        const forward = b.y > a.y;
        const x1 = forward ? a.x + NODE_W / 2 + bend * 0.25 : a.x + NODE_W;
        const y1 = forward ? a.y + NODE_H : a.y + NODE_H / 2;
        const x2 = forward ? b.x + NODE_W / 2 + bend * 0.25 : b.x + NODE_W;
        const y2 = forward ? b.y : b.y + NODE_H / 2;
        const dy = Math.max(50, Math.abs(y2 - y1) / 2);
        const out = 110 + Math.abs(bend);
        const c1 = forward ? [x1 + bend, y1 + dy] : [x1 + out, y1];
        const c2 = forward ? [x2 + bend, y2 - dy] : [x2 + out, y2];
        const d = `M${x1} ${y1} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${x2} ${y2}`;
        const mid = bezier(0.5, [x1, y1], c1, c2, [x2, y2]);
        this.renderEdge(e, d, mid, [x1, y1, x2, y2]);
      });
    }
  }

  /**
   * @param {GraphEdge} e
   * @param {string} d
   * @param {number[]} mid
   * @param {number[]} ends  x1, y1, x2, y2 for the gradient
   */
  renderEdge(e, d, mid, ends) {
    let els = this.edgeEls.get(e.id);
    if (!els) {
      const path = document.createElementNS(SVG, "path");
      const flow = document.createElementNS(SVG, "path");
      const hit = document.createElementNS(SVG, "path");
      const grad = /** @type {SVGLinearGradientElement} */ (document.createElementNS(SVG, "linearGradient"));
      grad.id = `edge-grad-${++gradSeq}`;
      grad.setAttribute("gradientUnits", "userSpaceOnUse");
      grad.innerHTML = `<stop offset="0"/><stop offset="1"/>`;
      this.defs.append(grad);
      hit.setAttribute("class", "gedge-hit");
      const label = document.createElement("span");
      label.className = "gedge-label";
      const select = () => this.on.select("edge", e.id);
      const enter = (/** @type {PointerEvent} */ ev) => {
        const edge = this.edges.find(x => x.id === e.id);
        if (edge) this.on.tip(edgeTip(edge), ev.clientX, ev.clientY);
        this.svg.classList.add("has-hover");
        path.classList.add("is-hover");
        flow.classList.add("is-hover");
      };
      const leave = () => {
        this.on.tip(null);
        this.svg.classList.remove("has-hover");
        path.classList.remove("is-hover");
        flow.classList.remove("is-hover");
      };
      for (const el of [hit, label]) {
        el.addEventListener("click", event => {
          if (!(/** @type {Element} */ (event.target)).closest("a")) select();
        });
        el.addEventListener("pointerenter", /** @type {any} */ (enter));
        el.addEventListener("pointermove", /** @type {any} */ (ev => this.on.tip("", ev.clientX, ev.clientY)));
        el.addEventListener("pointerleave", leave);
      }
      this.svg.append(path, flow, hit);
      this.world.append(label);
      els = { path, flow, hit, grad, label };
      this.edgeEls.set(e.id, els);
      path.classList.add("is-drawing");
      path.addEventListener("animationend", () => path.classList.remove("is-drawing"), { once: true });
    }
    const style = e.ev_ids.length === 0 ? "nosource" : e.kind;
    const selected = this.selected?.kind === "edge" && this.selected.id === e.id;
    const [from, to] = EDGE_COLORS[style] ?? EDGE_COLORS.fact;
    const [gx1, gy1, gx2, gy2] = ends;
    Object.entries({ x1: gx1, y1: gy1, x2: gx2, y2: gy2 }).forEach(([k, v]) => els.grad.setAttribute(k, String(v)));
    els.grad.children[0].setAttribute("stop-color", from);
    els.grad.children[1].setAttribute("stop-color", to);
    for (const el of [els.path, els.flow, els.hit]) el.setAttribute("d", d);
    els.path.setAttribute("class", `gedge gedge--${style}${selected ? " is-selected" : ""}${els.path.classList.contains("is-drawing") ? " is-drawing" : ""}`);
    els.path.style.stroke = `url(#${els.grad.id})`;
    els.path.setAttribute("marker-end", `url(#arrow-${style})`);
    els.flow.setAttribute("class", `gedge-flow gedge-flow--${style}${els.flow.classList.contains("is-hover") ? " is-hover" : ""}`);
    els.label.dataset.style = style;
    els.label.classList.toggle("is-selected", selected);
    const href = e.tx_hash && txUrl(e.chain, e.tx_hash);
    const target = e.target_chain && e.target_tx_hash && txUrl(e.target_chain, e.target_tx_hash);
    els.label.innerHTML =
      `<button type="button" class="gedge-label__inspect">${esc(e.amount ?? "Unverified")}` +
      (e.reason ? `<span class="gedge-label__reason">${esc(e.reason)}</span>` : "") + "</button>" +
      (href ? `<a href="${href}" target="_blank" rel="noopener noreferrer" aria-label="Open transaction ${esc(e.tx_hash)}">↗</a>` : "") +
      (target ? `<a href="${target}" target="_blank" rel="noopener noreferrer" aria-label="Open destination transaction ${esc(e.target_tx_hash)}">BTC ↗</a>` : "");
    els.label.style.transform = `translate(${mid[0]}px, ${mid[1]}px) translate(-50%, -50%)`;
    els.label.querySelector("button")?.setAttribute("aria-label", `${e.amount ?? "Unverified"} ${e.kind}${e.reason ? ", " + e.reason : ""}`);
  }

  /** @param {{kind: "node" | "edge", id: string} | null} sel */
  select(sel) {
    this.selected = sel;
    for (const [id, el] of this.nodeEls) el.classList.toggle("is-selected", sel?.kind === "node" && sel.id === id);
    this.renderEdges();
    this.placeToolbar();
  }

  placeToolbar() {
    const sel = this.selected;
    const p = sel?.kind === "node" ? this.pos.get(sel.id) : undefined;
    this.toolbar.hidden = !p;
    // Beside the node, so it never covers the edge labels above or below.
    if (p) this.toolbar.style.transform = `translate(${p.x + NODE_W + 12}px, ${p.y + NODE_H / 2}px) translate(0, -50%)`;
  }

  // ---------- pan & zoom ----------

  apply() {
    const { x, y, k } = this.view;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    this.viewport.style.backgroundPosition = `${x}px ${y}px`;
    this.viewport.style.backgroundSize = `${24 * k}px ${24 * k}px`;
  }

  fit() {
    if (!this.pos.size) return this.apply();
    const xs = [...this.pos.values()];
    const minX = Math.min(...xs.map(p => p.x)), maxX = Math.max(...xs.map(p => p.x)) + NODE_W;
    const minY = Math.min(...xs.map(p => p.y)) - 60, maxY = Math.max(...xs.map(p => p.y)) + NODE_H + 60;
    const w = this.viewport.clientWidth, h = this.viewport.clientHeight;
    const k = Math.min(1.15, Math.max(0.3, Math.min((w - 96) / (maxX - minX), (h - 120) / (maxY - minY))));
    this.view = { k, x: (w - (maxX - minX) * k) / 2 - minX * k, y: (h - (maxY - minY) * k) / 2 - minY * k };
    this.root.classList.add("is-fitting");
    this.apply();
    setTimeout(() => this.root.classList.remove("is-fitting"), 450);
  }

  /** @param {number} factor @param {number} [cx] @param {number} [cy] */
  zoom(factor, cx = this.viewport.clientWidth / 2, cy = this.viewport.clientHeight / 2) {
    const k = Math.min(2.5, Math.max(0.25, this.view.k * factor));
    const f = k / this.view.k;
    this.view = { k, x: cx - (cx - this.view.x) * f, y: cy - (cy - this.view.y) * f };
    this.userMoved = true;
    this.apply();
  }

  bindPanZoom() {
    /** @type {{x: number, y: number, vx: number, vy: number} | null} */
    let drag = null;
    this.viewport.addEventListener("pointerdown", e => {
      if (/** @type {HTMLElement} */ (e.target).closest(".gnode, .gedge-label, .gedge-hit, .node-tools")) return;
      drag = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y };
      this.viewport.setPointerCapture(e.pointerId);
      this.viewport.classList.add("is-panning");
    });
    this.viewport.addEventListener("pointermove", e => {
      if (!drag) return;
      this.view.x = drag.vx + e.clientX - drag.x;
      this.view.y = drag.vy + e.clientY - drag.y;
      this.userMoved = true;
      this.apply();
    });
    const end = (/** @type {PointerEvent} */ e) => {
      if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) this.on.select(/** @type {any} */ (null), "");
      drag = null;
      this.viewport.classList.remove("is-panning");
    };
    this.viewport.addEventListener("pointerup", end);
    this.viewport.addEventListener("pointercancel", end);
    this.viewport.addEventListener("wheel", e => {
      e.preventDefault();
      const r = this.viewport.getBoundingClientRect();
      this.zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    this.root.querySelector(".graph__zoom")?.addEventListener("click", e => {
      const z = /** @type {HTMLElement} */ (e.target).closest("button")?.dataset.zoom;
      if (z === "in") this.zoom(1.25);
      if (z === "out") this.zoom(0.8);
      if (z === "fit") { this.userMoved = false; this.fit(); }
    });
  }
}

/** @param {string} s */
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/** @param {GraphNode} n */
function nodeTip(n) {
  return `<strong>${esc(n.label ?? "Unlabelled wallet")}</strong>` +
    `<code>${esc(n.address)}</code>` +
    (n.label_source ? `<span>label: ${esc(n.label_source)}</span>` : "") +
    (n.note ? `<p>${esc(n.note)}</p>` : "");
}

/** @param {GraphEdge} e */
function edgeTip(e) {
  return `<strong>${esc(e.amount)} · ${esc(e.kind)}</strong>` +
    `<span>${esc(new Date(e.timestamp).toUTCString())}</span>` +
    `<code>${esc(e.tx_hash)}</code>` +
    (e.note ? `<p>${esc(e.note)}</p>` : "");
}

/**
 * @param {number} t
 * @param {number[]} p0 @param {number[]} p1 @param {number[]} p2 @param {number[]} p3
 */
function bezier(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return [0, 1].map(i => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
}
