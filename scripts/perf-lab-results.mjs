// Reads the example app's Performance Lab screen for scripts/perf-lab.mjs.
// Kept apart so scripts/perf-lab-results.test.mjs can check it without a
// device.

// Each result is one compact JSON line in the `perf-results` element.
// Pull every `{"lab":"vnxl-perf"...}` object out of the describe output,
// whatever quoting the tree printer used.
export const extractResults = (describeOut) => {
  const text =
    typeof describeOut === "string"
      ? describeOut
      : describeOut?.description ?? JSON.stringify(describeOut);
  const found = [];
  const variants = [text, text.replace(/\\"/g, '"').replace(/\\\\/g, "\\")];
  for (const t of variants) {
    let i = t.indexOf('{"lab":"vnxl-perf"');
    while (i !== -1) {
      let depth = 0;
      let j = i;
      for (; j < t.length; j++) {
        if (t[j] === "{") depth++;
        else if (t[j] === "}" && --depth === 0) break;
      }
      try {
        found.push(JSON.parse(t.slice(i, j + 1)));
      } catch {
        // Not a complete object in this quoting; the other variant has it.
      }
      i = t.indexOf('{"lab":"vnxl-perf"', j);
    }
    if (found.length > 0) break;
  }
  const byRun = new Map(found.map((r) => [r.run, r]));
  return [...byRun.values()].sort((a, b) => a.run - b.run);
};

/**
 * What the lab screen says about the batch the runner started (`batch`:
 * `id`, the deep link's `t`; `case`; `total` runs):
 *
 * - `{ status: "error", message }`: the lab reports an error, or the
 *   batch finished with the wrong number of results.
 * - `{ status: "running", left }`: a batch is running, `left` runs to go.
 * - `{ status: "finished", results }`: this batch finished.
 * - `{ status: "earlier" }`: the screen shows finished results of another
 *   batch or case; the deep link has not started this one yet.
 * - `{ status: "waiting" }`: anything else.
 */
export const readLabScreen = (describeOut, batch) => {
  const text =
    typeof describeOut === "string"
      ? describeOut
      : describeOut?.description ?? "";
  const running = text.match(/running ([a-z0-9-]+) (\d+)\/(\d+)/);
  const error = text.match(/error: ([^"\n]*)/);
  if (error) return { status: "error", message: `the lab says: ${error[1]}` };
  if (running) {
    return {
      status: "running",
      left: Number(running[3]) - Number(running[2]) + 1,
    };
  }
  if (!/\bfinished\b/.test(text)) return { status: "waiting" };
  const results = extractResults(describeOut);
  const ours = (r) => r.batch === batch.id && r.case === batch.case;
  if (results.length === 0 || !results.every(ours)) {
    return { status: "earlier" };
  }
  if (results.length !== batch.total) {
    return {
      status: "error",
      message: `expected ${batch.total} results, read ${results.length}`,
    };
  }
  return { status: "finished", results };
};
