import test from "node:test";
import assert from "node:assert/strict";
import { createOfflineVaultMigration } from "../prototype/offline-vault-migration.js";

function fakeVault(prefix) {
  return {
    async decrypt(value) {
      if (!value || value.version !== 1 || typeof value.payload !== "string") throw new Error("bad ciphertext");
      return JSON.parse(value.payload);
    },
    async encrypt(value) {
      return { version: 1, payload: JSON.stringify(value), key: prefix };
    },
  };
}

function fixture() {
  const snapshot = {
    userId: "123e4567-e89b-42d3-a456-426614174000",
    records: [{ id: "checklist:1", userId: "123e4567-e89b-42d3-a456-426614174000", kind: "checklist", updatedAt: "2026-12-15T10:00:00.000Z", encrypted: { version: 1, payload: JSON.stringify({ answers: { a: "ok" } }) } }],
    queue: [{ opId: "op-1", userId: "123e4567-e89b-42d3-a456-426614174000", entityId: "entity-1", operation: "update", status: "pending", createdAt: "2026-12-15T10:00:00.000Z", encrypted: { version: 1, payload: JSON.stringify({ answers: { a: "ok" } }) } }],
    conflicts: [{ conflictId: "conf-1", userId: "123e4567-e89b-42d3-a456-426614174000", entityId: "entity-1", status: "unresolved", localEncrypted: { version: 1, payload: JSON.stringify({ side: "local" }) }, remoteEncrypted: { version: 1, payload: JSON.stringify({ side: "remote" }) } }],
    meta: [{ key: "cloud-state:123e4567-e89b-42d3-a456-426614174000:entity-1", value: { revision: 4 } }],
  };
  let imported = null;
  const sourceDatabase = { async exportUserSnapshot() { return structuredClone(snapshot); } };
  const targetDatabase = { async checkUserSnapshotImport() { return []; }, async importUserSnapshot(value) { imported = structuredClone({ ...value, queue: value.queue.map(row => ["pending", "processing", "migration-paused"].includes(row.status) ? { ...row, migrationOriginalStatus: row.status, status: "migration-paused" } : row) }); return { imported: true, records: value.records.length, queue: value.queue.length, conflicts: value.conflicts.length, meta: value.meta.length, pausedQueueItems: imported.queue.filter(row => row.status === "migration-paused").length }; } };
  return { snapshot, sourceDatabase, targetDatabase, getImported: () => imported };
}

const uid = "123e4567-e89b-42d3-a456-426614174000";

test("inspection verifies all payloads without writing", async () => {
  const f = fixture();
  const migration = createOfflineVaultMigration({ ...f, sourceVault: fakeVault("old"), targetVault: fakeVault("new") });
  const result = await migration.inspect(uid);
  assert.equal(result.ready, true);
  assert.equal(result.source.records, 1);
  assert.equal(result.source.pendingQueue, 1);
  assert.equal(f.getImported(), null);
});

test("migration requires confirmation and pauses queued work", async () => {
  const f = fixture();
  const migration = createOfflineVaultMigration({ ...f, sourceVault: fakeVault("old"), targetVault: fakeVault("new") });
  await assert.rejects(() => migration.migrate(uid), /Explicit confirmation/);
  assert.equal(f.getImported(), null);
  const result = await migration.migrate(uid, { confirmed: true });
  assert.equal(result.imported, true);
  assert.equal(result.sourcePreserved, true);
  assert.equal(result.cloudSyncStarted, false);
  assert.equal(f.getImported().queue[0].status, "migration-paused");
  assert.equal(f.getImported().queue[0].migrationOriginalStatus, "pending");
});

test("unreadable legacy ciphertext aborts before target write", async () => {
  const f = fixture();
  f.snapshot.records[0].encrypted.payload = "not-json";
  const migration = createOfflineVaultMigration({ ...f, sourceVault: fakeVault("old"), targetVault: fakeVault("new") });
  await assert.rejects(() => migration.migrate(uid, { confirmed: true }));
  assert.equal(f.getImported(), null);
});
