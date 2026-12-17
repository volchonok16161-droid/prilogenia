import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("checklist identity resolution does not wait for ancillary fleet mileage refresh", async () => {
  const auth = await read("prototype/supabase-auth.js");
  const start = auth.indexOf("async function getChecklistIdentity()");
  const end = auth.indexOf("\nasync function getLastOfflineUserId()", start);
  assert.ok(start >= 0 && end > start);
  const identity = auth.slice(start, end);
  assert.match(identity, /getOfflineIdentity\(\)/);
  assert.match(identity, /getCabinetIdentity\(\)/);
  assert.match(identity, /return identity;/);
  assert.doesNotMatch(identity, /await\s+refreshFleetMileage/);
});

test("shared checklist runtime refreshes mileage outside the initial identity check", async () => {
  const runtime = await read("prototype/checklist-runtime-v191.js");
  assert.match(runtime, /const refreshMileage=\(\)=>\{if\(!document\.hidden&&navigator\.onLine!==false\)void window\.TMHAuth\?\.refreshFleetMileage\?\.\(\);\}/);
  assert.match(runtime, /window\.addEventListener\("online",refreshMileage\)/);
  assert.match(runtime, /document\.addEventListener\("visibilitychange",refreshMileage\)/);
});

test("all checklist modes use the same verified identity API and user-scoped storage contract", async () => {
  for (const mode of ["complex", "tt", "bi", "hydro"]) {
    const source = await read("prototype/embedded/" + mode + ".js");
    assert.match(source, /api\.getChecklistIdentity\(\)/);
    assert.match(source, /__tmhApplyUserStorageScope\(identity\.user\.id\)/);
  }
});
