#!/usr/bin/env node
// Runs the example app's Performance Lab (`/perf-lab`) on one device through
// the Argent CLI and writes per-run and per-case CSVs.
//
//   node scripts/perf-lab.mjs run --device <udid|serial> [options]
//   node scripts/perf-lab.mjs compare <a-summary.csv> <b-summary.csv>
//
// See CONTRIBUTING.md, "Performance lab".

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, freemem, loadavg, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import process from "node:process";

const CASES = [
  "line-1k",
  "line-10k",
  "scatter-1k",
  "bars-300",
  "bars-365cat",
  "line-anim",
  "bars-anim",
  "panzoom-1k",
  "stream-500",
  "heart-monitor",
  "sliding-window",
  "price-ticker",
];
const WARMUP_MS = 1000;
const PAUSE_MS = 400;

// Metrics kept per run, as paths into the result JSON.
const METRICS = [
  "ui.mean",
  "ui.p50",
  "ui.p95",
  "ui.max",
  "ui.dropped",
  "js.mean",
  "js.p95",
  "js.max",
  "js.dropped",
  "commit.n",
  "commit.mean",
  "commit.p50",
  "commit.p95",
  "commit.max",
  "motion.ratio",
  "motion.meanRatio",
  "motion.still",
  "motion.median",
  "motion.max",
];

const usage = () => {
  console.log(`Usage:
  node scripts/perf-lab.mjs run --device <id> [options]
    --device <id>     iOS simulator UDID or Android serial (required)
    --cases <list>    comma-separated case ids (default: all)
                      ${CASES.join(", ")}
    --runs <n>        kept runs per case (default 5)
    --discard <n>     extra first runs per case to drop, cold start (default 1)
    --ms <n>          recording time per run in ms (default 5000)
    --label <text>    name for this batch, e.g. a commit (default: git HEAD)
    --out <dir>       output folder (default: $TMPDIR/vnxl-perf)
    --bundle <id>     app id (default com.formidable.victorynativexldemo)
    --scheme <s>      deep-link scheme (default foobar)
    --no-restart      do not restart the app before each case
  node scripts/perf-lab.mjs compare <base-summary.csv> <head-summary.csv>`);
};

const parseArgs = (argv) => {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--no-restart") opts.restart = false;
    else if (a.startsWith("--")) opts[a.slice(2)] = argv[++i];
    else opts._.push(a);
  }
  return opts;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Retries only a lost connection to the Argent tool-server ("fetch
// failed"); a tool that answers with a failure is not retried.
const argent = (tool, args, tries = 3) => {
  for (let attempt = 1; ; attempt++) {
    const res = spawnSync(
      "argent",
      ["run", tool, "--json", "--args", JSON.stringify(args)],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    if (res.status === 0) {
      try {
        return JSON.parse(res.stdout);
      } catch {
        return res.stdout;
      }
    }
    const message = `${res.stderr || ""}${res.stdout || ""}`;
    if (attempt < tries && /fetch failed|ECONNREFUSED/.test(message)) {
      console.warn(`warning: argent ${tool}: ${message.trim()}; retrying`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
      continue;
    }
    throw new Error(`argent ${tool} failed (${res.status}): ${message}`);
  }
};

// Restart and deep links go through simctl / adb, not Argent: a Release
// build needs no Argent injection, and these keep working on a busy host.
const isIos = (device) => /^[0-9A-F]{8}-[0-9A-F-]{27}$/i.test(device);

const sh = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", timeout: 180000 });

// Stop the app; the deep link then cold-starts it on the lab route.
const stopApp = (device, bundle) => {
  try {
    if (isIos(device)) sh("xcrun", ["simctl", "terminate", device, bundle]);
    else sh("adb", ["-s", device, "shell", "am", "force-stop", bundle]);
  } catch {
    // Not running.
  }
};

// A busy simulator can time out `openurl` and still deliver the link, so a
// failure here is a warning; the wait for "finished" decides.
const openUrl = (device, url) => {
  try {
    if (isIos(device)) sh("xcrun", ["simctl", "openurl", device, url]);
    else {
      sh("adb", [
        "-s",
        device,
        "shell",
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        `'${url}'`,
      ]);
    }
  } catch (e) {
    console.warn(
      `warning: open ${url}: ${String(e.stderr || e.message).trim()}`,
    );
  }
};

// The machine's load, to keep with each batch: the load average and the
// free memory, from Node's `os` module, so it works on macOS and Linux.
const host = () => {
  const [l1, l5] = loadavg();
  const gb = (bytes) => (bytes / 1024 ** 3).toFixed(1);
  return `load ${l1.toFixed(1)} (1 min) ${l5.toFixed(1)} (5 min) on ${cpus().length} CPUs, ${gb(freemem())} of ${gb(totalmem())} GB free`;
};

const gitHead = () => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
    }).trim();
  } catch {
    return "unknown";
  }
};

const get = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

// Each result is one compact JSON line in the `perf-results` element.
// Pull every `{"lab":"vnxl-perf"...}` object out of the describe output,
// whatever quoting the tree printer used.
const extractResults = (describeOut) => {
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

// Reads the screen as rarely as possible: a UI tree read costs the app
// frames. It sleeps for the runs still to come, then reads once; while the
// status says "running <case> k/n", it sleeps for the runs left again.
const waitForResults = async (device, bundle, c, total, perRun, cold) => {
  await sleep(total * perRun + (cold ? 8000 : 2000));
  const deadline = Date.now() + 120000 + total * perRun;
  for (;;) {
    const out = argent("describe", { udid: device, bundleId: bundle });
    const text = typeof out === "string" ? out : out?.description ?? "";
    const running = text.match(/running ([a-z0-9-]+) (\d+)\/(\d+)/);
    const error = text.match(/error: ([^"\n]*)/);
    if (error) throw new Error(`the lab says: ${error[1]}`);
    if (/\bfinished\b/.test(text) && !running) {
      const results = extractResults(out);
      if (results.length !== total) {
        throw new Error(`expected ${total} results, read ${results.length}`);
      }
      return results;
    }
    if (Date.now() > deadline) throw new Error("timed out waiting for the lab");
    const left = running ? Number(running[3]) - Number(running[2]) + 1 : 0;
    await sleep(left > 0 ? left * perRun + 1000 : 3000);
  }
};

const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

const csvLine = (cells) =>
  cells
    .map((c) => {
      const s = String(c);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(",");

const parseCsv = (text) => {
  const rows = [];
  for (const line of text.trim().split("\n")) {
    const cells = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") {
        cells.push(cur);
        cur = "";
      } else cur += ch;
    }
    cells.push(cur);
    rows.push(cells);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};

const run = async (opts) => {
  const device = opts.device;
  if (!device) {
    usage();
    process.exit(2);
  }
  const cases = opts.cases ? opts.cases.split(",") : CASES;
  for (const c of cases) {
    if (!CASES.includes(c)) throw new Error(`unknown case ${c}`);
  }
  const runs = Number(opts.runs ?? 5);
  const ms = Number(opts.ms ?? 5000);
  const bundle = opts.bundle ?? "com.formidable.victorynativexldemo";
  const scheme = opts.scheme ?? "foobar";
  const label = opts.label ?? gitHead();
  const out = opts.out ?? join(tmpdir(), "vnxl-perf");
  const restart = opts.restart !== false;
  const discard = Number(opts.discard ?? 1);
  mkdirSync(out, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const base = join(out, `${label}-${device.slice(0, 8)}-${stamp}`);
  const hostBefore = host();
  console.log(`host before: ${hostBefore}`);

  const all = [];
  const failures = [];
  const total = runs + discard;
  const perRun = WARMUP_MS + ms + PAUSE_MS;
  for (const c of cases) {
    try {
      if (restart) {
        stopApp(device, bundle);
        await sleep(1000);
      }
      const url = `${scheme}:///perf-lab?case=${c}&runs=${total}&ms=${ms}&auto=1&t=${Date.now()}`;
      openUrl(device, url);
      const results = await waitForResults(
        device,
        bundle,
        c,
        total,
        perRun,
        restart,
      );
      for (const r of results) {
        if (r.case !== c) throw new Error(`got a result for ${r.case}`);
        if (r.dev) console.warn(`warning: ${c} ran in a development build`);
      }
      const kept = results.filter((r) => r.run > discard);
      all.push(...kept);
      const line = (path) => {
        const vs = kept.map((r) => get(r, path)).filter(isNumber);
        if (vs.length === 0) return `${path} n/a`;
        return `${path} ${fmt(median(vs))} [${fmt(Math.min(...vs))}..${fmt(Math.max(...vs))}]`;
      };
      console.log(
        `${c}: ${line("ui.mean")} | ${line("ui.dropped")} | ${line("js.mean")} | ${line("commit.mean")} | ${line("motion.meanRatio")} | ${line("motion.still")}`,
      );
    } catch (e) {
      console.error(`case ${c} FAILED: ${e.message}`);
      failures.push(`${c}: ${e.message.split("\n")[0]}`);
    }
  }
  const hostAfter = host();
  console.log(`host after: ${hostAfter}`);

  const platform = all[0]?.platform ?? "unknown";
  const meta = [label, platform, device, stamp];
  const runsCsv = [
    csvLine([
      "label",
      "platform",
      "device",
      "stamp",
      "case",
      "run",
      "ms",
      ...METRICS,
    ]),
    ...all.map((r) =>
      csvLine([
        ...meta,
        r.case,
        r.run,
        r.ms,
        ...METRICS.map((m) => get(r, m) ?? "n/a"),
      ]),
    ),
  ];
  writeFileSync(`${base}-runs.csv`, runsCsv.join("\n") + "\n");

  // Per case and metric: median, min, max and spread = (max - min) / median.
  const summaryCsv = [
    csvLine([
      "label",
      "platform",
      "device",
      "stamp",
      "case",
      "runs",
      "metric",
      "median",
      "min",
      "max",
      "spread_pct",
    ]),
  ];
  for (const c of cases) {
    const rs = all.filter((r) => r.case === c);
    for (const m of METRICS) {
      // A metric can be null in a run (motion.ratio when most frames
      // stood still, motion in a case without a probe): n/a, not a number.
      const vs = rs.map((r) => get(r, m)).filter(isNumber);
      if (vs.length === 0) {
        if (rs.length > 0) {
          summaryCsv.push(
            csvLine([...meta, c, rs.length, m, "n/a", "n/a", "n/a", "n/a"]),
          );
        }
        continue;
      }
      const med = median(vs);
      const lo = Math.min(...vs);
      const hi = Math.max(...vs);
      const spread = med === 0 ? "n/a" : (((hi - lo) / med) * 100).toFixed(1);
      summaryCsv.push(
        csvLine([...meta, c, rs.length, m, fmt(med), fmt(lo), fmt(hi), spread]),
      );
    }
  }
  writeFileSync(`${base}-summary.csv`, summaryCsv.join("\n") + "\n");
  writeFileSync(
    `${base}-host.txt`,
    [
      `label ${label}`,
      `device ${device}`,
      `runs ${runs} kept, ${discard} discarded per case`,
      `ms ${ms}`,
      `before ${hostBefore}`,
      `after ${hostAfter}`,
      ...failures.map((f) => `failed ${f}`),
    ].join("\n") + "\n",
  );
  console.log(`wrote ${base}-runs.csv, -summary.csv, -host.txt`);
  if (failures.length > 0) {
    console.error(`${failures.length} case(s) failed:\n${failures.join("\n")}`);
    process.exitCode = 1;
  }
};

// Prints head - base medians per case and metric, with the base batch's
// spread, so a change smaller than the noise is easy to see.
const compare = (basePath, headPath) => {
  const a = parseCsv(readFileSync(basePath, "utf8"));
  const b = parseCsv(readFileSync(headPath, "utf8"));
  const key = (r) => `${r.case}|${r.metric}`;
  const bMap = new Map(b.map((r) => [key(r), r]));
  console.log(
    csvLine([
      "case",
      "metric",
      "base",
      "head",
      "delta",
      "delta_pct",
      "base_spread_pct",
      "head_spread_pct",
    ]),
  );
  for (const ra of a) {
    const rb = bMap.get(key(ra));
    if (!rb) continue;
    const base = Number(ra.median);
    const head = Number(rb.median);
    const delta = head - base;
    const known = isNumber(base) && isNumber(head);
    const pct =
      !known || base === 0 ? "n/a" : ((delta / base) * 100).toFixed(1);
    console.log(
      csvLine([
        ra.case,
        ra.metric,
        ra.median,
        rb.median,
        known ? fmt(delta) : "n/a",
        pct,
        ra.spread_pct,
        rb.spread_pct,
      ]),
    );
  }
};

const opts = parseArgs(process.argv.slice(2));
const command = opts._[0];
if (command === "run") {
  await run(opts);
} else if (command === "compare" && opts._.length === 3) {
  compare(opts._[1], opts._[2]);
} else {
  usage();
  process.exit(command ? 2 : 0);
}
