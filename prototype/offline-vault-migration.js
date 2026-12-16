// Legacy cross-vault migration is intentionally disabled in the standalone checklist app.
// Keep this module as a fail-closed compatibility guard while the shared auth bundle
// is cleaned up through the repository's protected-secret review process.
export function createOfflineVaultMigration() {
  throw new Error("Legacy offline-vault migration is disabled for the standalone checklist application");
}
