---
"victory-native": minor
---

Add `transformConfig.momentum` to `CartesianChart`: a released pan keeps gliding, slowing down, and stops at a pan bound (no bounce). Pass `true` for the default deceleration (0.998 of the velocity kept per ms) or `{ deceleration }`. A finger landing on the chart stops the glide where it is. Momentum is off by default; it needs the pan, and is ignored with a development warning when the pan is disabled.

Add `transformConfig.snap` to `CartesianChart`: after a pan or a pinch ends (and after momentum), the view's left (`x`) or top (`y`) edge eases over 250 ms onto the nearest snap point, without changing the zoom. `"category"` snaps to each category (a band's start with `categoryLayout="band"`); a number snaps to multiples of that step in data units from the domain's start (ms for dates). A pan bound wins over a snap point. Snapping needs the pan on that axis, and `"category"` an axis that places its categories by index (non-numeric x values, such as strings or dates without a time scale, or the rows of a horizontal chart); a step that gives more than 10,000 snap points turns snapping off on that axis. Each case warns in development.
