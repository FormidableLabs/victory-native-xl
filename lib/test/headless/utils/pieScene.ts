import type { ReactElement } from "react";
import { mountHeadless } from "./mountHeadless";
import { scenePath } from "./sceneProps";
import type { SceneNode } from "./skiaInternals";

/** One drawn path, in draw order. */
export type DrawnPath = {
  color: string;
  style: string;
  strokeWidth?: number;
  svg: string;
};

// Animated paths carry shared values (the stubbed `{ value }`) for every
// prop; read through them.
const read = (value: unknown): unknown =>
  value !== null &&
  typeof value === "object" &&
  "value" in value &&
  !("toSVGString" in value)
    ? value.value
    : value;

const walk = (node: SceneNode, out: DrawnPath[]) => {
  if (node.type === "skPath") {
    const props = node.props ?? {};
    const path = scenePath(read(props.path));
    const strokeWidth = read(props.strokeWidth);
    out.push({
      color: String(read(props.color)),
      style: String(read(props.style) ?? "fill"),
      ...(typeof strokeWidth === "number" ? { strokeWidth } : {}),
      svg: path.toSVGString(),
    });
  }
  for (const child of node.children ?? []) walk(child, out);
};

/** A mounted pie scene that can re-render with new elements. */
export const mountPieScene = async (element: ReactElement) => {
  const mounted = await mountHeadless(element);
  return {
    paths: () => {
      const out: DrawnPath[] = [];
      walk(mounted.scene(), out);
      return out;
    },
    rerender: mounted.rerender,
    unmount: mounted.unmount,
  };
};

/** Mount, record every drawn path in draw order, and unmount. */
export const recordPiePaths = async (element: ReactElement) => {
  const scene = await mountPieScene(element);
  const paths = scene.paths();
  await scene.unmount();
  return paths;
};
