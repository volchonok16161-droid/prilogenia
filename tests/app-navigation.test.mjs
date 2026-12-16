import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [navigation, runtime, account, prototypeAccount, details, sw, index, legacyDetails, publicLegacyDetails, buildStatus] = await Promise.all([
  read("prototype/app-navigation.js"), read("prototype/checklist-runtime-v191.js"),
  read("account.html"), read("prototype/checklist/account.html"),
  read("prototype/checklist-details.html"), read("sw.js"), read("index.html"), read("checklist-details.html"), read("public/checklist-details.html"),
  read("prototype/app-build-status.js")
]);
test("shared app navigation only accepts same-origin routes and uses in-app history", () => {
  assert.match(navigation, /new URL\(String\(target[^\n]+location\.origin\)/);
  assert.match(navigation, /url\.origin !== location\.origin/);
  assert.match(navigation, /location\.assign\(path\)/);
  assert.match(navigation, /history\.back\(\)/);
  assert.match(navigation, /APP_ROUTES\.cabinet/);
});
test("checklist top controls contain no instruction hyperlink or popup navigation", () => {
  const chrome = runtime.match(/const chrome =([\s\S]*?)const style =/);
  assert.ok(chrome);
  assert.doesNotMatch(chrome[1], /<a\b|href=/i);
  assert.match(runtime, /modeModalInstruction/);
  assert.match(runtime, /data-app-navigate="\/prototype\/checklist\/account\.html\?from=checklist"/);
  assert.match(runtime, /accountButton.*async function\(event\)/);
  assert.match(runtime, /await __PS\.chain/);
  assert.match(runtime, /await __tmhOfflineSaveChain/);
  assert.doesNotMatch(runtime, /window\.open\s*\(/);
});
test("the canonical cabinet and inspection details share the same shell and button-based top navigation", () => {
  const html = prototypeAccount;
  const header = html.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
  assert.ok(header);
  assert.doesNotMatch(header[0], /<a\b|href=/i);
  assert.match(header[0], /data-app-navigate/);
  assert.match(html, /app-navigation\.js/);
  assert.match(html, /app-shell\.css/);
  const header = details.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
  assert.ok(header);
  assert.doesNotMatch(header[0], /<a\b|href=/i);
  assert.match(header[0], /data-app-back/);
  assert.match(details, /installAppNavigation\(\)/);
});
test("details opened from cabinet carry a deterministic return context", () => {
  assert.match(prototypeAccount, /checklist-details\.html\?id=.*returnTo=account/);
  assert.match(prototypeAccount, /checklist-details\.html\?localId=.*returnTo=account/);
  assert.match(navigation, /cameFromCabinet/);
});
test("active cloud cabinet uses current state statistics and refreshed offline shell", () => {
  assert.match(account, /stateStats:payload->state->stats/);
  assert.match(account, /const currentStats = row\.stats \\|\\| row\.stateStats \|\| row\.stateGeneral\?\.stats \|\| row\.stats \|\| row\.general\?\.stats/);
  assert.match(account, /Версия записи/);
  assert.match(sw, /checklist-cache-v303-cloud-cabinet-stats/);
  assert.match(sw, /\.\/account\.html/);
});
test("shared navigation assets are included in the required offline shell", () => {
  assert.match(sw, /checklist-cache-v303-cloud-cabinet-stats/);
  assert.match(sw, /\.\/prototype\/app-navigation\.js/);
  assert.match(sw.slice(sw.indexOf("const REQUIRED_APP_SHELL")), /app-shell\.css/);
});
test("legacy entry points do not open new tabs and resolve to the unified detail screen", () => {
  assert.doesNotMatch(index, /window\.open\s*\(/i);
  assert.match(index, /target="_blank" rel="noopener noreferrer"/);
  assert.match(legacyDetails, /location\.replace\("\/prototype\/checklist-details\.html"\+location\.search\+location\.hash\)/);
  assert.match(sw, /\.\/checklist-details\.html/);
  assert.equal(publicLegacyDetails, legacyDetails, "Render-published compatibility route must match the root alias");
});