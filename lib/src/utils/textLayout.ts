import type { SkFont } from "react-native-skia";

export type TextLayout = {
  lines: string[];
  width: number;
  height: number;
  fontSize: number;
  lineHeight: number;
};

export type TextLayoutDimensions = Pick<
  TextLayout,
  "width" | "height" | "fontSize" | "lineHeight"
>;

export const getTextLines = (text: string) => text.split(/\r\n|\r|\n/);

/** The font methods the chart measures text with. */
export type FontMeasure = Pick<
  SkFont,
  "getSize" | "getGlyphIDs" | "getGlyphWidths"
>;

// A category axis measures every label on each data change, and each
// measure is a call into Skia, so widths are kept per font and line. The
// bound keeps streaming labels from growing it without limit.
export const MAX_CACHED_LINE_WIDTHS = 5000;
const lineWidthsByFont = new WeakMap<
  FontMeasure,
  { size: number; widths: Map<string, number> }
>();

const getLineWidths = (font: FontMeasure, size: number) => {
  const cached = lineWidthsByFont.get(font);
  // `setSize` changes a font in place.
  if (cached?.size === size) return cached.widths;
  const widths = new Map<string, number>();
  lineWidthsByFont.set(font, { size, widths });
  return widths;
};

const measureLine = (
  font: FontMeasure,
  widths: Map<string, number>,
  line: string,
) => {
  const cached = widths.get(line);
  if (cached !== undefined) return cached;
  const glyphWidths = font.getGlyphWidths?.(font.getGlyphIDs(line)) ?? [];
  const width = glyphWidths.reduce((sum, value) => sum + value, 0);
  // Clear, not drop the oldest: `keys().next()` walks the deleted entries.
  if (widths.size >= MAX_CACHED_LINE_WIDTHS) widths.clear();
  widths.set(line, width);
  return width;
};

const getLinesWidth = (lines: string[], font: FontMeasure, size: number) => {
  const widths = getLineWidths(font, size);
  return Math.max(0, ...lines.map((line) => measureLine(font, widths, line)));
};

export const getTextLayout = (
  text: string,
  font?: FontMeasure | null,
): TextLayout => {
  const lines = getTextLines(text);
  const fontSize = font?.getSize() ?? 0;
  const lineHeight = fontSize;
  const width = font ? getLinesWidth(lines, font, fontSize) : 0;

  return {
    lines,
    width,
    height: lines.length * lineHeight,
    fontSize,
    lineHeight,
  };
};
