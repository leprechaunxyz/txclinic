const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

let isValidHash;
let classifyError;
test("load shared diagnosis policy", async () => {
  ({ isValidHash, classifyError } = await import("../lib/diagnosis.mjs"));
});

test("accepts valid 64-hex hash with optional prefix", () => {
  assert.equal(isValidHash("a".repeat(64)), true);
  assert.equal(isValidHash("0x" + "A".repeat(64)), true);
});
test("rejects malformed hash", () => {
  assert.equal(isValidHash("a".repeat(63)), false);
  assert.equal(isValidHash("z".repeat(64)), false);
});
test("matches known Gno error fingerprints", () => {
  assert.equal(classifyError("insufficient fees; got: 1 required: 2"), "fee");
  assert.equal(classifyError("out of gas in simulation", false), "sim");
  assert.equal(classifyError("out of gas"), "oog");
  assert.equal(classifyError("storage deposit: not enough deposit"), "storage");
  assert.equal(classifyError("[GNOSWAP-POOL-014] cannot modify pool while locked"), "pool014");
  assert.equal(classifyError("[GNOSWAP-POOL-015] swap price out of range"), "pool015");
  assert.equal(classifyError("[GNOSWAP-POOL-027] insufficient pool balance"), "pool027");
});
test("does not classify compound vesting-locked storage-deposit error", () => {
  assert.equal(classifyError("storage deposit processing failed because source coins are vesting-locked"), null);
});
test("simulation out-of-gas is not treated as included out-of-gas", () => {
  assert.equal(classifyError("out of gas", false), null);
  assert.equal(classifyError("out of gas in simulation", true), "oog");
});
test("Cloudflare Pages RPC proxy permits only read-only status and tx methods", () => {
  const route = fs.readFileSync(path.join(__dirname, "..", "functions", "api", "rpc.js"), "utf8");
  assert.match(route, /\["status", "tx", "abci_query"\]/);
  assert.match(route, /0x\[0-9a-fA-F\]\{64\}/);
  assert.match(route, /Only FindJSON on the TxClinic realm is permitted/);
  assert.doesNotMatch(route, /broadcast_tx/);
});
test("Next.js is configured for a static Cloudflare Pages export", () => {
  const config = fs.readFileSync(path.join(__dirname, "..", "next.config.ts"), "utf8");
  assert.match(config, /output: "export"/);
});
test("the application is React/Next.js, not a standalone HTML page", () => {
  assert.equal(fs.existsSync(path.join(__dirname, "..", "app", "page.tsx")), true);
  assert.equal(fs.existsSync(path.join(__dirname, "..", "index.html")), false);
});
