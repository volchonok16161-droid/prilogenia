// Explicit, account-scoped migration between the preserved legacy vault and
// the currently active vault. Source rows are read only; every encrypted payload
// is decrypted with the source device key and re-encrypted for the target device.
function assertUserId(value) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError("A valid account UUID is required");
  }
  return value.toLowerCase();
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function createOfflineVaultMigration({ sourceDatabase, targetDatabase, sourceVault, targetVault }) {
  if (!sourceDatabase?.exportUserSnapshot || !targetDatabase?.importUserSnapshot) {
    throw new TypeError("Both offline vault databases must support safe snapshot migration");
  }
  if (![sourceVault, targetVault].every((vault) => vault && typeof vault.decrypt === "function" && typeof vault.encrypt === "function")) {
    throw new TypeError("Both source and target vaults must be unlocked");
  }

  async function reencrypt(encrypted, label) {
    const value = await sourceVault.decrypt(encrypted);
    const next = await targetVault.encrypt(value);
    const verified = await targetVault.decrypt(next);
    if (!sameJson(value, verified)) throw new Error(label + " failed target-vault round-trip verification");
    return next;
  }

  async function prepare(userId) {
    const uid = assertUserId(userId);
    const source = await sourceDatabase.exportUserSnapshot(uid);
    const records = [];
    const queue = [];
    const conflicts = [];
    const meta = [];

    for (const row of source.records) {
      records.push({ ...row, encrypted: await reencrypt(row.encrypted, "Record " + row.id) });
    }
    for (const row of source.queue) {
      if (!["pending", "processing", "conflict", "migration-paused"].includes(row.status)) {
        throw new Error("Unsupported queue state for " + row.opId + ": " + String(row.status));
      }
      queue.push({ ...row, encrypted: await reencrypt(row.encrypted, "Queue item " + row.opId) });
    }
    for (const row of source.conflicts) {
      conflicts.push({
        ...row,
        localEncrypted: await reencrypt(row.localEncrypted, "Local conflict " + row.conflictId),
        remoteEncrypted: await reencrypt(row.remoteEncrypted, "Remote conflict " + row.conflictId),
      });
    }
    for (const row of source.meta) {
      let value = row.value;
      if (value && typeof value === "object" && (value.type === "secret" || (typeof CryptoKey !== "undefined" && value instanceof CryptoKey))) {
        throw new Error("Device-bound cryptographic metadata must not be copied: " + row.key);
      }
      meta.push({ ...row, value });
    }

    return {
      userId: uid,
      records, queue, conflicts, meta,
      sourceCounts: {
        records: source.records.length,
        queue: source.queue.length,
        pendingQueue: source.queue.filter((row) => row.status === "pending").length,
        processingQueue: source.queue.filter((row) => row.status === "processing").length,
        conflictQueue: source.queue.filter((row) => row.status === "conflict").length,
        conflicts: source.conflicts.length,
        meta: source.meta.length,
      },
    };
  }

  async function inspect(userId) {
    const plan = await prepare(userId);
    const collisions = typeof targetDatabase.checkUserSnapshotImport === "function"
      ? await targetDatabase.checkUserSnapshotImport({ userId: plan.userId, records: plan.records, queue: plan.queue, conflicts: plan.conflicts, meta: plan.meta })
      : [];
    return Object.freeze({
      userId: plan.userId,
      ready: collisions.length === 0,
      source: plan.sourceCounts,
      collisions,
      target: "All encrypted payloads were decrypted and re-encrypted successfully. No data was written.",
      queuePolicy: "Pending and processing operations will be imported as migration-paused and will not sync automatically.",
    });
  }

  async function migrate(userId, { confirmed = false } = {}) {
    if (confirmed !== true) throw new Error("Explicit confirmation is required before writing migrated data");
    const plan = await prepare(userId);
    const result = await targetDatabase.importUserSnapshot({
      userId: plan.userId,
      records: plan.records,
      queue: plan.queue,
      conflicts: plan.conflicts,
      meta: plan.meta,
    });
    if (!result.imported) {
      return { imported: false, collisions: result.collisions, source: plan.sourceCounts };
    }
    return {
      imported: true,
      userId: plan.userId,
      source: plan.sourceCounts,
      target: result,
      sourcePreserved: true,
      cloudSyncStarted: false,
    };
  }

  return Object.freeze({ inspect, migrate });
}
