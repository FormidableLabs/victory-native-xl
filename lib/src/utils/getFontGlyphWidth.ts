import type { FontMeasure } from "./textLayout";

export const getFontGlyphWidth = (text: string, font?: FontMeasure | null) =>
  font
    ?.getGlyphWidths(font.getGlyphIDs(text))
    .reduce((sum, value) => sum + value, 0) ?? 0;
