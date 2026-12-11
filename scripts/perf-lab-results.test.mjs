import assert from "node:assert/strict";
import { test } from "node:test";
import { readLabScreen } from "./perf-lab-results.mjs";

const result = (run, overrides = {}) => ({
  lab: "vnxl-perf",
  batch: "200",
  case: "line-1k",
  run,
  ms: 5000,
  platform: "ios",
  dev: false,
  ...overrides,
});

// The lab prints each result as one JSON line; describe quotes it.
const screen = (results) =>
  `label "finished" ${results
    .map((r) => JSON.stringify(JSON.stringify(r)))
    .join("\n")}`;

const batch = { id: "200", case: "line-1k", total: 2 };

test("reads the results of the batch the runner started", () => {
  const read = readLabScreen(screen([result(1), result(2)]), batch);
  assert.equal(read.status, "finished");
  assert.deepEqual(
    read.results.map((r) => r.run),
    [1, 2],
  );
});

test("keeps waiting while the screen shows an earlier batch", () => {
  const earlier = [result(1, { batch: "100" }), result(2, { batch: "100" })];
  assert.deepEqual(readLabScreen(screen(earlier), batch), {
    status: "earlier",
  });
});

test("keeps waiting on finished results of a button run", () => {
  const buttons = [result(1, { batch: null }), result(2, { batch: null })];
  assert.equal(readLabScreen(screen(buttons), batch).status, "earlier");
});

test("reports runs left while a batch runs", () => {
  assert.deepEqual(readLabScreen('label "running line-1k 2/5"', batch), {
    status: "running",
    left: 4,
  });
});

test("reports a short batch of its own as an error", () => {
  const read = readLabScreen(screen([result(1)]), batch);
  assert.equal(read.status, "error");
});
