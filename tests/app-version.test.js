const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const versionSource = fs.readFileSync("js/33-app-version.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const worker = fs.readFileSync("sw.js", "utf8");
const versionMatch = versionSource.match(/const APP_VERSION = "([^"]+)"/);
const appVersion = versionMatch && versionMatch[1];

test("app version follows the major.patch format", () => {
  assert.ok(versionMatch, "central version constant must exist");
  assert.match(appVersion, /^\d+\.[0-9]$/);
});

test("footer displays the centralized app version", () => {
  assert.ok(html.includes('id="appVersion" aria-label="Versão do aplicativo">v' + appVersion + '</strong>'));
  assert.ok(html.includes('<script src="./js/33-app-version.js"></script>'));
});

test("service worker precaches the version script and uses a new cache", () => {
  assert.match(worker, /forma-pwa-v\d+/);
  assert.ok(worker.includes('"./js/33-app-version.js"'));
});
