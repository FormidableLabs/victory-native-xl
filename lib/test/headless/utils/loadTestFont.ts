import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { SkFont } from "react-native-skia";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_PATH = path.resolve(
  __dirname,
  "../../../../example/assets/inter-medium.ttf",
);

/** The example app's Inter Medium, so labels measure as on device. */
export const loadTestFont = (size = 12): SkFont => {
  const Skia = globalThis.SkiaApi;
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(
    Skia.Data.fromBytes(new Uint8Array(fs.readFileSync(FONT_PATH))),
  );
  if (!typeface) throw new Error(`Cannot load ${FONT_PATH}`);
  return Skia.Font(typeface, size);
};
