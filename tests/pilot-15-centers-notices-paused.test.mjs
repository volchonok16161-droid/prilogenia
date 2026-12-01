import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const src = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [runtime, details, boot, act] = await Promise.all([
  src("prototype/checklist-runtime-v191.js"),
  src("prototype/checklist-details.html"),
  src("prototype/checklist/index.html"),
  src("prototype/checklist-act-ready.js"),
]);

test("15-center pilot does not mount notice generator or notification forms", () => {
  assert.doesNotMatch(runtime, /import\s+\{\s*NOTIFICATION_RUNTIME\s*\}/);
  assert.doesNotMatch(runtime, /mountTayraNotice\(\)/);
  assert.doesNotMatch(runtime, /tmhTayraNoticeBtn/);
  assert.doesNotMatch(runtime, /__tmhNoticeValidation\(\)/);
  assert.match(runtime, /tmhNoticePilotDisabled/);
  assert.match(runtime, /notifications:null/);
  assert.match(runtime, /documentItems:\[\]/);
});

test("pilot preserves checklist answers, the act flow and cloud backup", () => {
  assert.match(runtime, /__TMH_SAVE_CLOUD_BACKUP_CONTEXT/);
  assert.match(runtime, /__TMH_GET_CLOUD_BACKUP_CONTEXT/);
  assert.match(runtime, /__tmhSyncActReady\(stats\)/);
  assert.match(runtime, /__TMH_INSPECT_ACT_FOR_EXCEL__/);
  assert.match(runtime, /createChecklistPhotoSync/);
  assert.match(runtime, /__TMH_MARK_ACT_PREPARED__/);
  assert.match(act, /export const ACT_READY_UPDATE/);
});

test("account detail hides notice action but retains documents and completion", () => {
  assert.match(details, /<h2>Документы<\/h2>/);
  assert.match(details, /id="excel"/);
  assert.match(details, /id="actUpload"/);
  assert.match(details, /id="notificationStatus"/);
  assert.match(details, /document-line hidden/);
  assert.doesNotMatch(details, /Уведомления требуют внимания/);
});

test("pilot link points to isolated checklist runtime", () => {
  assert.match(boot, /checklist-runtime-v191\.js/);
  assert.doesNotMatch(boot, /notice-3920\.js/);
});
