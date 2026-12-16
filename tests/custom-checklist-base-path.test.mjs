import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = process.cwd();

test("custom checklist registry resolves inside a GitHub Pages project base", async () => {
  const source = await readFile(resolve(ROOT, "prototype/checklist-risk-core.js"), "utf8");
  const match = source.match(/var CUSTOM_FILE\s*=\s*(['"])([^'"]+)\1\s*;/);
  assert.ok(match, "custom registry URL must be declared");
  assert.equal(match[2], "oborudovanie.json", "registry path must be relative to document base");
  assert.equal(
    new URL(match[2], "https://example.github.io/prilogenia/").href,
    "https://example.github.io/prilogenia/oborudovanie.json"
  );
  assert.equal(
    new URL(match[2], new URL("../../", "https://example.github.io/prilogenia/prototype/checklist/")).href,
    "https://example.github.io/prilogenia/oborudovanie.json"
  );
});

test("published custom checklist catalog contains RT-130, BCV and both MK-9 forms", async () => {
  const catalog = JSON.parse(await readFile(resolve(ROOT, "oborudovanie.json"), "utf8"));
  const ids = new Set(catalog.checklists.map((item) => item.id));
  for (const id of ["k_mvs2yl66", "k_mw4vcb4e", "k_mwdj4ydq", "k_mk9_lab_testing"]) {
    assert.ok(ids.has(id), "missing checklist " + id);
  }
});
