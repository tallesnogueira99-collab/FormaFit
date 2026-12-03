const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const core = fs.readFileSync(path.join(root, 'js/02-inline-script-02.js'), 'utf8');
const builder = fs.readFileSync(path.join(root, 'js/22-workout-plan-builder.js'), 'utf8');

test('local saves mark the authenticated account as having pending cloud changes', () => {
  assert.match(core, /formaLocalDirtyV1/);
  assert.match(core, /formaAuthUser\?\.id&&localStorage\.getItem\("formaAccountOwnerV1"\)===formaAuthUser\.id/);
});

test('cloud upsert must return the affected account row before reporting success', () => {
  assert.match(core, /\.upsert\(\{user_id:user\.id,state_json:payload,updated_at:updatedAt\},\{onConflict:"user_id"\}\)\.select\("user_id,updated_at"\)\.single\(\)/);
  assert.match(core, /if\(!savedRow\|\|savedRow\.user_id!==user\.id\)throw new Error/);
});

test('pending local changes take precedence over remote timestamps', () => {
  const dirtyCheck = core.indexOf('if(localStorage.getItem("formaLocalDirtyV1")==="1")');
  const timestampComparison = core.indexOf('const localTime=latestRevision,cloudTime=Date.parse(row.updated_at||"")||0;');
  assert.ok(dirtyCheck >= 0, 'A durable local dirty check must exist');
  assert.ok(timestampComparison > dirtyCheck, 'Dirty local state must be handled before timestamp arbitration');
});

test('confirmed cloud writes clear the dirty marker only after checking the local snapshot', () => {
  const check = core.indexOf('if(!localPayloadEqualsCloud(payload,collectFormaLocal()))');
  const clear = core.indexOf('localStorage.removeItem("formaLocalDirtyV1");', check);
  assert.ok(check >= 0 && clear > check, 'Dirty marker is cleared only after the payload still matches local state');
});

test('workout builder flushes pending drafts when hidden, unloaded, or leaving the tab', () => {
  for (const token of [
    "window.addEventListener?.('pagehide',flushPendingDraft)",
    "window.addEventListener?.('beforeunload',flushPendingDraft)",
    "document.addEventListener?.('visibilitychange'",
    "document.addEventListener?.('click'"
  ]) assert.ok(builder.includes(token), 'Missing lifecycle persistence hook: ' + token);
});

test('committed field changes persist immediately instead of waiting for debounce', () => {
  assert.ok(builder.includes("persistDraft(event.type==='change')"));
  assert.ok(builder.includes("addEventListener('change',()=>persistDraft(true))"));
});
