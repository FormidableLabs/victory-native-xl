---
"victory-native": patch
---

Bar labels skip a bar that is not drawn because a log x axis cannot place its category, for example at x = 0. Its `formatLabel` no longer runs for that bar.
