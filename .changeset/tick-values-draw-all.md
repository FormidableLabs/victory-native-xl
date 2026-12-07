---
"victory-native": major
---

Explicit `tickValues` are all drawn when the axis has no `tickCount`, on `xAxis`, each `yAxis` entry and `axisOptions`. In 44.x a list longer than 5 was thinned to the default `tickCount` of 5. A `tickCount` you set still thins the list, and `tickCount: 0` still hides the ticks. The render-function `xTicks` and `yTicks` change the same way. **Migration:** set `tickCount: 5` to keep the 44.x thinning.
