import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describeBuildStatus, APP_BUILD_VERSION } from "../prototype/app-build-status.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [navigation, runtime, legacyAccount, account, details, sw, index, legacyRoot, cabinetPreview, legacyDetails, publicLegacyDetails, legacyEmployeeLogin, checklistEntry, manifest, appBuild, centerAdmin, developerTools, core, examples] = await Promise.all([
  read("prototype/app-navigation.js"), read("prototype/checklist-runtime-v191.js"),
  read("account.html"), read("prototype/checklist/account.html"),
  read("prototype/checklist-details.html"), read("sw.js"), read("index.html"), read(".github/fixtures/legacy-index.html.txt"), read("prototype/account-cabinet-preview.html"),
  read("checklist-details.html"), read("public/checklist-details.html"), read("prototype/employee-login.html"), read("prototype/checklist/index.html"), read("manifest.json"), read("prototype/app-build-status.js"), read("prototype/center-plan-admin.html"), read("prototype/developer-tools-runtime.js"), read("prototype/checklist-risk-core.js"), read("examples.json")
]);

test("shared app navigation only accepts same-origin routes and uses in-app history", () => {
  assert.match(navigation, /new URL\(String\(target[^\n]+location\.origin\)/);
  assert.match(navigation, /url\.origin !== location\.origin/);
  assert.match(navigation, /location\.assign\(path\)/);
  assert.match(navigation, /history\.back\(\)/);
  assert.ok(navigation.includes('cabinet: APP_BASE_PATH + "prototype/checklist/account.html"'));
});

test("checklist runtime uses one active engine and shows the shared build status", () => {
  assert.match(runtime, /mountChecklistConnectionStatus\(window,document\)/);
  assert.match(runtime, /mountAppBuildStatus\(window,document\)/);
  assert.match(runtime, /from "\.\/app-build-status\.js"/);
  assert.ok(runtime.includes('data-app-navigate="prototype/checklist/account.html?from=checklist"'));
  assert.doesNotMatch(runtime, /window\.open\s*\(/);
  assert.match(runtime, /const riskReady = typeof risk\.readyReferences === "function"/);\n  assert.match(runtime, /const customReady = typeof risk\.loadCustom === "function"/);\n  assert.match(runtime, /await customReady;/);
  assert.match(runtime, /Promise\.all\(\[templatePromise, riskReady\]\)/);
});

test("canonical cabinet and checklist details share the same shell and navigation", () => {
  const header = account.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
  assert.ok(header);
  assert.doesNotMatch(header[0], /<a\b|href=/i);
  assert.match(header[0], /data-app-navigate/);
  assert.match(account, /mountAppBuildStatus\(window,document\)/);
  assert.match(account, /app-navigation\.js/);
  assert.match(account, /app-shell\.css/);
  const detailsHeader = details.match(/<header class="top tmh-app-shell-header">[\s\S]*?<\/header>/);
  assert.ok(detailsHeader);
  assert.doesNotMatch(detailsHeader[0], /<a\b|href=/i);
  assert.match(detailsHeader[0], /data-app-back/);
  assert.match(details, /installAppNavigation\(\)/);
});

test("all legacy cabinet entry points resolve to one canonical cabinet", () => {
  assert.ok(legacyAccount.includes('location.replace("prototype/checklist/account.html"+location.search+location.hash)'));
  assert.match(cabinetPreview, /new URL\("\.\/checklist\/account\.html", location\.href\)/);
  assert.match(legacyRoot, /href="\.\/prototype\/checklist\/account\.html"/);
  assert.ok(navigation.includes('cabinet: APP_BASE_PATH + "prototype/checklist/account.html"'));
});

test("legacy employee login URL redirects to the canonical login while preserving query and hash", () => {
  assert.match(legacyEmployeeLogin, /new URL\("\.\.\/\.\.\/employee-login\.html", location\.href\)/);
  assert.match(legacyEmployeeLogin, /location\.replace\(destination\.href\)/);
});

test("app build status displays only online state and the exact loaded app version", () => {
  assert.equal(APP_BUILD_VERSION, "v322");
  assert.deepEqual(describeBuildStatus({ online: true }), { version: "v322", network: "Сеть доступна" });
  assert.deepEqual(describeBuildStatus({ online: false }), { version: "v322", network: "Офлайн" });
  assert.match(appBuild, /badge\.textContent = state\.network \+ " · Версия " \+ state\.version/);
  assert.doesNotMatch(appBuild, /SW-кэш активен|SW не управляет страницей/);
});

test("published data and service-worker routing preserve the GitHub Pages project base", () => {
  assert.match(sw, /const APP_BASE_URL = new URL\('\.\/', self\.location\.href\)/);
  assert.match(sw, /PUBLISHED_FILES = \['oborudovanie\.json', 'examples\.json', 'zona_riska\.xlsx'/);
  assert.match(sw, /new URL\(item\[side\], APP_BASE_URL\)/);
  assert.match(sw, /appPath\('prototype\/checklist\/'\)/);
  assert.doesNotMatch(sw, /self\.location\.origin \+ '\/'/);
  assert.ok(core.includes("var FILE='./zona_riska.xlsx';"));
  const exampleIndex = JSON.parse(examples);
  for (const item of Object.values(exampleIndex.items)) {
    for (const side of ['ok', 'nok']) if (item[side]) assert.ok(item[side].startsWith('./examples/'));
  }
});

test("offline shell is deduplicated and contains the one active runtime and build-status module", () => {
  assert.match(sw, /checklist-cache-v322-fast-custom-catalog/);
  const appShell = sw.slice(sw.indexOf("const APP_SHELL"), sw.indexOf("const EXCEL_LIB"));
  const paths = [...appShell.matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.equal(paths.length, new Set(paths).size, "APP_SHELL must not contain duplicate paths");
  assert.ok(paths.includes("./prototype/checklist-runtime-v191.js"));
  assert.ok(paths.includes("./prototype/app-build-status.js"));
  for (const obsolete of ["./prototype/checklist-runtime.js", "./prototype/checklist-runtime-v187.js", "./prototype/checklist-runtime-v189.js", "./prototype/checklist-runtime-v190.js"]) {
    assert.ok(!paths.includes(obsolete), obsolete + " must not be in the active offline shell");
  }
  assert.match(sw.slice(sw.indexOf("const REQUIRED_APP_SHELL")), /app-build-status\.js/);
});

test("details opened from cabinet carry a deterministic return context", () => {
  assert.match(account, /checklist-details\.html\?id=.*returnTo=account/);
  assert.match(account, /checklist-details\.html\?localId=.*returnTo=account/);
  assert.match(navigation, /cameFromCabinet/);
});

test("legacy detail aliases remain compatible and do not open new tabs", () => {
  assert.doesNotMatch(index, /window\.open\s*\(/i);
  assert.match(index, /new URL\("\.\/prototype\/checklist\/", location\.href\)/);
  assert.doesNotMatch(index, /__RISK_CORE__|zona_riska\.xlsx|tmhConnectionBadge/);
  assert.ok(index.length < 5000, "root entry must remain a small redirect, not a second checklist implementation");
  assert.ok(legacyDetails.includes('location.replace("prototype/checklist-details.html"+location.search+location.hash)'));
  assert.match(sw, /\.\/checklist-details\.html/);
  assert.equal(publicLegacyDetails, legacyDetails, "Render-published compatibility route must match the root alias");
});


test("GitHub Pages serves the checklist in the repository subpath without Render redirects", () => {
  assert.ok(!index.includes("prilogenia-stability-preview.onrender.com"));
  assert.ok(index.includes('new URL("./prototype/checklist/", location.href)'));
  assert.match(centerAdmin, /href="\.\/checklist\/account\.html"/);
  assert.doesNotMatch(centerAdmin, /href="\/prototype\/checklist\/account\.html"/);
  assert.ok(checklistEntry.includes('<base href="../../">'));
  assert.ok(checklistEntry.includes('new URL("sw.js",appBase).href,{scope:appBase.pathname}'));
  const pwa = JSON.parse(manifest);
  assert.equal(pwa.id, "./prototype/checklist/");
  assert.equal(pwa.scope, "./");
  assert.equal(pwa.start_url, "./prototype/checklist/?source=pwa");
});

test("developer module links preserve the GitHub Pages repository base path", () => {
  assert.ok(developerTools.includes('prototype/center-plan-admin.html'));
  assert.ok(developerTools.includes("new URL('prototype/center-plan-admin.html',document.baseURI).href"));
  assert.ok(developerTools.includes("new URL('account.html?embedded=1#developerMonitor',document.baseURI).href"));
  assert.ok(developerTools.includes("new URL('account.html#developerMonitor',document.baseURI).href"));
  assert.ok(!developerTools.includes("fr.src='/prototype/center-plan-admin.html'"));
  assert.ok(!developerTools.includes("fr.src='/account.html?embedded=1#developerMonitor'"));
});
