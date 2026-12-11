---
"victory-native": patch
---

Print a secondary y axis's labels without float noise. A second y axis without `tickValues` places its labels on the first axis's lines, and its values could print as `5.6000000000000005` or `11.999999999999972`; they now print as `5.6` and `12`, and the axis column is sized for the shorter labels.
