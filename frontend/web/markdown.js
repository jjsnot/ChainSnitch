// @ts-check
// A small, safe Markdown renderer for Grok's report. Every character of the
// source is escaped first; only the markup built here becomes HTML.
// [EV-XX] references become chips checked against the report's citations.

const escapeHtml = (/** @type {string} */ s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * @param {string} text  already escaped
 * @param {Map<string, boolean>} citations
 */
function inline(text, citations) {
  /** @type {string[]} */
  const codes = [];
  let out = text.replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`);
  out = out
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, href) =>
      `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`)
    .replace(/\[(EV-\d+)\]/g, (_, id) => {
      const ok = citations.get(id) === true;
      return `<button type="button" class="chip ${ok ? "" : "chip--warn"}" data-ev="${id}"` +
        `${ok ? "" : ` title="Citation not verified against evidence"`}>${id}</button>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, "$1<em>$2</em>");
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}

/**
 * @param {string} markdown
 * @param {{ev_id: string, ok: boolean}[]} [citations]
 */
export function renderMarkdown(markdown, citations = []) {
  const cites = new Map(citations.map(c => [c.ev_id, c.ok]));
  const lines = escapeHtml(markdown.replace(/\r\n?/g, "\n")).split("\n");
  /** @type {string[]} */
  const html = [];
  /** @type {string[]} */
  let para = [];
  /** @type {null | "ul" | "ol"} */
  let list = null;

  const flushPara = () => {
    if (para.length) html.push(`<p>${inline(para.join(" "), cites)}</p>`);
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
      html.push(`<pre><code>${body.join("\n")}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushPara();
      closeList();
      const level = Math.min(6, heading[1].length + 1); // the dialog owns h2
      html.push(`<h${level}>${inline(heading[2], cites)}</h${level}>`);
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
      html.push(`<li>${inline((bullet ?? numbered)?.[1] ?? "", cites)}</li>`);
      continue;
    }

    const quote = line.match(/^&gt;\s?(.*)$/);
    if (quote) {
      flushPara();
      closeList();
      html.push(`<blockquote>${inline(quote[1], cites)}</blockquote>`);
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
