---
"victory-native": patch
---

Charts with a static `viewport` now frame and tick the visible window. The frame is drawn around the plot instead of the full data domain, so it no longer runs off the canvas. Built-in y labels show only for ticks inside the plot. Each axis with a viewport generates its ticks over the window the plot shows instead of the whole domain, for every axis kind (linear, log, time and utc, scale factories, categorical) and both orientations, so a year of daily data on a 7-day viewport draws day labels where it drew none, and the label space reserved for an axis is measured from the ticks it draws. Explicit `tickValues` are unchanged. Without a viewport the only changes are that a built-in y label whose tick lies outside the plot (explicit `tickValues` beyond an explicit domain) no longer draws, and an x or y label whose tick is within float error of a plot edge is no longer dropped.
