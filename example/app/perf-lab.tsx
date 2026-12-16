import { useLocalSearchParams } from "expo-router";
import * as React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { useFont, type SkFont } from "react-native-skia";
import {
  Bar,
  CartesianChart,
  Line,
  Scatter,
  useChartTransformState,
  type CartesianChartRef,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";
import { Button } from "../components/Button";
import { MotionProbeContext } from "../components/MotionProbe";
import { ThemeProvider } from "../design";
import HeartMonitor from "./gallery/live/heart-monitor";
import PriceTicker from "./gallery/live/price-ticker";
import SlidingWindow from "./gallery/live/sliding-window";
import { findItem, firstItem, itemAt, lastItem } from "../utils/arrays";

// Performance lab. Each case mounts a chart with seeded data, waits
// WARMUP_MS, then records for a fixed time while its workload runs:
// - UI thread: `useFrameCallback` frame intervals.
// - JS thread: `requestAnimationFrame` intervals.
// - Commit: lab probe, from the first render mark of a render pass to the
//   layout effect of `CommitEnd`, the chart's last child. Works in Release
//   builds. The children function runs inside `CartesianChart`'s render;
//   Skia renders its output (the marks and `CommitEnd`) in its own root,
//   synchronously, from the canvas's layout effect. So the span covers the
//   chart's render, the outer commit up to the canvas, and the marks'
//   render. Data cases mark in the case component, so the span also covers
//   `CartesianChart`'s hooks (data transform, scales, ticks). Viewport cases
//   re-render only inside the chart, so their first mark is the children
//   function, after those hooks. Passive effects are outside the span.
//   `React.Profiler` reports only in development builds and does not see
//   Skia's root, so its `actualDuration` is an extra field, not the same
//   quantity.
// - Motion: on each UI frame, the thing that moves (the window's right edge,
//   the sweep head), in data units. A smooth stream moves about the same
//   step every frame; a stream that moves only on React commits stands still
//   for frames, then jumps. `motion.ratio` is the largest step over the
//   median step (`null` when the median is 0: most frames stood still);
//   `motion.meanRatio` is the largest step over the mean step.
// - Gallery cases mount a live Gallery example as it is; it reports its
//   motion through `useMotionProbe`. They have no commit probe; in
//   development builds `profiler` counts their React commits.
// A run ends with one JSON line in the console and in `perf-results`, which
// sits above the chart so a UI tree read of the screen always includes it.
// Deep link: foobar:///perf-lab?case=line-1k&runs=5&ms=5000&auto=1

const WARMUP_MS = 1000;
const PAUSE_MS = 400;
const DEFAULT_MS = 5000;

type Workload =
  | { kind: "data"; everyMs: number; variants: number }
  | { kind: "animated"; everyMs: number; variants: number }
  | { kind: "viewport"; everyMs: number }
  | { kind: "stream"; everyMs: number }
  | { kind: "gallery"; component: React.ComponentType };

type CaseDef = {
  id: string;
  mark: "line" | "scatter" | "bar";
  points: number;
  categories?: boolean;
  labels?: boolean;
  workload: Workload;
  note: string;
};

export const PERF_CASES: CaseDef[] = [
  {
    id: "line-1k",
    mark: "line",
    points: 1000,
    workload: { kind: "data", everyMs: 250, variants: 4 },
    note: "Line, 1,000 points, new data every 250 ms",
  },
  {
    id: "line-10k",
    mark: "line",
    points: 10000,
    workload: { kind: "data", everyMs: 250, variants: 4 },
    note: "Line, 10,000 points, new data every 250 ms",
  },
  {
    id: "scatter-1k",
    mark: "scatter",
    points: 1000,
    workload: { kind: "data", everyMs: 250, variants: 4 },
    note: "Scatter, 1,000 points, new data every 250 ms",
  },
  {
    id: "bars-300",
    mark: "bar",
    points: 300,
    labels: true,
    workload: { kind: "data", everyMs: 250, variants: 4 },
    note: "300 labelled bars, new data every 250 ms",
  },
  {
    id: "bars-365cat",
    mark: "bar",
    points: 365,
    categories: true,
    workload: { kind: "viewport", everyMs: 400 },
    note: "365 category bars, viewport x [0, 6], setViewport pan loop",
  },
  {
    id: "line-anim",
    mark: "line",
    points: 31,
    workload: { kind: "animated", everyMs: 800, variants: 4 },
    note: "Line, 31 points, timing 600 ms, new data every 800 ms",
  },
  {
    id: "bars-anim",
    mark: "bar",
    points: 31,
    workload: { kind: "animated", everyMs: 800, variants: 4 },
    note: "31 bars, timing 600 ms, new data every 800 ms",
  },
  {
    id: "panzoom-1k",
    mark: "line",
    points: 1000,
    workload: { kind: "viewport", everyMs: 400 },
    note: "Line, 1,000 points, setViewport pan/zoom loop (300 ms eases)",
  },
  {
    id: "stream-500",
    mark: "line",
    points: 500,
    workload: { kind: "stream", everyMs: 50 },
    note: "Line, 500-point window, one point appended every 50 ms",
  },
  {
    id: "heart-monitor",
    mark: "line",
    points: 240,
    workload: { kind: "gallery", component: HeartMonitor },
    note: "Gallery live/heart-monitor; motion = samples swept",
  },
  {
    id: "sliding-window",
    mark: "line",
    points: 120,
    workload: { kind: "gallery", component: SlidingWindow },
    note: "Gallery live/sliding-window; motion = window right edge (ticks)",
  },
  {
    id: "price-ticker",
    mark: "line",
    points: 240,
    workload: { kind: "gallery", component: PriceTicker },
    note: "Gallery live/price-ticker; motion = newest tick",
  },
];

// Seeded PRNG (mulberry32), so every run draws the same data.
const random = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Datum = { x: number | string; y: number };

const makeSeries = (def: CaseDef, length: number, seed: number): Datum[] => {
  const next = random(seed);
  return Array.from({ length }, (_, i) => ({
    x: def.categories ? `D${i + 1}` : i,
    y: 60 + 20 * Math.sin(i / 25 + seed) + 10 * next(),
  }));
};

const makeVariants = (def: CaseDef): Datum[][] => {
  const w = def.workload;
  if (w.kind === "data" || w.kind === "animated") {
    return Array.from({ length: w.variants }, (_, v) =>
      makeSeries(def, def.points, v + 1),
    );
  }
  if (w.kind === "stream") {
    // One long series; each tick shows the next `points`-long window.
    return [makeSeries(def, def.points + 2000, 1)];
  }
  return [makeSeries(def, def.points, 1)];
};

// Viewport loop windows, as fractions of the x extent: zoom in, pan, out.
const VIEWPORT_STEPS: [number, number][] = [
  [0.0, 0.5],
  [0.25, 0.5],
  [0.5, 0.75],
  [0.6, 0.7],
  [0.3, 0.4],
  [0.1, 0.6],
  [0.0, 1.0],
];

// ---------- Measurement ----------

type Summary = {
  n: number;
  mean: number;
  p50: number;
  p95: number;
  max: number;
};

const round2 = (v: number) => Math.round(v * 100) / 100;

const summarize = (values: number[]): Summary => {
  if (values.length === 0) return { n: 0, mean: 0, p50: 0, p95: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) =>
    itemAt(sorted, Math.max(0, Math.ceil(q * sorted.length) - 1));
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    n: values.length,
    mean: round2(sum / values.length),
    p50: round2(at(0.5)),
    p95: round2(at(0.95)),
    max: round2(lastItem(sorted)),
  };
};

// Frames missed between two callbacks, against the display period. The
// period is the common refresh interval (120, 90, 60 or 30 Hz) nearest the
// 10th percentile, so a run where most frames are slow still uses the
// display's period, and one early callback does not set it.
const droppedFrames = (intervals: number[]) => {
  if (intervals.length === 0) return { period: 0, dropped: 0 };
  const sorted = [...intervals].sort((a, b) => a - b);
  const p10 = itemAt(sorted, Math.max(0, Math.ceil(0.1 * sorted.length) - 1));
  const period = [1000 / 120, 1000 / 90, 1000 / 60, 1000 / 30].reduce(
    (best, p) => (Math.abs(p - p10) < Math.abs(best - p10) ? p : best),
  );
  const dropped = intervals.reduce(
    (sum, dt) => sum + Math.max(0, Math.round(dt / period) - 1),
    0,
  );
  return { period: round2(period), dropped };
};

// Steps between UI frames of the moving thing; see "Motion" above.
type Motion = {
  n: number;
  max: number;
  median: number;
  mean: number;
  ratio: number | null;
  meanRatio: number | null;
  still: number;
};

const round3 = (v: number) => Math.round(v * 1000) / 1000;

const summarizeMotion = (samples: number[]): Motion | null => {
  if (samples.length < 2) return null;
  const steps = samples
    .slice(1)
    .map((v, i) => Math.abs(v - itemAt(samples, i)));
  const sorted = [...steps].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2
      ? itemAt(sorted, mid)
      : (itemAt(sorted, mid - 1) + itemAt(sorted, mid)) / 2;
  const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
  const max = lastItem(sorted);
  return {
    n: steps.length,
    max: round3(max),
    median: round3(median),
    mean: round3(mean),
    ratio: median > 0 ? round2(max / median) : null,
    meanRatio: mean > 0 ? round2(max / mean) : null,
    still: round2(steps.filter((step) => step === 0).length / steps.length),
  };
};

// Module-level probe: the render phase and layout effects run on the JS
// thread in one synchronous pass, so one start mark per pass is enough.
const probe: { recording: boolean; start: number; commits: number[] } = {
  recording: false,
  start: 0,
  commits: [],
};
const markRenderStart = () => {
  if (probe.start === 0) probe.start = performance.now();
};

function CommitEnd() {
  React.useLayoutEffect(() => {
    if (probe.recording && probe.start !== 0) {
      probe.commits.push(performance.now() - probe.start);
    }
    probe.start = 0;
  });
  return null;
}

export type PerfResult = {
  lab: "vnxl-perf";
  v: 1;
  /** The deep link's `t`, which names the batch; null for a button run. */
  batch: string | null;
  case: string;
  run: number;
  platform: string;
  dev: boolean;
  ms: number;
  ui: Summary & { period: number; dropped: number };
  js: Summary & { period: number; dropped: number };
  commit: Summary;
  profiler: Summary | null;
  motion: Motion | null;
};

/** A run's result before the screen stamps its batch. */
type RunResult = Omit<PerfResult, "batch">;

// ---------- One run of one case ----------

type RunProps = {
  def: CaseDef;
  run: number;
  ms: number;
  font: SkFont;
  onDone: (result: RunResult) => void;
};

/**
 * Records one run: waits WARMUP_MS, then for `ms` samples UI frames (with
 * `motion`, the moving thing), JS frames and commits, while `step` (if
 * any) drives the workload every `everyMs`.
 */
function useRecorder({
  def,
  run,
  ms,
  onDone,
  step,
}: Omit<RunProps, "font"> & { step: ((i: number) => void) | null }) {
  const recording = useSharedValue(false);
  const motion = useSharedValue(0);
  const uiFrames = useSharedValue<number[]>([]);
  const motionSamples = useSharedValue<number[]>([]);
  const profilerDurations = React.useRef<number[]>([]);

  useFrameCallback((info) => {
    "worklet";
    if (!recording.value || info.timeSincePreviousFrame == null) return;
    const dt = info.timeSincePreviousFrame;
    const at = motion.value;
    uiFrames.modify((list) => {
      "worklet";
      list.push(dt);
      return list;
    });
    motionSamples.modify((list) => {
      "worklet";
      list.push(at);
      return list;
    });
  });

  const onRender: React.ProfilerOnRenderCallback = (
    _id,
    _phase,
    actualDuration,
  ) => {
    if (probe.recording) profilerDurations.current.push(actualDuration);
  };

  // The parent passes a new `onDone` on each render, and the workload's
  // `step` closes over this render's ref; the run reads the latest ones
  // instead of restarting.
  const onDoneRef = React.useRef(onDone);
  const stepRef = React.useRef(step);
  React.useLayoutEffect(() => {
    onDoneRef.current = onDone;
    stepRef.current = step;
  });

  React.useEffect(() => {
    const work = def.workload;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let interval: ReturnType<typeof setInterval> | undefined;
    const jsFrames: number[] = [];

    const begin = () => {
      probe.commits = [];
      probe.start = 0;
      probe.recording = true;
      profilerDurations.current = [];
      uiFrames.value = [];
      motionSamples.value = [];
      recording.value = true;
      let last = performance.now();
      const frame = () => {
        if (cancelled || !probe.recording) return;
        const now = performance.now();
        jsFrames.push(now - last);
        last = now;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      if (work.kind !== "gallery") {
        let i = 0;
        stepRef.current?.(i++);
        interval = setInterval(() => stepRef.current?.(i++), work.everyMs);
      }
      timers.push(setTimeout(end, ms));
    };

    const end = () => {
      recording.value = false;
      probe.recording = false;
      if (interval) clearInterval(interval);
      const ui = uiFrames.value;
      const result: RunResult = {
        lab: "vnxl-perf",
        v: 1,
        case: def.id,
        run,
        platform: Platform.OS,
        dev: __DEV__,
        ms,
        ui: { ...summarize(ui), ...droppedFrames(ui) },
        js: { ...summarize(jsFrames), ...droppedFrames(jsFrames) },
        commit: summarize(probe.commits),
        profiler: __DEV__ ? summarize(profilerDurations.current) : null,
        motion: summarizeMotion(motionSamples.value),
      };
      if (!cancelled) onDoneRef.current(result);
    };

    timers.push(setTimeout(begin, WARMUP_MS));
    return () => {
      cancelled = true;
      probe.recording = false;
      recording.value = false;
      timers.forEach(clearTimeout);
      if (interval) clearInterval(interval);
    };
    // `def`, `ms` and `run` are fixed for a mount: the parent remounts this
    // component for each run.
  }, [def, ms, run, recording, uiFrames, motionSamples]);

  return { motion, onRender };
}

/** A Gallery example as it is, reporting its motion to the probe. */
function GalleryRun(props: RunProps) {
  const { motion, onRender } = useRecorder({ ...props, step: null });
  const work = props.def.workload;
  if (work.kind !== "gallery") return null;
  const Example = work.component;
  return (
    <React.Profiler id={props.def.id} onRender={onRender}>
      <ThemeProvider>
        <MotionProbeContext.Provider value={motion}>
          <Example />
        </MotionProbeContext.Provider>
      </ThemeProvider>
    </React.Profiler>
  );
}

function CaseRun({ def, run, ms, font, onDone }: RunProps) {
  markRenderStart();
  const [variants] = React.useState(() => makeVariants(def));
  const [tick, setTick] = React.useState(0);
  const { state: transformState } = useChartTransformState();
  const chartRef = React.useRef<CartesianChartRef>(null);

  const w = def.workload;
  let data: Datum[];
  let offset = 0;
  if (w.kind === "stream") {
    offset = tick % 2000;
    data = firstItem(variants).slice(offset, offset + def.points);
  } else if (w.kind === "data" || w.kind === "animated") {
    data = itemAt(variants, tick % variants.length);
  } else {
    data = firstItem(variants);
  }

  const step = (i: number) => {
    if (w.kind === "viewport") {
      const [a, b] = itemAt(VIEWPORT_STEPS, i % VIEWPORT_STEPS.length);
      const last = def.points - 1;
      const x: [number, number] = def.categories
        ? [(i * 10) % (last - 6), ((i * 10) % (last - 6)) + 6]
        : [a * last, b * last];
      chartRef.current?.actions.setViewport(
        { x },
        { animate: { duration: 300 } },
      );
    } else {
      setTick((t) => t + 1);
    }
  };

  const { motion, onRender } = useRecorder({ def, run, ms, onDone, step });

  // The stream's window moves one point per tick, on the commit.
  const right = offset + def.points;
  React.useLayoutEffect(() => {
    if (w.kind === "stream") motion.value = right;
  });

  const animate =
    w.kind === "animated"
      ? ({ type: "timing", duration: 600 } as const)
      : undefined;
  const isViewport = w.kind === "viewport";

  return (
    <React.Profiler id={def.id} onRender={onRender}>
      <CartesianChart
        ref={chartRef}
        data={data}
        xKey="x"
        yKeys={["y"]}
        domain={{ y: [0, 100] }}
        domainPadding={def.mark === "bar" ? { left: 10, right: 10 } : undefined}
        viewport={def.categories ? { x: [0, 6] } : undefined}
        xAxis={{ font, enableRescaling: isViewport }}
        yAxis={[{ font }]}
        transformState={isViewport ? transformState : undefined}
      >
        {({ points, chartBounds }) => {
          markRenderStart();
          return (
            <>
              {def.mark === "line" && (
                <Line
                  points={points.y}
                  color="#d62728"
                  strokeWidth={2}
                  animate={animate}
                />
              )}
              {def.mark === "scatter" && (
                <Scatter points={points.y} radius={3} color="#d62728" />
              )}
              {def.mark === "bar" && (
                <Bar
                  points={points.y}
                  chartBounds={chartBounds}
                  color="#d62728"
                  animate={animate}
                  labels={
                    def.labels
                      ? {
                          position: "top",
                          font,
                          color: "black",
                          formatLabel: (v) => String(Math.round(Number(v))),
                        }
                      : undefined
                  }
                />
              )}
              <CommitEnd />
            </>
          );
        }}
      </CartesianChart>
    </React.Profiler>
  );
}

const RunCase = (props: RunProps) =>
  props.def.workload.kind === "gallery" ? (
    <GalleryRun {...props} />
  ) : (
    <CaseRun {...props} />
  );

// ---------- Screen ----------

type Job = {
  caseId: string;
  runs: number;
  ms: number;
  index: number;
  batch: string | null;
};

// idle → running → (pause → running)* → finished. A run's chart is mounted
// only in "running"; "pause" unmounts it, so each run starts from a mount.
type LabState = {
  phase: "idle" | "running" | "pause" | "finished" | "error";
  selected: string;
  job: Job | null;
  token: number;
  results: PerfResult[];
  message: string;
};

type LabAction =
  | { type: "select"; caseId: string }
  | {
      type: "start";
      caseId: string;
      runs: number;
      ms: number;
      batch: string | null;
    }
  | { type: "runDone"; result: RunResult }
  | { type: "next" }
  | { type: "error"; message: string };

const busy = (s: LabState) => s.phase === "running" || s.phase === "pause";

const labReducer = (s: LabState, a: LabAction): LabState => {
  switch (a.type) {
    case "select":
      return busy(s) ? s : { ...s, selected: a.caseId };
    case "start":
      return {
        phase: "running",
        selected: a.caseId,
        job: {
          caseId: a.caseId,
          runs: a.runs,
          ms: a.ms,
          index: 0,
          batch: a.batch,
        },
        token: s.token + 1,
        results: [],
        message: "",
      };
    case "runDone": {
      if (s.phase !== "running" || !s.job) return s;
      const results = [...s.results, { ...a.result, batch: s.job.batch }];
      const done = s.job.index + 1 >= s.job.runs;
      return { ...s, results, phase: done ? "finished" : "pause" };
    }
    case "next":
      if (s.phase !== "pause" || !s.job) return s;
      return {
        ...s,
        phase: "running",
        job: { ...s.job, index: s.job.index + 1 },
      };
    case "error":
      return { ...s, phase: "error", job: null, message: a.message };
  }
};

const statusText = (s: LabState) => {
  if ((s.phase === "running" || s.phase === "pause") && s.job) {
    return `running ${s.job.caseId} ${s.results.length + 1}/${s.job.runs}`;
  }
  if (s.phase === "error") return `error: ${s.message}`;
  return s.phase;
};

const toInt = (value: string | undefined, fallback: number) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const formatSummary = (r: PerfResult) =>
  [
    `${r.case} run ${r.run} (${r.platform}${r.dev ? ", dev" : ""}, ${r.ms} ms)`,
    `UI p50 ${r.ui.p50} p95 ${r.ui.p95} max ${r.ui.max} dropped ${r.ui.dropped} (n ${r.ui.n})`,
    `JS p50 ${r.js.p50} p95 ${r.js.p95} max ${r.js.max} dropped ${r.js.dropped} (n ${r.js.n})`,
    `commit p50 ${r.commit.p50} p95 ${r.commit.p95} max ${r.commit.max} (n ${r.commit.n})`,
    r.profiler
      ? `profiler p50 ${r.profiler.p50} p95 ${r.profiler.p95} (n ${r.profiler.n})`
      : "profiler n/a (Release)",
    r.motion
      ? `motion ratio ${r.motion.ratio ?? "inf"} meanRatio ${r.motion.meanRatio ?? "n/a"} still ${r.motion.still} (median ${r.motion.median}, max ${r.motion.max})`
      : "motion n/a",
  ].join("\n");

export default function PerfLab() {
  const font = useFont(inter, 11);
  const params = useLocalSearchParams<{
    case?: string;
    runs?: string;
    ms?: string;
    auto?: string;
    t?: string;
  }>();
  const [state, dispatch] = React.useReducer(labReducer, {
    phase: "idle",
    selected:
      PERF_CASES.find((c) => c.id === params.case)?.id ??
      firstItem(PERF_CASES).id,
    job: null,
    token: 0,
    results: [],
    message: "",
  });

  // Deep-link autostart. `t` lets a script start the same case again, and
  // names the batch in each result, so the script can tell its batch from
  // the one the screen showed before.
  React.useEffect(() => {
    if (params.auto !== "1") return;
    const def = PERF_CASES.find((c) => c.id === params.case);
    if (!def) {
      dispatch({ type: "error", message: `unknown case ${params.case ?? ""}` });
      return;
    }
    dispatch({
      type: "start",
      caseId: def.id,
      runs: toInt(params.runs, 1),
      ms: toInt(params.ms, DEFAULT_MS),
      batch: params.t ?? null,
    });
  }, [params.auto, params.case, params.runs, params.ms, params.t]);

  React.useEffect(() => {
    if (state.phase !== "pause") return;
    const timer = setTimeout(() => dispatch({ type: "next" }), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [state.phase]);

  const onDone = (result: RunResult) => {
    console.log(JSON.stringify(result));
    dispatch({ type: "runDone", result });
  };

  const job = state.job;
  const def = findItem(
    PERF_CASES,
    (c) => c.id === (job?.caseId ?? state.selected),
  );
  const last = state.results[state.results.length - 1];
  const isBusy = busy(state);

  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text testID="perf-status" style={styles.status}>
          {statusText(state)}
        </Text>
        <Text testID="perf-results" style={styles.json}>
          {state.results.map((r) => JSON.stringify(r)).join("\n")}
        </Text>
        <View
          style={
            def.workload.kind === "gallery" ? styles.gallery : styles.chart
          }
          testID="perf-chart"
        >
          {state.phase === "running" && job && font ? (
            <RunCase
              key={`${state.token}-${job.index}`}
              def={def}
              run={job.index + 1}
              ms={job.ms}
              font={font}
              onDone={onDone}
            />
          ) : null}
        </View>
        <Text testID="perf-case-note" style={styles.note}>
          {def.note}
        </Text>
        <View style={styles.cases}>
          {PERF_CASES.map((c) => (
            <Button
              key={c.id}
              testID={`perf-case-${c.id}`}
              title={c.id === state.selected ? `[${c.id}]` : c.id}
              style={styles.caseButton}
              disabled={isBusy}
              onPress={() => dispatch({ type: "select", caseId: c.id })}
            />
          ))}
        </View>
        <View style={styles.row}>
          {[1, 5].map((runs) => (
            <Button
              key={runs}
              testID={`perf-run-${runs}`}
              title={`Run ${runs}`}
              style={styles.flex}
              disabled={isBusy}
              onPress={() =>
                dispatch({
                  type: "start",
                  caseId: state.selected,
                  runs,
                  ms: DEFAULT_MS,
                  batch: null,
                })
              }
            />
          ))}
        </View>
        <Text testID="perf-readout" style={styles.readout}>
          {last ? formatSummary(last) : "No run yet"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "white" },
  content: { padding: 12, gap: 8 },
  chart: { height: 260 },
  gallery: { height: 560 },
  status: { fontSize: 13, fontWeight: "600", color: "black" },
  note: { fontSize: 11, color: "#444" },
  cases: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  caseButton: { paddingHorizontal: 8, paddingVertical: 6 },
  row: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  readout: {
    fontSize: 11,
    color: "black",
    fontFamily: Platform.select({ ios: "Courier", default: "monospace" }),
  },
  json: { fontSize: 8, color: "#333" },
});
