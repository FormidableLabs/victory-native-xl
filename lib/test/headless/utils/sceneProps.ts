import type { Matrix4, SkPath } from "react-native-skia";

// Scene graph props are untyped (`Record<string, unknown>`). These readers
// check a prop's type and throw when it is not what the test expects.

/** A point prop, as `vec()` makes it. */
type ScenePoint = { x: number; y: number };

export const sceneNumber = (value: unknown): number => {
  if (typeof value === "number") return value;
  throw new Error(`Expected a number prop, got ${String(value)}.`);
};

export const sceneOptionalNumber = (value: unknown): number | undefined =>
  value === undefined ? undefined : sceneNumber(value);

export const sceneString = (value: unknown): string => {
  if (typeof value === "string") return value;
  throw new Error(`Expected a string prop, got ${String(value)}.`);
};

/** A point prop: its `x` and `y`. */
export const scenePoint = (value: unknown): ScenePoint => {
  if (
    typeof value === "object" &&
    value !== null &&
    "x" in value &&
    "y" in value &&
    typeof value.x === "number" &&
    typeof value.y === "number"
  ) {
    return { x: value.x, y: value.y };
  }
  throw new Error(`Expected a point prop, got ${String(value)}.`);
};

const isPath = (value: unknown): value is SkPath =>
  typeof value === "object" &&
  value !== null &&
  "toSVGString" in value &&
  typeof value.toSVGString === "function" &&
  "computeTightBounds" in value &&
  typeof value.computeTightBounds === "function";

/** A path prop: a Skia path. */
export const scenePath = (value: unknown): SkPath => {
  if (isPath(value)) return value;
  throw new Error(`Expected a path prop, got ${String(value)}.`);
};

/**
 * A transform prop's steps, each with its numeric entries, as
 * `{ translateX: 10 }`. An unset transform has no steps.
 */
export const sceneTransform = (value: unknown): Record<string, number>[] => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Expected a transform prop, got ${String(value)}.`);
  }
  const steps: unknown[] = value;
  return steps.map((step) => {
    if (typeof step !== "object" || step === null) {
      throw new Error(`Expected a transform step, got ${String(step)}.`);
    }
    const entries: [string, unknown][] = Object.entries(step);
    const numbers: Record<string, number> = {};
    for (const [key, entry] of entries) numbers[key] = sceneNumber(entry);
    return numbers;
  });
};

const isMatrix4 = (value: unknown): value is Matrix4 =>
  Array.isArray(value) &&
  value.length === 16 &&
  value.every((entry) => typeof entry === "number");

/** A matrix prop: 16 numbers. An unset matrix is `undefined`. */
export const sceneOptionalMatrix = (value: unknown): Matrix4 | undefined => {
  if (value === undefined || value === null) return undefined;
  if (isMatrix4(value)) return value;
  throw new Error(`Expected a matrix prop, got ${String(value)}.`);
};
