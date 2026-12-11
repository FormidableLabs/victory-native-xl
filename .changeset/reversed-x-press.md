---
"victory-native": patch
---

A press, a tap or `selectAt` on a chart whose x axis runs right to left (for example `domain={{ x: [3, 1] }}`) now finds the datum under the finger. Before, it could pick a datum at the far end of the axis. Categories that a scale cannot place, such as zero on a log axis, no longer confuse the search either.
