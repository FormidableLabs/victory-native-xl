import {
  curveBasis,
  curveBumpX,
  curveBumpY,
  curveCardinal,
  curveCatmullRom,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore,
  type CurveFactory,
} from "d3-shape";
import type { CurveType } from "../../src/cartesian/utils/marks/curves";

/**
 * The d3-shape curve each curve type is a port of. d3-shape is only a
 * development dependency: it is the reference the ports are tested against.
 */
export const D3_CURVES: Record<CurveType, CurveFactory> = {
  linear: curveLinear,
  natural: curveNatural,
  bumpX: curveBumpX,
  bumpY: curveBumpY,
  cardinal: curveCardinal,
  cardinal50: curveCardinal.tension(0.5),
  catmullRom: curveCatmullRom,
  catmullRom0: curveCatmullRom.alpha(0),
  catmullRom100: curveCatmullRom.alpha(1),
  monotoneX: curveMonotoneX,
  step: curveStep,
  stepAfter: curveStepAfter,
  stepBefore: curveStepBefore,
  basis: curveBasis,
};

const isCurveType = (key: string): key is CurveType => key in D3_CURVES;

export const CURVE_TYPES = Object.keys(D3_CURVES).filter(isCurveType);

/**
 * The calls d3-shape's monotoneX makes on its context, typed by what it
 * calls.
 */
type CurveContext = {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(
    cpx1: number,
    cpy1: number,
    cpx2: number,
    cpy2: number,
    x: number,
    y: number,
  ): void;
  closePath(): void;
};

/** The path d3 types a curve's context as, besides a canvas context. */
type D3Path = Exclude<Parameters<CurveFactory>[0], CanvasRenderingContext2D>;

type CubicCommand = [
  "bezierCurveTo",
  number,
  number,
  number,
  number,
  number,
  number,
];

/** One CurveContext call: the method's name, then its arguments. */
type Command =
  | ["moveTo", number, number]
  | ["lineTo", number, number]
  | CubicCommand
  | ["closePath"];

/** The point a command moves the pen to. closePath has none. */
const endOf = (command: Command | undefined): [number, number] | undefined => {
  if (command === undefined || command[0] === "closePath") return undefined;
  if (command[0] === "bezierCurveTo") return [command[5], command[6]];
  return [command[1], command[2]];
};

const send = (context: CurveContext, command: Command) => {
  switch (command[0]) {
    case "moveTo":
      context.moveTo(command[1], command[2]);
      break;
    case "lineTo":
      context.lineTo(command[1], command[2]);
      break;
    case "bezierCurveTo":
      context.bezierCurveTo(
        command[1],
        command[2],
        command[3],
        command[4],
        command[5],
        command[6],
      );
      break;
    case "closePath":
      context.closePath();
  }
};

/** A path method monotoneX does not call. */
const unused = (name: string) => () => {
  throw new Error(`monotoneX does not call ${name}`);
};

/**
 * d3-shape's monotoneX with the one change the port makes (#511): n points
 * give the commands d3 gives for n distinct points.
 *
 * - A zero-length segment for each repeated point, drawn right after the
 *   segment that ends at the point, where d3 skips the repeat.
 * - Repeats of the first point instead split the first segment into equal
 *   pieces of its parameter, when the line has another distinct point.
 * - Two points (a point and its repeat too) are M L, and a line of more
 *   points is not closed, where d3 draws M Z for a lone distinct point.
 * - A line d3 draws between the only two distinct points of three or more
 *   is a straight cubic, with its control points at a third and two thirds
 *   of the way.
 */
export const curveMonotoneXKeepRepeats: CurveFactory = (d3Context) => {
  const context: CurveContext = d3Context;
  type AcceptedPoint = { x: number; y: number; repeats: number };
  // Points d3 accepted on the current line, and how many of them already
  // have their segment drawn. d3 draws each point's segment in order, but
  // only once the next point arrives, so a point's repeats are known by then.
  let points: AcceptedPoint[] = [];
  let drawn = 0;
  // Every point of the current line, repeats included.
  let total = 0;
  // The current line's commands, sent to the context at its end.
  let buffer: Command[] = [];
  // Whether the line is an area's top or bottom; an area's bottom is closed.
  let inArea = false;

  const drawRepeats = ({ x, y }: AcceptedPoint, count: number) => {
    for (let i = 0; i < count; i++)
      buffer.push(["bezierCurveTo", x, y, x, y, x, y]);
  };
  const afterSegment = () => {
    const point = points[drawn++];
    if (point?.repeats) drawRepeats(point, point.repeats);
  };

  const forward: D3Path = {
    moveTo(x: number, y: number) {
      buffer.push(["moveTo", x, y]);
      afterSegment();
    },
    lineTo(x: number, y: number) {
      buffer.push(["lineTo", x, y]);
      afterSegment();
    },
    bezierCurveTo(...args: [number, number, number, number, number, number]) {
      buffer.push(["bezierCurveTo", ...args]);
      afterSegment();
    },
    closePath() {
      buffer.push(["closePath"]);
    },
    quadraticCurveTo: unused("quadraticCurveTo"),
    arcTo: unused("arcTo"),
    arc: unused("arc"),
    rect: unused("rect"),
  };
  const inner = curveMonotoneX(forward);

  const flush = () => {
    const out: Command[] = [];
    buffer.forEach((command, index) => {
      if (command[0] === "closePath" && !inArea && total > 1) return;
      // closePath ends the buffer, so the last command out has an end.
      const previous = endOf(out[out.length - 1]);
      if (
        index > 0 &&
        previous &&
        total === 2 &&
        command[0] === "bezierCurveTo"
      ) {
        out.push(["lineTo", command[5], command[6]]);
        return;
      }
      if (index > 0 && previous && total > 2 && command[0] === "lineTo") {
        const [x0, y0] = previous;
        const [, x1, y1] = command;
        const dx = (x1 - x0) / 3;
        const dy = (y1 - y0) / 3;
        out.push(["bezierCurveTo", x0 + dx, y0 + dy, x1 - dx, y1 - dy, x1, y1]);
        return;
      }
      out.push(command);
    });
    // Repeats of the first point split the first segment into equal pieces
    // of its parameter, so the path does not start with a zero-length one.
    const [sx, sy] = endOf(out[0]) ?? [];
    let lead = 0;
    while (
      out[lead + 1]?.[0] === "bezierCurveTo" &&
      out[lead + 1]!.slice(1).every((v, i) => v === (i % 2 ? sy : sx))
    ) {
      lead++;
    }
    const segment = out[lead + 1];
    if (lead > 0 && segment?.[0] === "bezierCurveTo") {
      out.splice(1, lead + 1, ...splitCubic(sx!, sy!, segment, lead + 1));
    }
    for (const command of out) send(context, command);
    buffer = [];
  };

  return {
    areaStart() {
      inArea = true;
      inner.areaStart();
    },
    areaEnd() {
      inArea = false;
      inner.areaEnd();
    },
    lineStart() {
      points = [];
      drawn = 0;
      total = 0;
      buffer = [];
      inner.lineStart();
    },
    lineEnd() {
      inner.lineEnd();
      flush();
    },
    point(x: number, y: number) {
      x = +x;
      y = +y;
      total++;
      const last = points[points.length - 1];
      if (last && x === last.x && y === last.y) {
        // A line's first point is drawn as soon as it arrives, so its
        // repeats are drawn immediately too.
        if (points.length <= drawn) drawRepeats(last, 1);
        else last.repeats++;
        return;
      }
      points.push({ x, y, repeats: 0 });
      inner.point(x, y);
    },
  };
};

/**
 * The cubic `segment` from (x0, y0) as `pieces` cubics at equal steps of its
 * parameter: de Casteljau splits the first of k equal pieces off what is left.
 */
const splitCubic = (
  x0: number,
  y0: number,
  segment: CubicCommand,
  pieces: number,
): Command[] => {
  let [ax, ay] = [x0, y0];
  let [, bx, by, cx, cy] = segment;
  const [dx, dy] = [segment[5], segment[6]];
  const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
  const out: Command[] = [];
  for (let k = pieces; k > 1; k--) {
    const t = 1 / k;
    const [abx, aby] = [lerp(ax, bx, t), lerp(ay, by, t)];
    const [bcx, bcy] = [lerp(bx, cx, t), lerp(by, cy, t)];
    const [cdx, cdy] = [lerp(cx, dx, t), lerp(cy, dy, t)];
    const [abcx, abcy] = [lerp(abx, bcx, t), lerp(aby, bcy, t)];
    const [bcdx, bcdy] = [lerp(bcx, cdx, t), lerp(bcy, cdy, t)];
    [ax, ay] = [lerp(abcx, bcdx, t), lerp(abcy, bcdy, t)];
    out.push(["bezierCurveTo", abx, aby, abcx, abcy, ax, ay]);
    [bx, by, cx, cy] = [bcdx, bcdy, cdx, cdy];
  }
  out.push(["bezierCurveTo", bx, by, cx, cy, dx, dy]);
  return out;
};

/**
 * The output each port must match exactly: d3-shape's, except monotoneX,
 * which keeps repeated points.
 */
export const REFERENCE_CURVES: Record<CurveType, CurveFactory> = {
  ...D3_CURVES,
  monotoneX: curveMonotoneXKeepRepeats,
};
