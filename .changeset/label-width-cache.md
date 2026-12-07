---
"victory-native": patch
---

Keep measured label widths for each font. A data change with the same category labels no longer measures every label again, so a category x axis that fits its labels to the plot reacts faster to new data. A new font, a new font size or a changed label text is measured again; to change a font's typeface or scale, pass a new font object.
