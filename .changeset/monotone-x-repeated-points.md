---
"victory-native": patch
---

Animate `monotoneX` lines and areas smoothly when data contains a point identical to the one before it. d3's monotoneX curve skips such points, which changed the path's segment count and made animated paths snap instead of morph. The `monotoneX` curve now keeps a command for each of them, so a line or area of n points always has the commands of one with n distinct points: two points draw a line, and three or more draw cubics, also when only two of them differ (the straight segment between them is drawn as a cubic). A repeated point is a zero-length segment, except a repeat of the first point: it splits the first segment into equal parts, because Skia draws the cap and join of a zero-length first segment the wrong way. Saved SVG strings of paths with repeated points change. Paths without repeated points are unchanged.
