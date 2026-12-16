---
"victory-native": patch
---

A press on a `StackedBar` on a second y axis names the segment under the finger, when the stack's keys come first in `yKeys`. The press read the stack on the first y axis and stacked keys from every axis, so on a chart with several `yAxis` entries it could name the wrong segment, or a key on another axis. It now reads the stack on the axis that places the first key in `yKeys`, in that axis's units, and stacks only the keys that axis places. `yIndex` is still the index in `yKeys`. Charts with one y axis, and horizontal charts, are unchanged.
