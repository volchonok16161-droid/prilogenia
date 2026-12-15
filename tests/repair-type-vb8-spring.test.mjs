import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

test("VB-8 spring construction automatically marks both bolt checks as not required", async () => {
  const source = await readFile(resolve(ROOT, "index.html"), "utf8");
  assert.match(source, /f\('f0','Вид ВБ-8','select',\['Старый','Новый','Конструкция с пружиной'\]/);
  assert.match(source, /normalizedVb8Kind==='старый'\|\|\/конструкц\.\*пружин\|пружин\.\*конструкц\//);
  assert.match(source, /manage\(f1Select,'f1',notRequiredForKind\);manage\(f2Select,'f2',notRequiredForKind\)/);
  assert.match(source, /else if\(eq\.id==='vb8'\)\{syncVb8OldNew\(iid,card\);\}/,
    "saved VB-8 selection must be applied when an instance card is first rendered");
});

test("RT-130 is assigned only to repair levels TR-1 through TR-3, not TO-2", async () => {
  const catalog = JSON.parse(await readFile(resolve(ROOT, "oborudovanie.json"), "utf8"));
  const rt130 = catalog.checklists.find((item) => item.title.includes("РТ-130"));
  assert.ok(rt130);
  assert.match(rt130.subtitle, /ТР-1 \(ТР-50\).*ТР-2 \(ТР-250\).*ТР-3 \(ТР-500\)/);
  assert.doesNotMatch(rt130.subtitle, /ТО-2/);
});

test("traction transformer checklist advertises TR-1, TR-2 and TR-3", async () => {
  const index = await readFile(resolve(ROOT, "index.html"), "utf8");
  const tt = await readFile(resolve(ROOT, "prototype/embedded/tt.js"), "utf8");
  assert.match(index, /Чек-лист проверки тягового трансформатора при выполнении ТР-1 \(ТР-50\), ТР-2 \(ТР-250\), ТР-3 \(ТР-500\)/);
  assert.match(tt, /электровозов 2\(3,4\)ЭС5К при ТР-1 \(ТР-50\), ТР-2 \(ТР-250\), ТР-3 \(ТР-500\)/);
});
