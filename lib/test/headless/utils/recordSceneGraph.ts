import type { ReactElement } from "react";
import { mountHeadless } from "./mountHeadless";
import { sceneNumber, scenePath, scenePoint } from "./sceneProps";
import type { SceneNode } from "./skiaInternals";

/** `[text, x, y]` of a drawn text. */
export type SceneText = [text: string, x: number, y: number];

/** What a chart drew, by the color it drew it in. */
export type SceneRecord = {
  /** `[x, y, width, height]` of each rect path, by its group's color. */
  rects: Record<string, number[][]>;
  /** Each path as an SVG string, by its own or its group's color. */
  paths: Record<string, string[]>;
  /** `[x1, y1, x2, y2]` of each line, by color (own or its group's). */
  lines: Record<string, number[][]>;
  /** `[text, x, y]` of each text, by color. */
  texts: Record<string, SceneText[]>;
  /** Draw order: the kind, color and index into that color's list. */
  order: ["line" | "text" | "path", string, number][];
};

const push = <T>(map: Record<string, T[]>, key: string, value: T) => {
  (map[key] ??= []).push(value);
};

const walk = (node: SceneNode, color: string, record: SceneRecord) => {
  const props = node.props ?? {};
  const own = typeof props.color === "string" ? props.color : color;
  if (node.type === "skLine") {
    const p1 = scenePoint(props.p1);
    const p2 = scenePoint(props.p2);
    push(record.lines, own, [p1.x, p1.y, p2.x, p2.y]);
    record.order.push(["line", own, record.lines[own]!.length - 1]);
  } else if (node.type === "skText") {
    push<SceneText>(record.texts, own, [
      String(props.text),
      sceneNumber(props.x),
      sceneNumber(props.y),
    ]);
    record.order.push(["text", own, record.texts[own]!.length - 1]);
  } else if (node.type === "skPath") {
    const path = scenePath(props.path);
    const b = path.computeTightBounds();
    push(record.rects, own, [b.x, b.y, b.width, b.height]);
    push(record.paths, own, path.toSVGString());
    record.order.push(["path", own, record.paths[own]!.length - 1]);
  }
  for (const child of node.children ?? []) walk(child, own, record);
};

/**
 * Mount an element headlessly, let effects settle, and record the lines,
 * texts and paths of its scene graph by color.
 */
export const recordSceneGraph = async (
  element: ReactElement,
): Promise<SceneRecord> => {
  const mounted = await mountHeadless(element);
  const record: SceneRecord = {
    rects: {},
    paths: {},
    lines: {},
    texts: {},
    order: [],
  };
  walk(mounted.scene(), "", record);
  await mounted.unmount();
  return record;
};
