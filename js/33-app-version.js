/*
 * FORMA application version.
 * Increase the patch digit for routine updates: 126.2 ... 126.9.
 * After .9, advance the major sequence and restart at .0 (127.0).
 * Update this value for each user-facing release.
 */
(() => {
  "use strict";
  const APP_VERSION = "128.0";
  const versionLabel = document.getElementById("appVersion");
  if (versionLabel) versionLabel.textContent = `v${APP_VERSION}`;
  document.documentElement.dataset.appVersion = APP_VERSION;
})();
