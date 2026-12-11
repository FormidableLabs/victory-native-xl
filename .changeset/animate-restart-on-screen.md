---
"victory-native": patch
---

Start an interrupted animation from what is on screen. When new data arrived while a mark's `animate` animation (or `useAnimatedPath`) was still running, the next animation started from the old target, so the line or bars jumped to it first and then moved on. Now the next animation starts from the path or values on screen, read on the UI thread, so the motion goes on from where it is. Paths with a different number of points still switch half way through the animation. Timing and spring animations that finish before the next change are unchanged. A `decay` animation now goes on from where it stopped.
