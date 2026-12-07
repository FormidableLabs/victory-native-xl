---
"victory-native": patch
---

Keep a y `viewport` mapped exactly onto the plot when the data extent is not round. A y domain end taken from the data is still niced, but before the viewport mapping, so the plot no longer shrinks and leaves gaps above and below it.
