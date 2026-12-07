const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const versionSource = fs.readFileSync("js/33-app-version.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const worker = fs.readFileSync("sw.js", "utf8");

test("app version follows the major.patch format", () => {
  const match = versionSource.match(/const APP_VERSION = "([^"]+)"/);
  assert.ok(match, "central version constant must exist");
  assert.match(match[1], /^\\d+\\.[0-9]$/);
});

test("footer displays the centralized version with a safe fallback", () => {
  assert.match(html, /<strong id="appVersion"[^>]*>v\\d+\\.[0-9]<\\/strong>/);
  assert.match(html, /<script src="\\.\\/js\\/33-app-version\\.js"><\\/script>/);
});

test("service worker precaches the version script and uses a new cache", () => {
  assert.match(worker, /forma-pwa-v\\d+/);
  assert.match(worker, /"\\.\\/js\\/33-app-version\\.js"/);
});
