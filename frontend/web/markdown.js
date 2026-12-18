// @ts-check
// A small, safe Markdown renderer for Grok's report. Every character of the
// source is escaped first; only the markup built here becomes HTML.
// [EV-XX] references become chips checked against the report's citations.

import { linkTxIds, txUrl } from "./transactions.js";

const escapeHtml = (/** @type {string} */ s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * @param {string} text  already escaped
 * @param {Map<string, boolean>} citations
 * @param {number|string} chain
 */
function inline(text, citations, chain) {
  /** @type {string[]} */
  const tokens = [];
  const save = (/** @type {string} */ html) => `\u0000${tokens.push(html) - 1}\u0000`;
  let out = text.replace(/`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, code, label, href) => {
    if (code !== undefined) return save(`<code>${linkTxIds(code, chain)}</code>`);
    const known = [1, 43114, "btc"].some(network => txUrl(network, label) === href);
    const url = known ? href : txUrl(label.length === 64 ? "btc" : chain, label) ?? href;
    return save(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  });
  out = linkTxIds(out, chain)
    .replace(/\[(EV-\d+)\]/g, (_, id) => {
      const ok = citations.get(id) === true;
      return `<button type="button" class="chip ${ok ? "" : "chip--warn"}" data-ev="${id}"` +
        `${ok ? "" : ` title="Citation not verified against evidence"`}>${id}</button>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, "$1<em>$2</em>");
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}

/**
 * @param {string} markdown
 * @param {{ev_id: string, ok: boolean}[]} [citations]
 * @param {number|string} [chain]
 */
export function renderMarkdown(markdown, citations = [], chain = 1) {
  const cites = new Map(citations.map(c => [c.ev_id, c.ok]));
  const lines = escapeHtml(markdown.replaceAll("\u0000", "").replace(/\r\n?/g, "\n")).split("\n");
  /** @type {string[]} */
  const html = [];
  /** @type {string[]} */
  let para = [];
  /** @type {null | "ul" | "ol"} */
  let list = null;

  const flushPara = () => {
    if (para.length) html.push(`<p>${inline(para.join(" "), cites, chain)}</p>`);
    para = [];
  };
  const closeList = () => {
    if (list) html.push(`</${list}>`);
    list = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (/^```/.test(line)) {
      flushPara();
      closeList();
      const body = [];
      while (++i < lines.length && !/^```/.test(lines[i])) body.push(lines[i]);
      html.push(`<pre><code>${linkTxIds(body.join("\n"), chain)}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushPara();
      closeList();
      const level = Math.min(6, heading[1].length + 1); // the dialog owns h2
      html.push(`<h${level}>${inline(heading[2], cites, chain)}</h${level}>`);
      continue;
    }

    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      flushPara();
      closeList();
      html.push("<hr>");
      continue;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushPara();
      const kind = bullet ? "ul" : "ol";
      if (list !== kind) {
        closeList();
        html.push(`<${kind}>`);
        list = kind;
      }
      html.push(`<li>${inline((bullet ?? numbered)?.[1] ?? "", cites, chain)}</li>`);
      continue;
    }

    const quote = line.match(/^&gt;\s?(.*)$/);
    if (quote) {
      flushPara();
      closeList();
      html.push(`<blockquote>${inline(quote[1], cites, chain)}</blockquote>`);
      continue;
    }

    if (!line.trim()) {
      flushPara();
      closeList();
      continue;
    }

    closeList();
    para.push(line.trim());
  }
  flushPara();
  closeList();
  return html.join("\n");
}
