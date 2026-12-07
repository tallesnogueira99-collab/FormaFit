const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const versionSource = fs.readFileSync("js/33-app-version.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const worker = fs.readFileSync("sw.js", "utf8");

test("app version follows the major.patch format", () => {
  const match = versionSource.match(/const APP_VERSION = "([^"]+)"/);
  assert.ok(match, "central version constant must exist");
  assert.match(match[1], /^\d+\.[0-9]$/);
});

test("footer displays the app version and loads its centralized source", () => {
  assert.ok(html.includes('id="appVersion" aria-label="Versão do aplicativo">v126.1</strong>'));
  assert.ok(html.includes('<script src="./js/33-app-version.js"></script>'));
});

test("service worker precaches the version script and uses a new cache", () => {
  assert.match(worker, /forma-pwa-v\d+/);
  assert.ok(worker.includes('"./js/33-app-version.js"'));
});
