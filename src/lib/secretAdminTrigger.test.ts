import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSecretAdminClick,
  resetSecretAdminClicks,
} from './secretAdminTrigger';

test('triple-click triggers on 3rd click within window and resets', () => {
  resetSecretAdminClicks();
  assert.equal(registerSecretAdminClick(1000, 2000), false);
  assert.equal(registerSecretAdminClick(1500, 2000), false);
  assert.equal(registerSecretAdminClick(2100, 2000), true);
  // Resets after triggering
  assert.equal(registerSecretAdminClick(2300, 2000), false);
});

test('slow clicks outside window do not trigger', () => {
  resetSecretAdminClicks();
  assert.equal(registerSecretAdminClick(1000, 2000), false);
  assert.equal(registerSecretAdminClick(3500, 2000), false);
  assert.equal(registerSecretAdminClick(4000, 2000), false);
});
