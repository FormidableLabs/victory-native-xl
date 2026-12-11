import type { SkFont } from "react-native-skia";
import type { FontMeasure } from "../../src/utils/textLayout";

/** Size 10, every glyph 4 wide. */
export const measureFont: FontMeasure = {
  getSize: () => 10,
  getGlyphIDs: (text: string) => Array.from(text).map((_, index) => index),
  getGlyphWidths: (glyphs: number[]) => glyphs.map(() => 4),
};

/** `measureFont` where a prop takes a whole `SkFont`. */
// Unit tests have no Skia, and the chart measures with these methods only.
export const fakeFont = measureFont as SkFont;
