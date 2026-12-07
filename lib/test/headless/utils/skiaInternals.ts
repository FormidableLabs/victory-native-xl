import { createRequire } from "node:module";
import type { ReactElement } from "react";
import type { CanvasKit } from "canvaskit-wasm";

// The Skia internals the headless suite uses, in one place: a Skia upgrade
// that moves them breaks this file only. Each is required when first called,
// not on import, because setup.ts must redirect "react-native" first and its
// imports run before its body.
const require = createRequire(import.meta.url);

const SKIA = "react-native-skia/lib/commonjs";

export type SceneNode = {
  type: string;
  props: Record<string, unknown>;
  children: SceneNode[];
};

export type SkiaRoot = {
  render: (element: ReactElement) => Promise<void>;
  unmount: () => Promise<unknown>;
  sg: SceneNode;
};

type OffscreenSurface = { dispose: () => void };

type SkiaHeadless = {
  getSkiaExports: () => { Skia: unknown };
  drawOffscreen: (
    surface: OffscreenSurface,
    element: ReactElement,
  ) => Promise<{ encodeToBytes: () => Uint8Array; dispose: () => void }>;
  makeOffscreenSurface: (width: number, height: number) => OffscreenSurface;
};

export const skiaHeadless = (): SkiaHeadless =>
  require(`${SKIA}/headless/index.js`);

type Reconciler = { SkiaSGRoot: new (Skia: unknown) => SkiaRoot };

/** A scene-graph root on the headless Skia API. */
export const createSkiaRoot = () => {
  const { SkiaSGRoot }: Reconciler = require(`${SKIA}/sksg/Reconciler.js`);
  return new SkiaSGRoot(skiaHeadless().getSkiaExports().Skia);
};

type SkiaWeb = {
  LoadSkiaWeb: (opts: {
    locateFile: (file: string) => string;
  }) => Promise<void>;
  JsiSkApi: (canvasKit: CanvasKit) => typeof globalThis.SkiaApi;
};

export const skiaWeb = (): SkiaWeb => {
  const { LoadSkiaWeb }: Pick<SkiaWeb, "LoadSkiaWeb"> = require(
    `${SKIA}/web/LoadSkiaWeb.js`,
  );
  const { JsiSkApi }: Pick<SkiaWeb, "JsiSkApi"> = require(
    `${SKIA}/skia/web/JsiSkia.js`,
  );
  return { LoadSkiaWeb, JsiSkApi };
};
