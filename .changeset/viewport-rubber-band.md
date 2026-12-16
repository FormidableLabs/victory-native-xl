---
"victory-native": minor
---

Add `transformConfig.overscroll: "rubberBand"` to `CartesianChart`. A pan can go past a pan bound, resisted (the further past, the less it follows the finger, never more than one view's width or height), and springs back to the bound over 300 ms when the gesture ends. A finger landing during the spring-back holds it there. Momentum still stops at a bound, without a bounce, and zoom limits stay hard. `"clamp"` stays the default. Charts that share a `transformState` use the bounds and `overscroll` of the chart that mounted first. They all show the overshoot, and the spring-back ends inside those bounds. A tap on any of them holds the overshoot, and the spring-back goes on from it when the finger lifts; two charts panned at once both show it.
