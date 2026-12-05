import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { SYSTEM_ACT_BOOT } from '../prototype/checklist-system-act.js';

function inspect({ status, deviations = 0, photo = '', prepared = false, preparedFor = '2ЭС5К|746' }) {
  const technical = { percent: 100, totalInstances: 1, totalFields: 4, filledTotal: 4, badInstances: deviations };
  const locomotiveKey = '2ЭС5К|746';
  const context = vm.createContext({
    STATE: {
      general: { type: '2ЭС5К', number: '746' },
      values: { __tmh_locomotive_act: { act_photo: photo } },
      __tmhWorkflow: {
        systemAct: { status, locomotiveKey },
        act: prepared ? { preparedAt: '2026-12-05', locomotiveKey: preparedFor } : {},
      },
    },
    document: { readyState: 'loading', addEventListener() {} },
    computeStats: () => technical,
  });
  vm.runInContext(SYSTEM_ACT_BOOT, context);
  return context.computeStats();
}

test('inspection without deviations requires an act for the current locomotive and an explicit result', () => {
  assert.equal(inspect({ status: '' }).percent, 80);
  assert.equal(inspect({ status: 'none' }).percent, 80);
  assert.equal(inspect({ status: '', prepared: true }).systemActValid, false);
  const photo = 'data:image/jpeg;base64,AQID';
  assert.equal(inspect({ status: 'none', prepared: true }).percent, 80);
  assert.equal(inspect({ status: 'none', photo }).systemActValid, false);
  assert.equal(inspect({ status: 'none', prepared: true, photo }).percent, 100);
  assert.equal(inspect({ status: 'none', prepared: true, photo, preparedFor: '2ЭС5К|747' }).systemActValid, false);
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
