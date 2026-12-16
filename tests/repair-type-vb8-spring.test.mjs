import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

test("complex checklist marks the two spring-inapplicable VB-8 operations as not required", async () => {
  const source = await readFile(resolve(ROOT, "prototype/embedded/complex.js"), "utf8");
  assert.match(source, /Установлен болт измененной конструкции \(При ТР-1\)/);
  assert.match(source, /Визуальный контроль несоосности регулировочного болта \(После ТР-1\)/);
  assert.match(source, /const targetKeys=\['f3','f1'\]/);
  assert.match(source, /const spring=\/пружин\//);
  assert.match(source, /addNotRequiredOption\(select\);select\.value='не требуется';select\.disabled=true;setVal\(iid,key,'не требуется'\)/);
  assert.match(source, /__vb8SpringPrevious/);
  assert.match(source, /delete values\[backupKey\]/,
    "answers entered before selecting spring construction must be restored when the construction changes back");
});

test("RT-130 is assigned only to repair levels TR-1 through TR-3, not TO-2", async () => {
  const catalog = JSON.parse(await readFile(resolve(ROOT, "oborudovanie.json"), "utf8"));
  const rt130 = catalog.checklists.find((item) => item.title.includes("РТ-130"));
  assert.ok(rt130);
  assert.match(rt130.subtitle, /ТР-1 \(ТР-50\).*ТР-2 \(ТР-250\).*ТР-3 \(ТР-500\)/);
  assert.doesNotMatch(rt130.subtitle, /ТО-2/);
});

test("traction transformer checklist advertises TR-1, TR-2 and TR-3", async () => {
  const index = await readFile(resolve(ROOT, ".github/fixtures/legacy-index.html.txt"), "utf8");
  const tt = await readFile(resolve(ROOT, "prototype/embedded/tt.js"), "utf8");
  assert.match(index, /Чек-лист проверки тягового трансформатора при выполнении ТР-1 \(ТР-50\), ТР-2 \(ТР-250\), ТР-3 \(ТР-500\)/);
  assert.match(tt, /электровозов 2\(3,4\)ЭС5К при ТР-1 \(ТР-50\), ТР-2 \(ТР-250\), ТР-3 \(ТР-500\)/);
});

test("repair labels with TR-50, TR-250 or TR-500 and extra suffixes normalize to TR-1, TR-2 or TR-3", async () => {
  const source = await readFile(resolve(ROOT, "prototype/center-plan-import.js"), "utf8");
  assert.match(source, /code==="ТР-50"\?"ТР-1":code==="ТР-250"\?"ТР-2":code==="ТР-500"\?"ТР-3"/);
  assert.match(source, /norm\(v\)\.split\("\+",1\)\[0\]/, "repair suffix after + must not change the primary repair category");
});
