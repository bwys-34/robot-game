const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = path.join(__dirname, '../gamepad-environment-check.html');
function run(overrides = {}) {
  assert.ok(fs.existsSync(file), 'The portable checker must exist');
  const source = fs.readFileSync(file, 'utf8').match(/<script id="checker">([\s\S]*?)<\/script>/);
  assert.ok(source, 'The checker engine must be present');
  const context = {window: {}};
  vm.runInNewContext(source[1], context);
  const env = {
    isSecureContext: true,
    navigator: {userAgent: 'Android 14 Chrome/115', getGamepads: () => [null, null]},
    document: {visibilityState: 'visible', hasFocus: () => true},
    location: {protocol: 'https:', origin: 'https://test.example'},
    screen: {width: 1080, height: 1920}, innerWidth: 1080, innerHeight: 1800, devicePixelRatio: 1,
    ...overrides
  };
  return context.window.GamepadEnvironmentCheck.inspect(env);
}
test('An empty device list is a normal no-controller observation, never proof of compatibility', () => {
  const r = run();
  assert.equal(r.status, 'ready');
  assert.equal(r.gamepad.call, 'ok');
  assert.equal(r.gamepad.connectedCount, 0);
  assert.equal(r.physical.compatibility, 'untested');
  assert.equal(r.physical.rumble, 'untested');
});
test('Missing API and insecure context are blockers with distinct evidence', () => {
  const missing = run({navigator: {getGamepads: undefined}});
  assert.equal(missing.status, 'blocked');
  assert.equal(missing.gamepad.call, 'not-called');
  assert.equal(run({isSecureContext: false}).status, 'blocked');
});
test('SecurityError is reported without asserting that firmware removed Gamepad', () => {
  const r = run({navigator: {getGamepads() {const e = new Error('Permission denied'); e.name = 'SecurityError'; throw e;}}});
  assert.equal(r.status, 'blocked');
  assert.equal(r.gamepad.error.name, 'SecurityError');
  assert.equal(r.gamepad.connectedCount, null);
});
test('Unsupported policy introspection stays unknown; an explicit supported denial is blocked', () => {
  const document = {visibilityState: 'visible', hasFocus: () => true,
    permissionsPolicy: {features: () => ['fullscreen'], allowsFeature: () => false}};
  assert.equal(run({document}).gamepad.policy, 'unknown');
  document.permissionsPolicy.features = () => ['gamepad'];
  assert.equal(run({document}).status, 'blocked');
  document.permissionsPolicy.allowsFeature = () => true;
  assert.equal(run({document}).gamepad.policy, 'allowed');
});
test('A connected standard-mapped device does not auto-pass input or rumble', () => {
  const r = run({navigator: {getGamepads: () => [{connected: true, index: 0, id: 'Example', mapping: 'standard', buttons: Array(17), axes: Array(4), vibrationActuator: {playEffect() {throw new Error('Must not vibrate');}}}]}});
  assert.equal(r.gamepad.connectedCount, 1);
  assert.equal(r.gamepad.devices[0].rumbleInterface, true);
  assert.equal(r.physical.compatibility, 'untested');
});
test('Background or unfocused documents request a retry', () => {
  assert.equal(run({document: {visibilityState: 'hidden', hasFocus: () => false}}).status, 'retry');
});
