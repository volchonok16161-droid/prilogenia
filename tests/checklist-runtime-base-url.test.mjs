import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("runtime restores the repository-root base before parsing embedded templates", async () => {
  const runtime = await readFile(new URL("../prototype/checklist-runtime-v191.js", import.meta.url), "utf8");
  const baseSetup = runtime.indexOf('const checklistBaseUrl = new URL("../../", window.location.href).href;');
  const documentRewrite = runtime.indexOf("document.open();");
  assert.ok(baseSetup >= 0, "runtime must derive the project base from the checklist route");
  assert.ok(documentRewrite > baseSetup, "base URL must be restored before document.write parses the template");
  assert.ok(runtime.includes("const escapedBaseUrl = checklistBaseUrl.replace"));
  assert.ok(runtime.includes("source = source.replace(/<base\\b[^>]*>/ig, \"\""));
  assert.ok(runtime.includes("source = source.replace(/<head([^>]*)>/i"));
  assert.ok(runtime.includes("runtimeHead=document.head||document.createElement(\"head\")"), "runtime must tolerate documents without a parsed head");

  const checklistUrl = "https://volchonok16161-droid.github.io/prilogenia/prototype/checklist/";
  const projectBase = new URL("../../", checklistUrl);
  assert.equal(projectBase.href, "https://volchonok16161-droid.github.io/prilogenia/");

  for (const mode of ["tt", "bi", "hydro", "complex"]) {
    const template = await readFile(new URL("../prototype/embedded/" + mode + ".js", import.meta.url), "utf8");
    const match = template.match(/<script src="([^"]*exceljs-4\.4\.0\.min\.js)"/);
    assert.ok(match, mode + " must declare the ExcelJS bundle");
    const resolved = new URL(match[1], projectBase);
    assert.equal(resolved.pathname, "/prilogenia/prototype/vendor/exceljs-4.4.0.min.js", mode + " ExcelJS URL");
    assert.notEqual(resolved.pathname, "/prilogenia/prototype/checklist/prototype/vendor/exceljs-4.4.0.min.js");
  }
});
