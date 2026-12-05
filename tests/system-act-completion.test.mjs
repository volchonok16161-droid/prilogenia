import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { SYSTEM_ACT_BOOT } from '../prototype/checklist-system-act.js';

function inspect({ status, deviations = 0, photo = '', prepared = false }) {
  const technical = { percent: 100, totalInstances: 1, totalFields: 4, filledTotal: 4, badInstances: deviations };
  const locomotiveKey = '2ЭС5К|746';
  const context = vm.createContext({
    STATE: {
      general: { type: '2ЭС5К', number: '746' },
      values: { __tmh_locomotive_act: { act_photo: photo } },
      __tmhWorkflow: {
        systemAct: { status, locomotiveKey },
        act: prepared ? { preparedAt: '2026-12-05', locomotiveKey } : {},
      },
    },
    document: { readyState: 'loading', addEventListener() {} },
    computeStats: () => technical,
  });
  vm.runInContext(SYSTEM_ACT_BOOT, context);
  return context.computeStats();
}

test('inspection without deviations can finish without a document or photo after explicit selection', () => {
  assert.equal(inspect({ status: '' }).percent, 80);
  assert.equal(inspect({ status: 'none' }).percent, 100);
  assert.equal(inspect({ status: 'none', deviations: 1 }).systemActValid, false);
});

test('each signed status requires both a prepared document and its photograph', () => {
  const photo = 'data:image/jpeg;base64,AQID';
  for (const status of ['nevs', 'both']) {
    assert.equal(inspect({ status, deviations: 1, prepared: true }).systemActValid, false);
    assert.equal(inspect({ status, deviations: 1, photo }).systemActValid, false);
    assert.equal(inspect({ status, deviations: 1, prepared: true, photo }).percent, 100);
  }
});
