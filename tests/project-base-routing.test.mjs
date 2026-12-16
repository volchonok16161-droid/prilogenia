import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [sw, risk, center, login, entry, navigation, centerAdmin, review, rootIndex] = await Promise.all([
  read("sw.js"),
  read("prototype/checklist-risk-core.js"),
  read("prototype/center-plan.js"),
  read("prototype/employee-login.html"),
  read("prototype/checklist/index.html"),
  read("prototype/app-navigation.js"),
  read("prototype/center-plan-admin.html"),
  read("prototype/developer-native-review.js"),
  read("index.html")
]);

test("service worker derives routes and published data paths from its deployment base", () => {
  assert.match(sw, /const APP_BASE_URL = new URL\('\.\/', self\.location\.href\)/);
  assert.match(sw, /const APP_BASE_PATH = APP_BASE_URL\.pathname/);
  assert.match(sw, /const appPath = \(path\) => new URL\(path, APP_BASE_URL\)\.pathname/);
  assert.match(sw, /PUBLISHED_FILES = \[[\s\S]*?\]\.map\(appPath\)/);
  assert.match(sw, /url\.pathname === appPath\('\.\/prototype\/checklist\/'\)/);
  assert.match(sw, /path === appPath\('\.\/examples\.json'\)/);
  assert.match(sw, /path === appPath\('\.\/oborudovanie\.json'\)/);
  assert.doesNotMatch(sw, /url\.pathname === '\/prototype\/checklist\//);
});

test("root entry has a no-script fallback to the same canonical checklist", () => {
  assert.match(rootIndex, /http-equiv="refresh" content="0;url=\.\/prototype\/checklist\//);
  assert.match(rootIndex, /location\.replace\("\.\/prototype\/checklist\/"\+location\.search\+location\.hash\)/);
});

test("risk workbook URL is relative to the application base, not the domain root", () => {
  assert.match(risk, /var FILE='zona_riska\.xlsx';/);
  assert.doesNotMatch(risk, /var FILE='\/zona_riska\.xlsx';/);
  assert.ok(entry.includes('<base href="../../">'));
});

test("embedded center-plan links accept the GitHub Pages project prefix", () => {
  assert.match(center, /destination\.pathname\.endsWith\("\/prototype\/checklist\/"\)/);
  assert.match(center, /window\.top\.location\.assign\(destination\.pathname\+destination\.search\+destination\.hash\)/);
});

test("legacy employee login route redirects relatively and preserves query and hash", () => {
  assert.match(login, /new URL\("\.\.\/employee-login\.html",location\.href\)/);
  assert.match(login, /target\.search=location\.search/);
  assert.match(login, /target\.hash=location\.hash/);
});

test("developer center-plan page returns to the canonical cabinet without a domain-root path", () => {
  assert.match(centerAdmin, /href="\.\/checklist\/account\.html"/);
  assert.doesNotMatch(centerAdmin, /href="\/prototype\/checklist\/account\.html"/);
});

test("read-only checklist review uses the app base rather than the domain root", () => {
  assert.match(review, /new URL\("\.\.\/", import\.meta\.url\)\.href/);
  assert.match(review, /<base href="${appBaseUrl}">/);
  assert.doesNotMatch(review, /<base href="\/">/);
});

test("canonical routes resolve correctly on both GitHub Pages and Render", () => {
  const pagesBase = new URL("./", "https://volchonok16161-droid.github.io/prilogenia/sw.js");
  const renderBase = new URL("./", "https://prilogenia.onrender.com/sw.js");
  assert.equal(new URL("./prototype/checklist/", pagesBase).pathname, "/prilogenia/prototype/checklist/");
  assert.equal(new URL("./prototype/checklist/", renderBase).pathname, "/prototype/checklist/");
  assert.equal(new URL("./employee-login.html", pagesBase).pathname, "/prilogenia/employee-login.html");
  assert.equal(new URL("./employee-login.html", renderBase).pathname, "/employee-login.html");
  assert.match(navigation, /const APP_BASE_PATH = new URL\("\.\.\/", import\.meta\.url\)\.pathname/);
});
