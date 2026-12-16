import { describe, expect, it } from "vitest";
import rawFixture from "../../../test/fixtures/viewport-sequences.json";
import {
  checkModelInvariants,
  checkViewportExpect,
  createRandom,
  createSteppedChart,
  createViewportOutputs,
  DEFAULT_SETTINGS,
  generateSettlingSteps,
  generateViewportSteps,
  getLayout,
  parseViewportEvent,
  parseViewportFixture,
  runViewportStep,
  settingsEvent,
  settingsOf,
  startViewportRun,
  stepViewportRun,
  type ViewportSequence,
  type ViewportSettings,
  type ViewportStep,
} from "../../../test/viewport/viewportHarness";

const file = parseViewportFixture(rawFixture);
const sequenceIds = file.sequences.map((sequence) => sequence.id);

const runScripted = (sequence: ViewportSequence) => {
  const run = startViewportRun(
    getLayout(file, sequence.layout, `sequence ${sequence.id}`),
    sequence.config ? settingsOf(sequence.config) : undefined,
  );

  (sequence.events ?? []).forEach((raw, index) => {
    const where = `${sequence.id} event ${index} ${JSON.stringify(raw)}`;
    stepViewportRun(
      run,
      parseViewportEvent(raw, where, sequence.config),
      where,
    );
  });

  checkViewportExpect(run, sequence.expect, sequence.id);
};

/**
 * Two charts on one transformState: events go to the mover, an external
 * SET_MATRIX is a write to the shared matrix that both see, and after each
 * the other chart runs its reaction.
 */
const runShared = (sequence: ViewportSequence) => {
  const layout = getLayout(file, sequence.layout, `sequence ${sequence.id}`);
  const settings = settingsOf(sequence.config);
  const outputs = createViewportOutputs();
  const mover = createSteppedChart(layout, { outputs });
  const other = createSteppedChart(layout, { outputs });
  for (const chart of [mover, other]) {
    runViewportStep(chart);
    runViewportStep(chart, settingsEvent(settings));
  }

  const check = (where: string) => {
    checkModelInvariants(mover.model, settings, `${where} mover`);
    checkModelInvariants(other.model, settings, `${where} other`);
  };

  (sequence.events ?? []).forEach((raw, index) => {
    const where = `${sequence.id} event ${index} ${JSON.stringify(raw)}`;
    const step = parseViewportEvent(raw, where, sequence.config);
    for (let i = 0; i < (step.repeat ?? 1); i++) {
      if (step.event.type === "SET_MATRIX") {
        const { kx, ky, tx, ty } = step.event;
        outputs.matrix.value = [
          kx,
          0,
          0,
          tx,
          0,
          ky,
          0,
          ty,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          1,
        ];
        runViewportStep(mover);
      } else {
        runViewportStep(mover, step.event);
      }
      runViewportStep(other);
      check(where);
    }
  });

  checkViewportExpect(
    { model: mover.model, outputs },
    sequence.expect,
    sequence.id,
    other.model,
  );
};

/** Every combination of a random row's settle options, or the defaults alone. */
const settingsCombinations = (
  random: NonNullable<ViewportSequence["random"]>,
): (ViewportSettings | undefined)[] => {
  if (!random.momentum && !random.overscroll && !random.snap) {
    return [undefined];
  }
  // A lattice of eighths covers every window the stream can reach.
  const lattice = Array.from({ length: 161 }, (_, i) => -10 + i / 8);
  const result: ViewportSettings[] = [];
  for (const momentum of random.momentum ?? [false]) {
    for (const overscroll of random.overscroll ?? ["clamp" as const]) {
      for (const snap of random.snap ?? [false]) {
        result.push({
          momentum: { ...DEFAULT_SETTINGS.momentum, enabled: momentum },
          snap: snap ? { x: lattice, y: lattice } : { x: null, y: null },
          overscroll,
        });
      }
    }
  }
  return result;
};

const settingsLabel = (settings: ViewportSettings | undefined) =>
  settings
    ? `momentum ${settings.momentum.enabled}, overscroll ${settings.overscroll}, snap ${settings.snap.x !== null}`
    : "default settings";

const runRandom = (
  sequence: ViewportSequence,
  settings: ViewportSettings | undefined,
) => {
  const options = sequence.random!;
  const layouts = options.layouts.map((name) =>
    getLayout(file, name, `sequence ${sequence.id}`),
  );
  const generate = settings ? generateSettlingSteps : generateViewportSteps;
  const steps: ViewportStep[] = generate({
    random: createRandom(options.seed),
    steps: options.steps,
    layouts,
    withConstraints: options.withConstraints,
  });
  const run = startViewportRun(layouts[0]!, settings);

  const counts: Record<string, number> = {};
  const phases = { idle: 0, gesturing: 0, settling: 0 };
  steps.forEach((step, index) => {
    stepViewportRun(
      run,
      step,
      `${sequence.id} step ${index} ${JSON.stringify(step.event)}`,
    );
    counts[step.event.type] = (counts[step.event.type] ?? 0) + 1;
    phases[run.model.phase] += 1;
  });

  return { counts, phases };
};

const CORE_EVENTS = [
  "LAYOUT",
  "CONSTRAINTS",
  "PAN_START",
  "PAN_CHANGE",
  "PAN_END",
  "PINCH_START",
  "PINCH_CHANGE",
  "PINCH_END",
  "CANCEL",
  "SET_WINDOW",
  "SET_MATRIX",
  "RESET",
];

const SETTLE_EVENTS = ["SETTLE_FRAME", "SETTLE_END", "INTERRUPT", "UNMOUNT"];

describe("viewport-sequences.json", () => {
  it("parses, with unique sequence ids", () => {
    expect(new Set(sequenceIds).size).toBe(sequenceIds.length);
  });

  it("rejects unknown events, layouts, and fixture keys", () => {
    expect(() => parseViewportEvent(["WIGGLE"], "test")).toThrow(
      /unknown event "WIGGLE"/,
    );
    expect(() => parseViewportEvent(["PAN_CHANGE", 1], "test")).toThrow(
      /takes 2 arguments/,
    );
    expect(() => parseViewportEvent(["SET_WINDOW", 0, 1, 0], "test")).toThrow(
      /takes 4 or 5 arguments/,
    );
    expect(() => parseViewportEvent(["SETTLE_FRAME", 16, 0], "test")).toThrow(
      /repeat is a positive integer/,
    );
    expect(() => parseViewportEvent(["RESET", -1], "test")).toThrow(
      /never negative/,
    );
    expect(() =>
      parseViewportEvent(
        [
          "CONSTRAINTS",
          {
            x: { bounds: null, minSpan: 0, maxSpan: null, snap: 1 },
            y: { bounds: null, minSpan: 0, maxSpan: null },
          },
        ],
        "test",
      ),
    ).toThrow(/unknown key "snap"/);
    expect(() => getLayout(file, "nope", "test")).toThrow(
      /unknown layout "nope"/,
    );
    expect(() =>
      parseViewportFixture({
        ...file,
        sequences: [{ ...file.sequences[0], extra: 1 }],
      }),
    ).toThrow(/unknown key "extra"/);
    expect(() =>
      parseViewportFixture({
        ...file,
        sequences: [
          {
            ...file.sequences[0],
            expect: { ...file.sequences[0]!.expect, zoom: 1 },
          },
        ],
      }),
    ).toThrow(/unknown key "zoom"/);
    expect(() =>
      parseViewportFixture({
        ...file,
        sequences: [
          { ...file.sequences[0], config: { rotateDimensions: ["x"] } },
        ],
      }),
    ).toThrow(/unknown key "rotateDimensions"/);
    expect(() =>
      parseViewportFixture({
        ...file,
        sequences: [{ ...file.sequences[0], config: { overscroll: "bounce" } }],
      }),
    ).toThrow(/unknown overscroll "bounce"/);
    expect(() =>
      parseViewportFixture({
        ...file,
        sequences: [{ ...file.sequences[0], config: { snap: { x: [1, 0] } } }],
      }),
    ).toThrow(/sorted list/);
    expect(() =>
      parseViewportFixture({
        ...file,
        layouts: { ...file.layouts, odd: { left: 0, right: 1 } },
      }),
    ).toThrow(/unknown key "right"/);
  });

  for (const sequence of file.sequences) {
    const title = `${sequence.id}: ${sequence.name}`;

    // Every event must be known.
    sequence.events?.forEach((raw, index) =>
      parseViewportEvent(raw, `${sequence.id} event ${index}`, sequence.config),
    );

    if (sequence.random) {
      // One test per settings combination, so a failure names it.
      describe(title, () => {
        for (const settings of settingsCombinations(sequence.random!)) {
          it(settingsLabel(settings), () => {
            const { counts, phases } = runRandom(sequence, settings);
            // The stream exercises every event and every phase it can reach.
            for (const type of settings
              ? [...CORE_EVENTS, ...SETTLE_EVENTS]
              : CORE_EVENTS) {
              expect(counts[type], type).toBeGreaterThan(0);
            }
            // An adopted write settles, so every stream settles.
            expect(phases.gesturing).toBeGreaterThan(0);
            expect(phases.idle).toBeGreaterThan(0);
            expect(phases.settling).toBeGreaterThan(0);
          });
        }
      });
      continue;
    }

    it(title, () =>
      sequence.config?.shared ? runShared(sequence) : runScripted(sequence),
    );
  }
});
