const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/02-inline-script-02.js"), "utf8");
const start = source.indexOf("function compactLegacyStateCopy(){");
const end = source.indexOf("function showTab(", start);
assert.ok(start >= 0 && end > start, "storage functions must remain in the expected section");
const storageFunctions = source.slice(start, end);

function makeHarness({ failProfileWrite = false } = {}) {
  const oldData = { logs: { "old": { sets: [{ weight: 10, reps: 8 }] } } };
  const oldProfiles = { p1: { id: "p1", name: "Perfil", data: oldData } };
  const values = new Map([
    ["formaAppV1", JSON.stringify(oldData)],
    ["formaProfilesV1", JSON.stringify(oldProfiles)],
    ["formaActiveProfileV1", "p1"],
    ["formaAccountOwnerV1", "user-1"]
  ]);
  const removed = [];
  const localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (key === "formaProfilesV1" && failProfileWrite) {
        const error = new Error("storage full");
        error.name = "QuotaExceededError";
        throw error;
      }
      values.set(key, String(value));
    },
    removeItem(key) { removed.push(key); values.delete(key); }
  };
  const state = { logs: { "new": { sets: [{ weight: 12, reps: 8 }] } } };
  const profiles = JSON.parse(JSON.stringify(oldProfiles));
  let scheduled = 0;
  const alerts = [];
  const context = {
    STORE: "formaAppV1",
    PROFILE_STORE: "formaProfilesV1",
    ACTIVE_PROFILE_STORE: "formaActiveProfileV1",
    localStorage,
    state,
    profiles,
    activeProfileId: "p1",
    formaAuthUser: { id: "user-1" },
    saveWarningShown: false,
    scheduleAutoSync() { scheduled += 1; },
    alert(message) { alerts.push(message); },
    console: { warn() {}, error() {} },
    JSON,
    Date
  };
  vm.runInNewContext(storageFunctions, context);
  return { context, values, removed, alerts, get scheduled() { return scheduled; }, oldProfiles };
}

test("save compacts the duplicate legacy state and persists the complete active profile", () => {
  const h = makeHarness();
  assert.equal(h.context.save(), true);
  assert.equal(h.values.get("formaAppV1"), "{}");
  const stored = JSON.parse(h.values.get("formaProfilesV1"));
  assert.deepEqual(stored.p1.data, { logs: { new: { sets: [{ weight: 12, reps: 8 }] } } });
  assert.equal(h.values.get("formaLocalDirtyV1"), "1");
  assert.equal(h.scheduled, 1);
  assert.deepEqual(h.removed, []);
  assert.equal(h.alerts.length, 0);
});

test("a quota failure preserves the prior canonical profile and never deletes storage keys", () => {
  const h = makeHarness({ failProfileWrite: true });
  assert.equal(h.context.save(), false);
  assert.equal(h.values.get("formaAppV1"), "{}");
  assert.deepEqual(JSON.parse(h.values.get("formaProfilesV1")), h.oldProfiles);
  assert.deepEqual(h.context.profiles.p1.data, h.oldProfiles.p1.data);
  assert.deepEqual(h.removed, []);
  assert.equal(h.alerts.length, 1);
  assert.match(h.alerts[0], /limite disponível/);
});

test("new signed-out payloads keep the legacy app key compact", () => {
  assert.match(source, /function freshFormaPayload\(\)[\s\S]*?return \{formaAppV1:"\{\}"/);
});
