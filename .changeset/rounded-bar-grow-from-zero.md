---
"victory-native": patch
---

Rounded bars now animate smoothly from a value of 0. A rounded bar of zero height (or a square bar with fully rounded corners) used to have a different path shape, so an `animate` grow snapped half way instead of growing. You no longer need a tiny start value as a workaround. Bars that have a size draw the same pixels as before.
