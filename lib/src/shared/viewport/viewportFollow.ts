import type { ViewportSpan } from "./viewportMath";

/**
 * What follow mode needs from the chart, in data units of x. The chart's x
 * base while it follows is `[anchor - span, anchor]`, so a data commit
 * never changes it.
 */
export type ViewportFollowData = {
  /** The newest x in the data. */
  newest: number;
  /** Where the view's right edge aims: the newest x minus the delay. */
  target: number;
  /** The x at the base's right end. */
  anchor: number;
  /** Base-plot fractions per unit of x (> 0). */
  perX: number;
  /** Where `anchor` is drawn in the base plot, as a fraction of its width. */
  anchorAt: number;
};

/** How the view's right edge moves while it follows. */
export type ViewportFollowMotion = {
  /** The x drawn where the base draws `anchor`: the view's right data edge. */
  right: number;
  /** The newest x the step is measured from. */
  newest: number;
  /**
   * Units of x per arrival, and ms between arrivals, each averaged on its
   * own (their ratio is the rate: an average of ratios runs high after a
   * late sample); 0 until measured.
   */
  step: number;
  gap: number;
  /** Ms of frames since the last arrival. */
  since: number;
  /** After a stall: the next arrival sets the step and the gap anew. */
  fresh: boolean;
};

/**
 * An ease onto the live edge after a resume: the right edge from `from` and
 * the window's width from `fromWidth` to `toWidth`, over `duration` ms.
 */
export type ViewportFollowJoin = {
  from: number;
  fromWidth: number;
  toWidth: number;
  t: number;
  duration: number;
};

/** How many measured steps the right edge runs behind the target. */
const LAG_STEPS = 1;
/** How strongly the speed corrects a lag off LAG_STEPS, per step of lag. */
const GAIN = 0.15;
/** The fastest the right edge moves, as a multiple of the data rate. */
const MAX_SPEED = 2;
/** How much of each new measurement the step and the gap take. */
const SMOOTHING = 0.25;
/** An arrival this many expected gaps late is a stall, not a rate. */
const STALL_GAPS = 4;
/**
 * Behind its place by more than this share of the window, the edge eases
 * there (a join) instead of speeding up.
 */
const CATCH_UP = 0.25;

/** The resume ease, in ms. */
export const FOLLOW_JOIN_DURATION = 300;

export const isViewportFollowData = (data: ViewportFollowData) => {
  "worklet";
  return (
    Number.isFinite(data.newest) &&
    Number.isFinite(data.target) &&
    Number.isFinite(data.anchor) &&
    Number.isFinite(data.anchorAt) &&
    Number.isFinite(data.perX) &&
    data.perX > 0
  );
};

/**
 * The window's x span, in base-plot fractions, that draws `right` where the
 * base draws `anchor`, `width` wide. A zoom keeps that point in place.
 */
export const followWindowX = (
  data: ViewportFollowData,
  right: number,
  width: number,
): ViewportSpan => {
  "worklet";
  const x0 = data.perX * (right - data.anchor) + data.anchorAt * (1 - width);
  return [x0, x0 + width];
};

/** The right edge that a window's x span shows (followWindowX's inverse). */
export const followRight = (
  data: ViewportFollowData,
  windowX: ViewportSpan,
): number => {
  "worklet";
  const width = windowX[1] - windowX[0];
  return data.anchor + (windowX[0] - data.anchorAt * (1 - width)) / data.perX;
};

/** Where the right edge runs on average: a measured step behind the target. */
export const followAim = (
  motion: ViewportFollowMotion,
  data: ViewportFollowData,
) => {
  "worklet";
  return Math.min(data.newest, data.target - LAG_STEPS * motion.step);
};

const easeOutCubic = (t: number) => {
  "worklet";
  return 1 - (1 - t) ** 3;
};

/**
 * The motion when `data` arrives. A new newest x measures the step and the
 * gap. A newest x that goes back measures nothing. One in the same frame as
 * the last waits: the next arrival measures both. One after a stall keeps
 * the rate, and the next arrival sets it anew, so a stream that slows down
 * is measured again.
 */
export const followArrival = (
  motion: ViewportFollowMotion,
  data: ViewportFollowData,
): ViewportFollowMotion => {
  "worklet";
  if (data.newest === motion.newest) return motion;
  const dx = data.newest - motion.newest;
  if (!(dx > 0) || motion.since < 0) {
    return { ...motion, newest: data.newest, since: 0 };
  }
  if (motion.since === 0) return motion;
  const stalled =
    !motion.fresh && motion.gap > 0 && motion.since > STALL_GAPS * motion.gap;
  if (stalled) {
    return { ...motion, newest: data.newest, since: 0, fresh: true };
  }
  const anew = motion.fresh || !(motion.step > 0);
  return {
    ...motion,
    newest: data.newest,
    since: 0,
    fresh: false,
    step: anew ? dx : motion.step + SMOOTHING * (dx - motion.step),
    gap:
      anew || !(motion.gap > 0)
        ? motion.since
        : motion.gap + SMOOTHING * (motion.since - motion.gap),
  };
};

/**
 * One frame of `dt` ms. The right edge moves at the measured rate, a little
 * faster or slower so that it runs a step behind the target on average, and
 * never past the newest x. Until a rate is measured it stands still, unless
 * it is more than a quarter of the window behind. A join eases it onto that
 * average place instead; one that ends hands over to the rate.
 */
export const stepFollowMotion = (
  motion: ViewportFollowMotion,
  join: ViewportFollowJoin | null,
  data: ViewportFollowData,
  dt: number,
  /** The window's width on screen, in base-plot fractions. */
  width: number,
): { motion: ViewportFollowMotion; join: ViewportFollowJoin | null } => {
  "worklet";
  const elapsed = Math.max(0, dt);
  // Below 0, `since` waits for an arrival to start counting.
  const since = motion.since < 0 ? motion.since : motion.since + elapsed;
  const aim = followAim(motion, data);
  // Far behind (a gap in the data, measured or not), or past the newest x
  // (x went back): ease there, as a resume does.
  const measured = motion.gap > 0 && motion.step > 0;
  if (
    join === null &&
    (aim - motion.right > (CATCH_UP * width) / data.perX ||
      data.newest < motion.right)
  ) {
    join = {
      from: motion.right,
      fromWidth: width,
      toWidth: width,
      t: 0,
      duration: FOLLOW_JOIN_DURATION,
    };
  }
  if (join !== null) {
    const t = join.t + elapsed;
    if (!(t < join.duration)) {
      return { motion: { ...motion, since, right: aim }, join: null };
    }
    const f = easeOutCubic(t / join.duration);
    return {
      motion: { ...motion, since, right: join.from + (aim - join.from) * f },
      join: { ...join, t },
    };
  }
  if (!measured) return { motion: { ...motion, since }, join };
  const rate = motion.step / motion.gap;
  const lag = aim - motion.right;
  const speed = Math.min(
    MAX_SPEED,
    Math.max(0, 1 + (GAIN * lag) / motion.step),
  );
  const right = Math.min(data.newest, motion.right + rate * speed * elapsed);
  return {
    motion: { ...motion, since, right: Math.max(motion.right, right) },
    join,
  };
};

/** The width of a join at `join.t`. */
export const followJoinWidth = (join: ViewportFollowJoin) => {
  "worklet";
  const f =
    join.duration > 0 ? easeOutCubic(Math.min(1, join.t / join.duration)) : 1;
  return join.fromWidth + (join.toWidth - join.fromWidth) * f;
};
