// @ts-check
// Only construct explorer URLs from a supported network and a complete ID.
export function txUrl(/** @type {number|string} */ chain, /** @type {string} */ id) {
  if (chain === "btc") return /^[a-f0-9]{64}$/i.test(id) ? `https://mempool.space/tx/${id}` : null;
  if (!/^0x[a-f0-9]{64}$/i.test(id)) return null;
  if (chain === 1) return `https://etherscan.io/tx/${id}`;
  if (chain === 43114) return `https://snowtrace.io/tx/${id}`;
  return null;
}

/** Replace whole IDs in escaped plain text, never in HTML attributes. */
export function linkTxIds(/** @type {string} */ text, /** @type {number|string} */ chain) {
  return text.replace(/\b(?:0x[0-9a-f]{64}|[0-9a-f]{64})\b/gi, id => {
    const href = txUrl(id.length === 64 ? "btc" : chain, id);
    return href ? `<a class="tx-link" href="${href}" target="_blank" rel="noopener noreferrer">${id}</a>` : id;
  });
}

/**
 * Older recordings include evidence chips but can omit the transaction itself.
 * Only use hashes from the corresponding stored record, never from web snippets.
 * @param {string} markdown
 * @param {Map<string, import("../src/contract.ts").Evidence>} evidence
 */
export function addMissingTxLinks(markdown, evidence) {
  const seen = new Set();
  return markdown.replace(/\[(EV-\d+)\]/g, (chip, id) => {
    const ev = evidence.get(id);
    if (!ev || !["transfer", "swap", "dex_swap"].includes(ev.kind)) return chip;
    let suffix = "";
    for (const field of ["tx_hash", "btc_txid"]) {
      const hash = ev.summary[field];
      if (typeof hash !== "string" || seen.has(hash) || markdown.includes(hash)) continue;
      const href = txUrl(field === "btc_txid" ? "btc" : ev.chain, hash);
      if (!href) continue;
      suffix += ` [${hash}](${href})`;
      seen.add(hash);
    }
    return chip + suffix;
  });
}
