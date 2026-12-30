import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ConfigError, DEFAULTS, loadConfig, parseSeed, runFieldsChanged, runHash, validateConfig } from "../../src/config.js";

test("an empty configuration takes every default and scopes the run to the URL's origin", () => {
  const config = validateConfig({});
  assert.equal(config.seed, DEFAULTS.seed);
  assert.deepEqual(config.scope, [`${new URL(DEFAULTS.url).origin}/`]);
});

test("rejects unknown fields, naming them", () => {
  assert.throws(() => validateConfig({ depthLevels: 2 }), (error) => error instanceof ConfigError && /depthLevels/.test(error.message));
});

test("rejects unknown nested fields", () => {
  assert.throws(() => validateConfig({ fingerprint: { ignored: [] } }), /fingerprint\.ignored/);
});

test("rejects invalid values, naming the field", () => {
  assert.throws(() => validateConfig({ url: "localhost:2368" }), /"url"/);
  assert.throws(() => validateConfig({ seed: -1 }), /"seed"/);
  assert.throws(() => validateConfig({ browser: "chrome" }), /"browser"/);
  assert.throws(() => validateConfig({ maxActions: 0 }), /"maxActions"/);
  assert.throws(() => validateConfig({ viewport: { width: 10 } }), /"viewport\.width"/);
  assert.throws(() => validateConfig({ values: { email: ["a"] } }), /"values"/);
});

test("merges partial nested objects with their defaults", () => {
  const config = validateConfig({ viewport: { width: 1440 } });
  assert.deepEqual(config.viewport, { width: 1440, height: DEFAULTS.viewport.height });
});

test("HEADLESS from the environment overrides headless", () => {
  assert.equal(validateConfig({ headless: true }, { HEADLESS: "false" }).headless, false);
  assert.equal(validateConfig({ headless: false }, { HEADLESS: "true" }).headless, true);
  assert.equal(validateConfig({ headless: false }, { HEADLESS: "yes" }).headless, false);
});

test("the result is frozen", () => {
  const config = validateConfig({});
  assert.throws(() => {
    config.exclude.push("x");
  }, TypeError);
});

test("budgets do not change the run hash; explored fields do", () => {
  const base = validateConfig({});
  assert.equal(runHash(base), runHash(validateConfig({ maxActions: 999, headless: false })));
  assert.notEqual(runHash(base), runHash(validateConfig({ seed: 1 })));
  assert.deepEqual(runFieldsChanged(base, validateConfig({ seed: 1, maxDepth: 4 })), ["seed", "maxDepth"]);
});

test("url and scope may be paths of the application under test, completed with ABP_URL from .env", () => {
  const config = validateConfig({ url: "/ghost/#/dashboard", scope: ["/ghost/"] }, {}, { ABP_URL: "http://localhost:2368" });
  assert.equal(config.url, "http://localhost:2368/ghost/#/dashboard");
  assert.deepEqual(config.scope, ["http://localhost:2368/ghost/"]);
});

test("without scope, a path url is scoped to the ABP's origin", () => {
  const config = validateConfig({ url: "/ghost/" }, {}, { ABP_URL: "http://localhost:2368" });
  assert.deepEqual(config.scope, ["http://localhost:2368/"]);
});

test("absolute URLs are kept, and a path without ABP_URL is an error", () => {
  assert.equal(validateConfig({ url: "https://example.com/a" }, {}, { ABP_URL: "http://localhost:2368" }).url, "https://example.com/a");
  assert.throws(() => validateConfig({ url: "/ghost/" }), /ABP_URL/);
  assert.throws(() => validateConfig({ url: "ghost" }, {}, { ABP_URL: "http://localhost:2368" }), /"url"/);
});

test("--seed replaces the seed of config.json and changes the run hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "ripper-config-"));
  const file = join(dir, "config.json");
  writeFileSync(file, JSON.stringify({ seed: 4103 }));
  const configured = loadConfig(file, {});
  const seeded = loadConfig(file, {}, {}, { seed: parseSeed("2027") });
  assert.equal(seeded.seed, 2027);
  assert.notEqual(runHash(seeded), runHash(configured));
  assert.deepEqual(runFieldsChanged(configured, seeded), ["seed"]);
  for (const text of ["-1", "1.5", "abc", ""]) assert.throws(() => parseSeed(text), /--seed debe ser un entero mayor o igual a 0/);
});
