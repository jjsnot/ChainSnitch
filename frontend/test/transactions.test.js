import assert from "node:assert/strict";
import { test } from "node:test";
import { renderMarkdown } from "../web/markdown.js";
import { addMissingTxLinks, linkTxIds, txUrl } from "../web/transactions.js";

const eth = "0x" + "A1".repeat(32);
const btc = "b".repeat(64);

test("only complete transaction IDs on supported networks get explorer links", () => {
  assert.equal(txUrl(1, eth), "https://etherscan.io/tx/" + eth);
  assert.equal(txUrl(43114, eth), "https://snowtrace.io/tx/" + eth);
  assert.equal(txUrl("btc", btc), "https://mempool.space/tx/" + btc);
  assert.equal(txUrl(137, eth), null);
  assert.equal(txUrl(1, btc), null);
  assert.equal(txUrl("btc", eth), null);
  for (const invalid of [eth.slice(0, -1), eth + "f", eth.slice(0, 42), eth.slice(0, 9) + "…1234"]) {
    assert.equal(linkTxIds(invalid, 1), invalid);
  }
});

test("TXIDs in text, inline code and blocks remain clickable alongside evidence chips", () => {
  const html = renderMarkdown(`## Факты\n- ${eth} [EV-01] → \`${btc}:0\`\n\`\`\`\n${eth}\n\`\`\``,
                              [{ev_id: "EV-01", ok: true}], 43114);
  assert.equal(html.match(/https:\/\/snowtrace.io\/tx\//g)?.length, 2);
  assert.equal(html.match(/https:\/\/mempool.space\/tx\//g)?.length, 1);
  assert.equal(html.match(/rel="noopener noreferrer"/g)?.length, 3);
  assert.match(html, /data-ev="EV-01"/);
  assert.doesNotMatch(html, /chip--warn/);
});

test("existing transaction links are canonical, never nested and never arbitrary destinations", () => {
  const html = renderMarkdown(`[${eth}](https://bad.example/${eth}) <script>attack()</script> [EV-99]`);
  assert.equal(html.match(/<a /g)?.length, 1);
  assert.ok(html.includes('href="https://etherscan.io/tx/' + eth + '"'));
  assert.doesNotMatch(html, /bad\.example|<script>/);
  assert.match(html, /chip--warn/);
});

test("replay chips get missing source and destination links, web evidence stays separate", () => {
  const records = new Map([
    ["EV-01", { kind: "swap", chain: 1, summary: { tx_hash: eth, btc_txid: btc } }],
    ["EV-02", { kind: "page", chain: 1, summary: { tx_hash: "0x" + "c".repeat(64) } }],
  ]);
  const md = addMissingTxLinks("[EV-01] [EV-02] [EV-01]", records);
  assert.equal(addMissingTxLinks(md, records), md);
  const html = renderMarkdown(md);
  assert.equal(html.match(/<a /g)?.length, 2);
  assert.ok(html.includes(txUrl(1, eth)) && html.includes(txUrl("btc", btc)));
});
