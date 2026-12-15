import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261215073743_test_center_plan_member_locations.sql", import.meta.url), "utf8");
const account = await readFile(new URL("../prototype/checklist/account.html", import.meta.url), "utf8");

test("employee plan exposes only the assigned center's location IDs and names even before plan import", () => {
  assert.match(migration, /where l\.center_id=v_center/);
  assert.match(migration, /'locations',v_locations/);
  assert.match(migration, /'linked',false,'enabled',false,'rows','\[\]'::jsonb,'locations','\[\]'::jsonb/);
  assert.match(account, /tmh_test_center_plan_my_plan/);
  assert.match(account, /Места осмотра вашего ГЦ/);
  assert.match(account, /tmh-center-locations-v1:/);
});
