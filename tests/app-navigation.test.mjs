import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { describeBuildStatus, APP_BUILD_VERSION } from "../prototype/app-build-status.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [navigation, runtime, legacyAccount, account, details, sw, index, legacyRoot, cabinetPreview, legacyDetails, publicLegacyDetails, legacyEmployeeLogin, checklistEntry, manifest, appBuild, centerAdmin] = await Promise.all([
  read("prototype/app-navigation.js"), read("prototype/checklist-runtime-v191.js"),
  read("account.html"), read("prototype/checklist/account.html"),
  read("prototype/checklist-details.html"), read("sw.js"), read("index.html"), read(".github/fixtures/legacy-index.html.txt"), read("prototype/account-cabinet-preview.html"),
  read("checklist-details.html"), read("public/checklist-details.html"), read("prototype/employee-login.html"), read("prototype/checklist/index.html"), read("manifest.json"), read("prototype/app-build-status.js"), read("prototype/center-plan-admin.html")
]);

test("shared app navigation only accepts same-origin routes and uses in-app history", () => {
  assert.match(navigation, /new URL\(String\(target[^\n]+location\.origin\)/);
  assert.match(navigation, /url\.origin !== location\.origin/);
  assert.match(navigation, /location\.assign\(path\)/);
  assert.match(navigation, /history\.back\(\)/);
  assert.ok(navigation.includes('cabinet: APP_BASE_PATH + "prototype/checklist/account.html"'));
});

test("developer center modules save before navigating without triggering the cabinet button", async () => {
  const runtime = await readFile(new URL("../prototype/developer-tools-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /async function openDeveloperWorkspace/);
  assert.match(runtime, /await saveState\(true\)/);
  assert.match(runtime, /await __PS\.chain/);
  assert.match(runtime, /await __tmhOfflineSaveChain/);
  assert.match(runtime, /__tmhOfflinePendingWrites>0/);
  assert.match(runtime, /window\.__TMH_SAVED_NAVIGATION_READY=true/);
  assert.doesNotMatch(runtime, /var btn=document\.getElementById\('tmhAccountTopBtn'\);if\(btn\)btn\.click\(\)/);
  assert.doesNotMatch(runtime, /var fr=document\.getElementById\('tmhCabinetFrame'\)/);
  assert.match(runtime, /openDeveloperWorkspace\('\/prototype\/center-plan-admin\.html'/);
  assert.match(runtime, /openDeveloperWorkspace\('\/prototype\/checklist\/account\.html#developerMonitor'/);
  assert.match(runtime, /centerPlanLink\.addEventListener\('click'/);
});

test("all active checklist and developer JavaScript files parse without syntax errors", () => {
  const files = [
    "prototype/checklist-runtime-v191.js",
    "prototype/developer-tools-runtime.js",
    "prototype/center-plan.js",
    "prototype/developer-center-monitor.js",
    "prototype/embedded/tt.js",
    "prototype/embedded/bi.js",
    "prototype/embedded/hydro.js",
    "prototype/embedded/complex.js"
  ];
  for (const file of files) {
    const checked = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert.equal(checked.status, 0, file + ": " + checked.stderr);
  }
});

test("developer module pages are wired to the installed Supabase APIs and refreshed app shell", async () => {
  const monitor = await readFile(new URL("../prototype/developer-center-monitor.js", import.meta.url), "utf8");
  assert.match(centerAdmin, /rpc\("tmh_test_center_plan_dashboard"/);
  assert.match(centerAdmin, /rpc\("tmh_test_center_plan_import_mapped"/);
  assert.match(centerAdmin, /rpc\("tmh_test_center_plan_membership_overview"/);
  assert.match(monitor, /rpc\("tmh_test_center_plan_monitor_history"/);
  assert.match(monitor, /functions\.invoke\("developer-checklist-monitor"/);
  assert.match(account, /import \{ renderDeveloperCenterMonitor/);
  assert.match(account, /developerMonitorApi=profile\.role==="developer"\?api:null/);
  assert.match(sw, /checklist-cache-v314-developer-modules-navigation/);
  assert.match(sw, /'\.\/prototype\/checklist\/account\.html'/);
});

test("assigned center inspections save nested frames and suppress only intentional navigation warnings", async () => {
  const plan = await readFile(new URL("../prototype/center-plan.js", import.meta.url), "utf8");
  assert.match(plan, /event\.preventDefault\(\)/);
  assert.match(plan, /await frame\.saveState\(true\)/);
  assert.match(plan, /await frame\.__tmhOfflineSaveChain/);
  assert.match(plan, /frame\.__TMH_SAVED_NAVIGATION_READY=true/);
  assert.match(plan, /top\.location\.assign/);
});

test("checklist runtime uses one active engine and shows the shared build status", () => {
  assert.match(runtime, /mountChecklistConnectionStatus\(window,document\)/);
  assert.match(runtime, /mountAppBuildStatus\(window,document\)/);
  assert.match(runtime, /from "\.\/app-build-status\.js"/);
  assert.ok(runtime.includes('data-app-navigate="prototype/checklist/account.html?from=checklist"'));
  assert.doesNotMatch(runtime, /window\.open\s*\(/);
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
  assert.equal(APP_BUILD_VERSION, "v314");
  assert.deepEqual(describeBuildStatus({ online: true }), { version: "v314", network: "Онлайн" });
  assert.deepEqual(describeBuildStatus({ online: false }), { version: "v314", network: "Офлайн" });
  assert.match(appBuild, /badge\.textContent = state\.network \+ " · Версия " \+ state\.version/);
  assert.doesNotMatch(appBuild, /SW-кэш активен|SW не управляет страницей/);
});

test("offline shell is deduplicated and contains the one active runtime and build-status module", () => {
  assert.match(sw, /checklist-cache-v314-developer-modules-navigation/);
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
