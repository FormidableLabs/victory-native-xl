---
"victory-native": patch
---

Stack `StackedArea` layers correctly when data has missing values. A layer after its own gap no longer picks up offsets from the start of the series, and a missing value in a lower layer now adds no height instead of pushing the layers above it to the top of the chart. Charts without missing values are unchanged.
