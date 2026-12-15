import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [navigation, runtime, account, prototypeAccount, details, sw] = await Promise.all([
  read("prototype/app-navigation.js"), read("prototype/checklist-runtime-v191.js"),
  read("account.html"), read("prototype/checklist/account.html"),
  read("prototype/checklist-details.html"), read("sw.js")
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
  assert.match(runtime, /__TMH_APP_NAV__\?\.navigate/);
  assert.doesNotMatch(runtime, /window\.open\s*\(/);
});
test("cabinet and inspection details share the same shell and button-based top navigation", () => {
  for (const html of [account, prototypeAccount]) {
    const header = html.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
    assert.ok(header);
    assert.doesNotMatch(header[0], /<a\b|href=/i);
    assert.match(header[0], /data-app-navigate/);
    assert.match(html, /app-navigation\.js/);
    assert.match(html, /app-shell\.css/);
  }
  assert.equal(account, prototypeAccount.replace('<base href="/">\n', ""), "root and PWA cabinet documents must remain synchronized");
  const header = details.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
  assert.ok(header);
  assert.doesNotMatch(header[0], /<a\b|href=/i);
  assert.match(header[0], /data-app-back/);
  assert.match(details, /installAppNavigation\(\)/);
});
test("details opened from cabinet carry a deterministic return context", () => {
  assert.match(account, /checklist-details\.html\?id=.*returnTo=account/);
  assert.match(account, /checklist-details\.html\?localId=.*returnTo=account/);
  assert.match(navigation, /cameFromCabinet/);
});
test("shared navigation assets are included in the required offline shell", () => {
  assert.match(sw, /checklist-cache-v296-unified-navigation-shell/);
  assert.match(sw, /\.\/prototype\/app-navigation\.js/);
  assert.match(sw.slice(sw.indexOf("const REQUIRED_APP_SHELL")), /app-shell\.css/);
});