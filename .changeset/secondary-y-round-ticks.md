---
"victory-native": major
---

A later linear y axis without `tickValues` now labels round values at the first axis's tick heights. It takes a domain that puts values stepped by 1, 2 or 5 times a power of 10 there, with its data inside the plot, so a dual-axis chart reads `600, 400, 200` instead of `587.5, 400, 212.5`. This applies when both axes are linear, the first axis's ticks are evenly spaced, and nothing fixes the later axis's domain (`yAxis[i].domain`, `domain.y` or a y `viewport`). Otherwise the first axis's ticks are read through the later axis's scale, as before. Its series can sit at a different height than in 44.x. **Migration:** to keep the 44.x position, pass that axis `domain: [min, max]`: its data's min and max, rounded outward as d3 `scale.nice()` does.
