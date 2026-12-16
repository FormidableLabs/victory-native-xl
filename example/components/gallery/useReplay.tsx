import * as React from "react";

/**
 * Plays the animation from the "before" data on mount and again on each
 * `replay()`.
 *
 * Render the "before" data while `ready` is false, put `probe(i)` in the
 * children of chart `i` (0 to `charts - 1`), and give every mark with
 * `animate` that stays mounted on the "before" data the key `run`.
 *
 * - Marks do not animate on mount, and an animation that is interrupted
 *   goes on from the path on screen. So each run remounts the marks
 *   (`key={run}`) at rest on the "before" data.
 * - A chart draws its children in a separate Skia renderer, which can
 *   merge two quick updates into one. The probe renders in that renderer
 *   and makes `ready` true only after that renderer has rendered the
 *   "before" data. A chart renders no children until it has a size.
 */
export function useReplay(enabled = true, charts = 1) {
  const [run, setRun] = React.useState(0);
  const [shown, setShown] = React.useState<readonly number[]>([]);

  return {
    ready: Array.from({ length: charts }, (_, chart) => shown[chart]).every(
      (shownRun) => shownRun === run,
    ),
    run,
    replay: () => setRun((current) => current + 1),
    probe: (chart = 0) => (
      <ShownProbe
        chart={chart}
        run={run}
        enabled={enabled}
        setShown={setShown}
      />
    ),
  };
}

function ShownProbe({
  chart,
  run,
  enabled,
  setShown,
}: {
  chart: number;
  run: number;
  enabled: boolean;
  setShown: React.Dispatch<React.SetStateAction<readonly number[]>>;
}) {
  React.useEffect(() => {
    if (!enabled) return;
    setShown((current) => {
      if (current[chart] === run) return current;
      const next = [...current];
      next[chart] = run;
      return next;
    });
  }, [chart, run, enabled, setShown]);
  return null;
}
