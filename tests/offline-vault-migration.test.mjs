import test from "node:test";
import assert from "node:assert/strict";
import { createOfflineVaultMigration } from "../prototype/offline-vault-migration.js";

test("legacy offline-vault migration is disabled for the standalone checklist", () => {
  assert.throws(
    () => createOfflineVaultMigration({}),
    /Legacy offline-vault migration is disabled/
  );
});
