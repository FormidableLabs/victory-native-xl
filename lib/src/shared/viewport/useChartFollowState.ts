import * as React from "react";
import {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import {
  type ChartTransformState,
  useChartTransformState,
} from "./useChartTransformState";

export type ChartFollowConfig = {
  /**
   * The span of x the view shows, in data units of x (milliseconds for
   * dates).
   */
  span: number;
  /**
   * How far behind the newest x the view's right edge runs, in data units
   * of x. Default 0. The edge also runs about one sample behind that, so a
   * new point scrolls in instead of popping in. Raise it when samples
   * arrive late or unevenly.
   */
  delay?: number;
};

/**
 * Follow mode on a transformState. Only useChartFollowState builds one that
 * the chart uses: a `follow` built by hand is ignored.
 */
export type ChartFollow = {
  /** The span of x the view shows, in data units of x. */
  readonly span: number;
  /** How far behind the newest x the view's right edge runs. */
  readonly delay: number;
  /**
   * True while follow mode is on. The chart sets it to false on the UI
   * thread when a pan, a pinch, a `setViewport` with x or a write to
   * `matrix` moves the view, and to true on `resetViewport`. Set it from a
   * worklet to pause or resume.
   */
  readonly following: SharedValue<boolean>;
};

/**
 * The follow state that useChartFollowState builds: also the x the charts on
 * it use as their base's right end, the same for every chart.
 */
export type ChartFollowInternal = ChartFollow & {
  readonly anchor: number | null;
  readonly claimAnchor: (anchor: number) => void;
};

export const isChartFollowInternal = (
  follow: ChartFollow,
): follow is ChartFollowInternal =>
  "claimAnchor" in follow && typeof follow.claimAnchor === "function";

/**
 * A transformState whose view follows a series as it grows: each frame, on
 * the UI thread, the view moves so that its right edge runs `delay` behind
 * the newest x, and shows `span` of x. New data never moves the view, so the
 * chart never jumps when a sample arrives. A pan or a pinch pauses follow
 * mode. `resume` eases back to the live edge at the current zoom;
 * `resetViewport` goes back there at the width of `span`. Works on a
 * vertical chart with a numeric x on a linear scale, or a date or numeric x
 * on a time or utc scale; other charts ignore it.
 *
 * Pass `state` to the chart's `transformState`. `isFollowing` is React
 * state, for a "Back to live" button; it changes only when follow mode
 * pauses or resumes.
 */
export const useChartFollowState = (
  config: ChartFollowConfig,
): {
  state: ChartTransformState & { readonly follow: ChartFollow };
  isFollowing: boolean;
  pause: () => void;
  resume: () => void;
} => {
  const { state: base } = useChartTransformState();
  const following = useSharedValue(true);
  const [isFollowing, setIsFollowing] = React.useState(true);
  // The first chart with data sets it; it never changes after that, so new
  // data never rescales x.
  const [anchor, setAnchor] = React.useState<number | null>(null);
  const claimAnchor = React.useCallback((value: number) => {
    setAnchor((current) => current ?? value);
  }, []);

  useAnimatedReaction(
    () => following.get(),
    (value, previous) => {
      if (previous !== null && value !== previous) {
        runOnJS(setIsFollowing)(value);
      }
    },
  );

  const { span } = config;
  const delay =
    config.delay !== undefined &&
    config.delay > 0 &&
    Number.isFinite(config.delay)
      ? config.delay
      : 0;
  const follow = React.useMemo<ChartFollowInternal>(
    () => ({ span, delay, following, anchor, claimAnchor }),
    [span, delay, following, anchor, claimAnchor],
  );
  const state = React.useMemo(() => ({ ...base, follow }), [base, follow]);
  const pause = React.useCallback(() => following.set(false), [following]);
  const resume = React.useCallback(() => following.set(true), [following]);

  return { state, isFollowing, pause, resume };
};
